package com.moveforward.butik.shared.security;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Yetki kodları. Roller bu kodların kümesidir; butik sahibi rolleri özelleştirebilir. */
public final class Permissions {

    public static final String DASHBOARD_VIEW = "dashboard.view";
    public static final String SALES_CREATE = "sales.create";
    public static final String SALES_VIEW = "sales.view";
    public static final String SALES_DISCOUNT_UNLIMITED = "sales.discount.unlimited";
    public static final String CATALOG_VIEW = "catalog.view";
    public static final String CATALOG_WRITE = "catalog.write";
    public static final String CATALOG_PRICE = "catalog.price";
    public static final String COST_VIEW = "catalog.cost.view";
    public static final String INVENTORY_VIEW = "inventory.view";
    public static final String INVENTORY_ENTRY = "inventory.entry";
    public static final String INVENTORY_COUNT = "inventory.count";
    public static final String INVENTORY_APPROVE = "inventory.approve";
    public static final String FINANCE_VIEW = "finance.view";
    public static final String FINANCE_WRITE = "finance.write";
    public static final String FINANCE_ACCOUNTS = "finance.accounts.manage";
    public static final String SHIFT_OWN = "shift.own";
    public static final String SHIFT_APPROVE = "shift.approve";
    public static final String REPORTS_VIEW = "reports.view";
    public static final String USERS_MANAGE = "users.manage";
    public static final String SETTINGS_MANAGE = "settings.manage";
    public static final String AUDIT_VIEW = "audit.view";

    /** Ekranda gösterilecek grup → (kod → açıklama). */
    public static final Map<String, Map<String, String>> CATALOG = new LinkedHashMap<>();

    static {
        group("Genel", DASHBOARD_VIEW, "Dashboard'u görüntüleme", REPORTS_VIEW, "Raporlar", AUDIT_VIEW, "Denetim kayıtları");
        group("Satış", SALES_CREATE, "Satış yapma", SALES_VIEW, "Satış geçmişi", SALES_DISCOUNT_UNLIMITED,
                "Limitsiz indirim / indirim onayı", SHIFT_OWN, "Kendi kasa vardiyası", SHIFT_APPROVE, "Kasa farkı onayı");
        group("Ürün ve Stok", CATALOG_VIEW, "Ürünleri görüntüleme", CATALOG_WRITE, "Ürün yönetimi", CATALOG_PRICE,
                "Fiyat değiştirme", COST_VIEW, "Maliyet görüntüleme", INVENTORY_VIEW, "Stok görüntüleme",
                INVENTORY_ENTRY, "Stok girişi", INVENTORY_COUNT, "Stok sayımı", INVENTORY_APPROVE, "Sayım/düzeltme onayı");
        group("Finans", FINANCE_VIEW, "Finans görüntüleme", FINANCE_WRITE, "Para hareketi kaydı",
                FINANCE_ACCOUNTS, "Banka/kasa/POS hesabı tanımlama");
        group("Sistem", USERS_MANAGE, "Kullanıcı ve rol yönetimi", SETTINGS_MANAGE, "İşletme ayarları");
    }

    private static void group(String name, String... pairs) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            m.put(pairs[i], pairs[i + 1]);
        }
        CATALOG.put(name, m);
    }

    public static Set<String> all() {
        Set<String> s = new java.util.LinkedHashSet<>();
        CATALOG.values().forEach(m -> s.addAll(m.keySet()));
        return s;
    }

    public record DefaultRole(String code, String name, Set<String> permissions) {
    }

    public static List<DefaultRole> defaultRoles() {
        Set<String> owner = all();
        Set<String> manager = new java.util.LinkedHashSet<>(owner);
        manager.removeAll(Set.of(USERS_MANAGE, FINANCE_ACCOUNTS, SETTINGS_MANAGE));
        Set<String> cashier = Set.of(SALES_CREATE, SALES_VIEW, CATALOG_VIEW, INVENTORY_VIEW, SHIFT_OWN);
        Set<String> accounting = Set.of(DASHBOARD_VIEW, REPORTS_VIEW, AUDIT_VIEW, SALES_VIEW, CATALOG_VIEW, COST_VIEW,
                INVENTORY_VIEW, FINANCE_VIEW, FINANCE_WRITE);
        return List.of(
                new DefaultRole("OWNER", "İşletme Sahibi", owner),
                new DefaultRole("MANAGER", "Mağaza Müdürü", manager),
                new DefaultRole("CASHIER", "Kasiyer / Satış Danışmanı", cashier),
                new DefaultRole("ACCOUNTING", "Muhasebe", accounting));
    }

    private Permissions() {
    }
}
