package com.moveforward.butik.shared;

import com.moveforward.butik.catalog.ProductService;
import com.moveforward.butik.finance.FinanceService;
import com.moveforward.butik.finance.ShiftService;
import com.moveforward.butik.identity.AuthService;
import com.moveforward.butik.sales.SaleService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

/**
 * Geliştirme/demo için örnek butik. Giriş bilgileri README'de: owner@demo.butik / demo1234.
 * butik.demo-data=false ile kapatılır.
 */
@Component
public class DemoDataSeeder implements ApplicationRunner {

    public static final String OWNER_EMAIL = "owner@demo.butik";
    public static final String DEMO_PASSWORD = "demo1234";

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    private final boolean enabled;
    private final JdbcClient jdbc;
    private final AuthService auth;
    private final ProductService products;
    private final FinanceService finance;
    private final ShiftService shifts;
    private final SaleService sales;
    private final TransactionTemplate tx;

    public DemoDataSeeder(@Value("${butik.demo-data}") boolean enabled, JdbcClient jdbc, AuthService auth,
                          ProductService products, FinanceService finance, ShiftService shifts, SaleService sales,
                          TransactionTemplate tx) {
        this.enabled = enabled;
        this.jdbc = jdbc;
        this.auth = auth;
        this.products = products;
        this.finance = finance;
        this.shifts = shifts;
        this.sales = sales;
        this.tx = tx;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || Boolean.TRUE.equals(jdbc.sql("SELECT auth_email_exists(:e)").param("e", OWNER_EMAIL)
                .query(Boolean.class).single())) {
            return;
        }
        log.info("Demo işletme oluşturuluyor ({})", OWNER_EMAIL);
        AuthService.Session owner = auth.register(new AuthService.RegisterRequest("Moda Butik", "Nişantaşı Mağazası",
                "Furkan Yılmaz", OWNER_EMAIL, DEMO_PASSWORD, "0212 555 01 01"));
        UUID tenant = owner.user().tenantId();
        try {
            TenantContext.runAs(tenant, () -> {
                asUser(owner.user());
                tx.executeWithoutResult(s -> seed(owner.user()));
            });
        } finally {
            SecurityContextHolder.clearContext();
        }
        log.info("Demo işletme hazır.");
    }

    private void asUser(AuthService.Me me) {
        Jwt jwt = Jwt.withTokenValue("seed").header("alg", "none").subject(me.id().toString())
                .claim("tid", me.tenantId().toString()).claim("loc", me.locationId().toString())
                .claim("name", me.fullName()).claim("role", me.roleCode()).claim("perms", me.permissions())
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(3600)).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt,
                me.permissions().stream().map(SimpleGrantedAuthority::new).toList()));
    }

    private UUID term(String kind, String name) {
        return jdbc.sql("""
                        INSERT INTO catalog_terms (tenant_id, kind, name) VALUES (app_current_tenant(), :k, :n)
                        ON CONFLICT (tenant_id, kind, name) DO UPDATE SET name = excluded.name RETURNING id""")
                .param("k", kind).param("n", name).query(UUID.class).single();
    }

    private void seed(AuthService.Me owner) {
        jdbc.sql("UPDATE tenants SET onboarded = true, address = 'Teşvikiye Cd. No:12, Nişantaşı / İstanbul'").update();
        Map<String, UUID> roles = new java.util.HashMap<>();
        jdbc.sql("SELECT code, id FROM roles").query().listOfRows()
                .forEach(r -> roles.put((String) r.get("code"), (UUID) r.get("id")));
        auth.createUser(owner.tenantId(), "mudur@demo.butik", "Elif Kaya", DEMO_PASSWORD, "1234", roles.get("MANAGER"),
                owner.locationId(), owner.id());
        auth.createUser(owner.tenantId(), "kasiyer@demo.butik", "Can Demir", DEMO_PASSWORD, "4321", roles.get("CASHIER"),
                owner.locationId(), owner.id());
        jdbc.sql("UPDATE users SET pin_hash = (SELECT pin_hash FROM users WHERE email = 'mudur@demo.butik') WHERE email = :e")
                .param("e", OWNER_EMAIL).update();

        UUID bank = finance.createAccount(new FinanceService.SaveAccount("BANK", "Garanti BBVA Ticari", "Garanti BBVA",
                "TR33 0006 2000 1234 0006 2950 01", null, null, null, null, new BigDecimal("52800.00")));
        UUID bank2 = finance.createAccount(new FinanceService.SaveAccount("BANK", "İş Bankası Ticari", "Türkiye İş Bankası",
                "TR45 0006 4000 0011 2345 6789 01", null, null, null, null, new BigDecimal("31400.00")));
        UUID posA = finance.createAccount(new FinanceService.SaveAccount("POS", "Garanti POS", "Garanti BBVA", null,
                new BigDecimal("1.85"), 1, bank, null, null));
        UUID posB = finance.createAccount(new FinanceService.SaveAccount("POS", "Yapı Kredi POS", "Yapı Kredi", null,
                new BigDecimal("1.95"), 2, bank2, null, null));
        UUID cash = jdbc.sql("SELECT id FROM finance_accounts WHERE type = 'CASH' LIMIT 1").query(UUID.class).single();
        finance.manual(new FinanceService.ManualMovement(cash, "IN", new BigDecimal("2500"), "Kasa devir bakiyesi",
                null, LocalDate.now(TR).minusDays(15)));

        UUID season = term("SEASON", "2026 Sonbahar/Kış");
        term("SEASON", "2026 İlkbahar/Yaz");
        record P(String name, String code, String cat, String brand, String sizes, String colors, int price, int cost,
                 int stock) {
        }
        List<P> ps = List.of(
                new P("Basic T-Shirt", "TSH-01", "Üst Giyim", "Moda Butik", "XS,S,M,L,XL", "Siyah,Beyaz,Bej", 499, 180, 6),
                new P("İpek Saten Midi Elbise", "ELB-44", "Elbise", "Atelier Silk", "36,38,40,42", "Zümrüt,Bordo", 1890, 750, 3),
                new P("Kaşmir Triko", "TRK-12", "Triko", "Nordic Knit", "S,M,L", "Bej,Gri", 1199, 460, 4),
                new P("Denim Pantolon", "PNT-09", "Pantolon", "Denim Co.", "36,38,40,42", "Mavi,Siyah", 1050, 390, 5),
                new P("Kruvaze Kaban", "KBN-02", "Dış Giyim", "Studio", "36,38,40", "Camel,Siyah", 3450, 1400, 2),
                new P("Poplin Gömlek", "GML-77", "Üst Giyim", "Moda Butik", "S,M,L", "Beyaz,Mavi", 899, 320, 7),
                new P("Deri Kemer", "ACC-14", "Aksesuar", "Studio", "75,85,95", "Siyah,Camel", 299, 90, 8),
                new P("Saten Fular", "ACC-03", "Aksesuar", "Atelier Silk", "STD", "Bordo,Zümrüt,Bej", 199, 55, 10),
                new P("Oversize Sweat", "SWT-21", "Üst Giyim", "Nordic Knit", "S,M,L,XL", "Gri,Ekru", 899, 310, 5),
                new P("Pileli Etek", "ETK-05", "Elbise", "Atelier Silk", "36,38,40", "Siyah,Lacivert", 1290, 480, 3));
        Random rnd = new Random(42);
        List<UUID> variants = new ArrayList<>();
        int barcode = 100;
        for (P p : ps) {
            List<ProductService.NewVariant> vs = new ArrayList<>();
            for (String color : p.colors().split(",")) {
                for (String size : p.sizes().split(",")) {
                    int stock = Math.max(0, p.stock() + rnd.nextInt(6) - 1);
                    vs.add(new ProductService.NewVariant(size, color, null, "8690123" + String.format("%06d", barcode++),
                            BigDecimal.valueOf(p.cost()), BigDecimal.valueOf(p.price()), BigDecimal.valueOf(p.price() + 50L),
                            2, stock + 6));
                }
            }
            UUID id = products.create(new ProductService.NewProduct(p.name(), p.code(), term("CATEGORY", p.cat()),
                    term("BRAND", p.brand()), season, null, null, BigDecimal.TEN, vs));
            variants.addAll(jdbc.sql("SELECT id FROM variants WHERE product_id = :p").param("p", id).query(UUID.class).list());
        }

        // Son 14 günün satışları (tek bir geçmiş vardiyada), ardından vardiya kapatılır.
        ShiftService.ShiftRow shift = shifts.open(new ShiftService.OpenShift(cash, new BigDecimal("500")));
        LocalDate today = LocalDate.now(TR);
        int nowHour = OffsetDateTime.now(TR).getHour();
        for (int d = 14; d >= 0; d--) {
            LocalDate day = today.minusDays(d);
            int n = 5 + rnd.nextInt(8) + (day.getDayOfWeek().getValue() >= 6 ? 4 : 0);
            for (int i = 0; i < n; i++) {
                int hour = 10 + rnd.nextInt(10);
                if (d == 0 && hour >= nowHour) {
                    continue;
                }
                OffsetDateTime at = day.atTime(hour, rnd.nextInt(60)).atZone(TR).toOffsetDateTime();
                List<SaleService.LineRequest> lines = new ArrayList<>();
                int lineCount = 1 + rnd.nextInt(3);
                for (int l = 0; l < lineCount; l++) {
                    lines.add(new SaleService.LineRequest(variants.get(rnd.nextInt(variants.size())), 1, null));
                }
                BigDecimal total = previewTotal(lines);
                List<SaleService.PaymentRequest> pays = switch (rnd.nextInt(5)) {
                    case 0, 1 -> List.of(new SaleService.PaymentRequest("CARD", total, posA, null, 1));
                    case 2 -> List.of(new SaleService.PaymentRequest("CARD", total, posB, null, 1));
                    case 3 -> List.of(new SaleService.PaymentRequest("CASH", total, null, total, null));
                    default -> {
                        BigDecimal half = total.divide(BigDecimal.TWO, 0, java.math.RoundingMode.DOWN);
                        yield List.of(new SaleService.PaymentRequest("CASH", half, null, half, null),
                                new SaleService.PaymentRequest("CARD", total.subtract(half), posA, null, 1));
                    }
                };
                sales.create(new SaleService.SaleRequest(UUID.randomUUID(), lines, null, pays, null, null, null), at);
            }
        }
        ShiftService.CloseSummary sum = shifts.summary(shift.id());
        shifts.close(shift.id(), new ShiftService.CloseShift(sum.expectedCash(), Map.of(), "Demo geçmişi"));
        // Gün sonlarında nakdin bankaya yatırıldığını varsay: kasada ~₺8.000 bırak.
        BigDecimal cashBalance = jdbc.sql("SELECT coalesce(sum(amount), 0) FROM finance_movements WHERE account_id = :a")
                .param("a", cash).query(BigDecimal.class).single();
        if (cashBalance.compareTo(new BigDecimal("8000")) > 0) {
            finance.transfer(new FinanceService.Transfer(cash, bank, cashBalance.subtract(new BigDecimal("8000")),
                    "Gün sonu nakit bankaya yatırıldı"));
        }
        // Valörü geçmiş POS alacaklarını bankaya aktar (bugün ve dünü bekleyen olarak bırak)
        for (UUID pos : List.of(posA, posB)) {
            BigDecimal old = jdbc.sql("""
                            SELECT coalesce(sum(amount), 0) FROM finance_movements
                            WHERE account_id = :a AND value_date <= current_date - 2""")
                    .param("a", pos).query(BigDecimal.class).single();
            if (old.signum() > 0) {
                finance.settlePos(pos, old);
            }
        }
    }

    private BigDecimal previewTotal(List<SaleService.LineRequest> lines) {
        BigDecimal t = BigDecimal.ZERO;
        for (SaleService.LineRequest l : lines) {
            t = t.add(jdbc.sql("SELECT sale_price FROM variants WHERE id = :v").param("v", l.variantId())
                    .query(BigDecimal.class).single().multiply(BigDecimal.valueOf(l.qty())));
        }
        return t.setScale(2);
    }
}
