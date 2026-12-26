package com.moveforward.butik;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** M2 kabul kriteri: satış yapılır, stok düşer, kasa ve POS hareketi oluşur, vardiya farkıyla kapanır. */
@SuppressWarnings({"unchecked", "rawtypes"})
class SaleFlowTest extends ApiTestBase {

    @Test
    void saleReducesStockAndCreatesMoneyMovements() {
        RestClient api = client(register("Satış Butik"));

        Map bank = api.post().uri("/finance/accounts").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("type", "BANK", "name", "Banka")).retrieve().body(Map.class);
        Map pos = api.post().uri("/finance/accounts").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("type", "POS", "name", "POS 1", "commissionRate", 2, "valueDays", 1,
                        "linkedAccountId", bank.get("id"))).retrieve().body(Map.class);

        Map product = api.post().uri("/products").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("name", "Gömlek", "modelCode", "GML-1", "vatRate", 10, "variants", List.of(
                        Map.of("size", "M", "color", "Beyaz", "salePrice", 1000, "purchasePrice", 400, "initialStock", 5))))
                .retrieve().body(Map.class);
        Map detail = api.get().uri("/products/" + product.get("id")).retrieve().body(Map.class);
        String variantId = (String) ((Map) ((List) detail.get("variants")).get(0)).get("id");

        // vardiya yokken satış reddedilir
        Map saleBody = Map.of("clientUuid", UUID.randomUUID().toString(),
                "lines", List.of(Map.of("variantId", variantId, "qty", 2)),
                "payments", List.of(Map.of("method", "CASH", "amount", 1000, "tendered", 1000),
                        Map.of("method", "CARD", "amount", 1000, "accountId", pos.get("id"))));
        assertThat(api.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(saleBody).retrieve()
                .toBodilessEntity().getStatusCode().value()).isEqualTo(400);

        Map shift = api.post().uri("/shifts/open").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("openingAmount", 200)).retrieve().body(Map.class);

        ResponseEntity<Map> sale = api.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(saleBody)
                .retrieve().toEntity(Map.class);
        assertThat(sale.getStatusCode().value()).isEqualTo(200);
        Map s = (Map) sale.getBody().get("sale");
        assertThat(new BigDecimal(s.get("total").toString())).isEqualByComparingTo("2020"); // kartla ödenen 1000'e %2 eklenir
        assertThat(new BigDecimal(s.get("commission").toString())).isEqualByComparingTo("20.40"); // banka komisyonu çekilen 1020 üzerinden

        // aynı clientUuid tekrar gönderilirse ikinci satış yazılmaz (idempotent)
        Map again = api.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(saleBody).retrieve().body(Map.class);
        assertThat(((Map) again.get("sale")).get("id")).isEqualTo(s.get("id"));
        assertThat((List) api.get().uri("/sales").retrieve().body(List.class)).hasSize(1);

        // stok 5 → 3
        Map after = api.get().uri("/products/" + product.get("id")).retrieve().body(Map.class);
        assertThat(((Map) ((List) after.get("variants")).get(0)).get("onHand")).isEqualTo(3);

        // POS'ta brüt 1020 − komisyon 20,40 = 999,60 beklenen alacak
        List<Map> recv = api.get().uri("/finance/pos-receivables").retrieve().body(List.class);
        assertThat(new BigDecimal(recv.get(0).get("pending").toString())).isEqualByComparingTo("999.60");

        // vardiya: beklenen nakit 200 + 1000 = 1200; 1190 sayıldı → fark −10, sahip yetkisiyle kapanır
        Map summary = api.get().uri("/shifts/" + shift.get("id") + "/summary").retrieve().body(Map.class);
        assertThat(new BigDecimal(summary.get("expectedCash").toString())).isEqualByComparingTo("1200");
        Map closed = api.post().uri("/shifts/" + shift.get("id") + "/close").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("countedCash", 1190, "note", "Bozuk para eksik")).retrieve().body(Map.class);
        assertThat(closed.get("status")).isEqualTo("CLOSED");
        assertThat(new BigDecimal(closed.get("difference").toString())).isEqualByComparingTo("-10");

        // kasa defteri: 1000 satış − 10 fark = 990 (açılış nakdi önceki bakiyenin parçasıdır)
        List<Map> accounts = api.get().uri("/finance/accounts").retrieve().body(List.class);
        Map cash = accounts.stream().filter(a -> "CASH".equals(a.get("type"))).findFirst().orElseThrow();
        assertThat(new BigDecimal(cash.get("balance").toString())).isEqualByComparingTo("990");
    }

    @Test
    void bankAndPosAccountsCanBeEdited() {
        RestClient api = client(register("Düzenleme Butik"));
        Map bank = api.post().uri("/finance/accounts").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("type", "BANK", "name", "Banka")).retrieve().body(Map.class);
        Map pos = api.post().uri("/finance/accounts").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("type", "POS", "name", "POS 1", "commissionRate", 2, "valueDays", 1,
                        "linkedAccountId", bank.get("id"))).retrieve().body(Map.class);
        String path = "/finance/accounts/" + pos.get("id");

        assertThat(api.patch().uri(path).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("name", "Yeni POS", "commissionRate", 3, "valueDays", 2, "active", false))
                .retrieve().toBodilessEntity().getStatusCode().value()).isEqualTo(200);
        Map updated = api.get().uri(path).retrieve().body(Map.class);
        assertThat(updated.get("name")).isEqualTo("Yeni POS");
        assertThat(new BigDecimal(updated.get("commissionRate").toString())).isEqualByComparingTo("3");
        assertThat(updated.get("valueDays")).isEqualTo(2);
        assertThat(updated.get("linkedAccountId")).isEqualTo(bank.get("id"));
        assertThat(updated.get("active")).isEqualTo(false);

        // boş ad ve banka olmayan bağlı hesap reddedilir
        for (Map body : List.of(Map.of("name", " "), Map.of("linkedAccountId", pos.get("id")))) {
            assertThat(api.patch().uri(path).contentType(MediaType.APPLICATION_JSON).body(body)
                    .retrieve().toBodilessEntity().getStatusCode().value()).isEqualTo(400);
        }
    }

    @Test
    void cashierNeedsManagerApprovalAboveDiscountLimitAndCannotSeeCost() {
        RestClient owner = client(register("İndirim Butik"));
        List<Map> roles = owner.get().uri("/roles").retrieve().body(List.class);
        String cashierRole = (String) roles.stream().filter(r -> "CASHIER".equals(r.get("code"))).findFirst().orElseThrow().get("id");
        String managerRole = (String) roles.stream().filter(r -> "MANAGER".equals(r.get("code"))).findFirst().orElseThrow().get("id");
        String cashierEmail = "k-" + UUID.randomUUID() + "@test.local";
        String managerEmail = "m-" + UUID.randomUUID() + "@test.local";
        owner.post().uri("/users").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("fullName", "Kasiyer", "email", cashierEmail, "password", "test-pass-123", "roleId", cashierRole))
                .retrieve().toBodilessEntity();
        owner.post().uri("/users").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("fullName", "Müdür", "email", managerEmail, "password", "test-pass-123", "pin", "2468", "roleId", managerRole))
                .retrieve().toBodilessEntity();
        Map product = owner.post().uri("/products").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("name", "Etek", "modelCode", "ETK-1", "variants", List.of(
                        Map.of("size", "S", "color", "Siyah", "salePrice", 500, "purchasePrice", 200, "initialStock", 3))))
                .retrieve().body(Map.class);

        Map login = client(null).post().uri("/auth/login").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("email", cashierEmail, "password", "test-pass-123")).retrieve().body(Map.class);
        RestClient cashier = client((String) login.get("token"));

        Map pd = cashier.get().uri("/products/" + product.get("id")).retrieve().body(Map.class);
        Map variant = (Map) ((List) pd.get("variants")).get(0);
        assertThat(variant.get("purchasePrice")).isNull();
        assertThat(variant.get("avgCost")).isNull();
        // kasiyer fiyat değiştiremez
        assertThat(cashier.patch().uri("/variants/" + variant.get("id")).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("salePrice", 1)).retrieve().toBodilessEntity().getStatusCode().value()).isEqualTo(403);

        cashier.post().uri("/shifts/open").contentType(MediaType.APPLICATION_JSON).body(Map.of("openingAmount", 0))
                .retrieve().toBodilessEntity();
        Map body = new java.util.HashMap<>(Map.of("clientUuid", UUID.randomUUID().toString(),
                "lines", List.of(Map.of("variantId", variant.get("id"), "qty", 1)), "cartDiscount", 100,
                "payments", List.of(Map.of("method", "CASH", "amount", 400))));
        ResponseEntity<Map> denied = cashier.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(body)
                .retrieve().toEntity(Map.class);
        assertThat(denied.getStatusCode().value()).isEqualTo(403);
        assertThat(denied.getBody().get("code")).isEqualTo("DISCOUNT_APPROVAL_REQUIRED");

        body.put("approval", Map.of("email", managerEmail, "pin", "0000"));
        assertThat(cashier.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(body).retrieve()
                .toBodilessEntity().getStatusCode().value()).isEqualTo(403);

        body.put("approval", Map.of("email", managerEmail, "pin", "2468"));
        Map ok = cashier.post().uri("/sales").contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
        assertThat(((Map) ok.get("sale")).get("approvedByName")).isEqualTo("Müdür");
    }
}
