package com.moveforward.butik.tenant;

import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Yeni kiracı için varsayılan kayıtlar (mağaza, roller, kasa, beden setleri, renkler). Kiracı bağlamında çağrılır. */
@Component
public class TenantSetup {

    public static final String DEFAULT_SETTINGS = """
            {"currency":"TRY","discountLimitPercent":10,"vatRates":[0,1,10,20],"defaultVatRate":10,
             "receiptFooter":"Bu belge bilgi fişidir, mali değeri yoktur.","criticalStockDefault":3}""";

    private final JdbcClient jdbc;

    public TenantSetup(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Created(UUID locationId, Map<String, UUID> roles, UUID cashAccountId) {
    }

    public Created createDefaults(UUID tenantId, String businessName, String storeName, String phone) {
        jdbc.sql("INSERT INTO tenants (id, name, phone, settings) VALUES (:id, :name, :phone, :s::jsonb)")
                .param("id", tenantId).param("name", businessName).param("phone", phone)
                .param("s", DEFAULT_SETTINGS).update();

        UUID locationId = jdbc.sql("""
                        INSERT INTO locations (tenant_id, name, type, phone) VALUES (:t, :name, 'STORE', :phone) RETURNING id""")
                .param("t", tenantId).param("name", storeName).param("phone", phone).query(UUID.class).single();

        Map<String, UUID> roles = new java.util.HashMap<>();
        for (Permissions.DefaultRole r : Permissions.defaultRoles()) {
            UUID id = jdbc.sql("""
                            INSERT INTO roles (tenant_id, code, name, permissions, system)
                            VALUES (:t, :code, :name, :perms, true) RETURNING id""")
                    .param("t", tenantId).param("code", r.code()).param("name", r.name())
                    .param("perms", String.join(",", r.permissions())).query(UUID.class).single();
            roles.put(r.code(), id);
        }

        UUID cash = jdbc.sql("""
                        INSERT INTO finance_accounts (tenant_id, type, name) VALUES (:t, 'CASH', 'Mağaza Kasası') RETURNING id""")
                .param("t", tenantId).query(UUID.class).single();

        for (var set : List.of(List.of("XS–XL", "XS,S,M,L,XL"), List.of("S–XXL", "S,M,L,XL,XXL"),
                List.of("36–44", "36,38,40,42,44"), List.of("Standart", "STD"))) {
            jdbc.sql("INSERT INTO size_sets (tenant_id, name, sizes) VALUES (:t, :n, :s)")
                    .param("t", tenantId).param("n", set.get(0)).param("s", set.get(1)).update();
        }
        for (String color : List.of("Siyah", "Beyaz", "Bej", "Ekru", "Lacivert", "Gri", "Kırmızı", "Bordo",
                "Zümrüt", "Camel", "Mavi", "Pembe")) {
            jdbc.sql("INSERT INTO catalog_terms (tenant_id, kind, name) VALUES (:t, 'COLOR', :n)")
                    .param("t", tenantId).param("n", color).update();
        }
        return new Created(locationId, roles, cash);
    }
}
