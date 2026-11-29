package com.moveforward.butik;

import com.moveforward.butik.shared.EmbeddedDb;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Kiracı izolasyonu: iki kiracı birbirinin verisini göremez — hem API hem veritabanı (RLS) seviyesinde. */
class TenantIsolationTest extends ApiTestBase {

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void tenantsCannotSeeEachOthersData() throws Exception {
        String a = register("Butik A");
        String b = register("Butik B");

        ResponseEntity<Map> created = client(a).post().uri("/products").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("name", "Gizli Ürün", "modelCode", "GZL-1",
                        "variants", List.of(Map.of("size", "M", "color", "Siyah", "salePrice", 100, "initialStock", 5))))
                .retrieve().toEntity(Map.class);
        assertThat(created.getStatusCode().is2xxSuccessful()).isTrue();
        String productId = (String) created.getBody().get("id");

        List<Map> listA = client(a).get().uri("/products").retrieve().body(List.class);
        List<Map> listB = client(b).get().uri("/products").retrieve().body(List.class);
        assertThat(listA).extracting(m -> m.get("name")).contains("Gizli Ürün");
        assertThat(listB).isEmpty();

        // B, A'nın ürün kimliğini bilse bile erişemez
        assertThat(client(b).get().uri("/products/" + productId).retrieve().toBodilessEntity().getStatusCode().value())
                .isEqualTo(404);
        assertThat((List) client(b).get().uri("/inventory/balances").retrieve().body(List.class)).isEmpty();

        // Uygulama rolüyle, kiracı bağlamı olmadan doğrudan SQL: RLS hiçbir satır döndürmez
        String url = "jdbc:postgresql://localhost:" + PG.getPort() + "/" + EmbeddedDb.DB;
        try (Connection c = DriverManager.getConnection(url, EmbeddedDb.APP_ROLE, EmbeddedDb.APP_ROLE)) {
            ResultSet rs = c.createStatement().executeQuery("SELECT count(*) FROM products");
            rs.next();
            assertThat(rs.getInt(1)).isZero();
            // defterler değiştirilemez
            boolean denied = false;
            try {
                c.createStatement().execute("UPDATE stock_movements SET qty = 0");
            } catch (java.sql.SQLException e) {
                denied = true;
            }
            assertThat(denied).isTrue();
        }
    }

    @Test
    void unauthenticatedRequestsAreRejected() {
        assertThat(client(null).get().uri("/products").retrieve().toBodilessEntity().getStatusCode().value())
                .isEqualTo(401);
    }
}
