package com.moveforward.butik.reporting;

import com.moveforward.butik.inventory.InventoryService;
import com.moveforward.butik.shared.Money;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Ana ekran: "bugün ne sattım, kasamda ne var, neye dikkat etmeliyim?" */
@RestController
@RequestMapping("/api/v1/reporting")
public class DashboardController {

    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    private final JdbcClient jdbc;
    private final InventoryService inventory;

    public DashboardController(JdbcClient jdbc, InventoryService inventory) {
        this.jdbc = jdbc;
        this.inventory = inventory;
    }

    public record Kpi(BigDecimal revenue, long saleCount, BigDecimal grossProfit, BigDecimal avgBasket, long items,
                      BigDecimal discountTotal) {
    }

    public record Point(String label, BigDecimal value, BigDecimal previous) {
    }

    public record Finance(BigDecimal cash, BigDecimal bank, BigDecimal posPending, BigDecimal creditCard,
                          BigDecimal customerReceivables, BigDecimal supplierPayables) {
    }

    public record CriticalItem(UUID productId, String productName, String sku, String variantLabel, int onHand,
                               int minStock) {
    }

    public record RecentSale(UUID id, String no, OffsetDateTime soldAt, String userName, int itemCount,
                             BigDecimal total, String methods, String status) {
    }

    public record Action(String type, String title, String description, int count, String link) {
    }

    public record CategoryShare(String name, BigDecimal revenue) {
    }

    public record Dashboard(Kpi current, Kpi previous, List<Point> series, Finance finance,
                            InventoryService.StockSummary stock, List<CriticalItem> critical,
                            List<RecentSale> recentSales, List<Action> actions, List<CategoryShare> categories,
                            long deadStock30d) {
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('dashboard.view')")
    public Dashboard dashboard(@RequestParam(defaultValue = "today") String period) {
        LocalDate today = LocalDate.now(TR);
        LocalDate from;
        LocalDate prevFrom;
        int days;
        switch (period) {
            case "week" -> {
                days = 7;
                from = today.minusDays(6);
            }
            case "month" -> {
                days = 30;
                from = today.minusDays(29);
            }
            default -> {
                days = 1;
                from = today;
            }
        }
        prevFrom = from.minusDays(days);
        Kpi current = kpi(from, today.plusDays(1));
        Kpi previous = kpi(prevFrom, from);
        List<Point> series = days == 1 ? hourly(today) : daily(from, days);

        Finance fin = jdbc.sql("""
                        SELECT coalesce(sum(m.amount) FILTER (WHERE a.type = 'CASH'), 0) AS cash,
                               coalesce(sum(m.amount) FILTER (WHERE a.type = 'BANK'), 0) AS bank,
                               coalesce(sum(m.amount) FILTER (WHERE a.type = 'POS'), 0) AS pos_pending,
                               coalesce(sum(m.amount) FILTER (WHERE a.type = 'CREDIT_CARD'), 0) AS credit_card,
                               0::numeric AS customer_receivables, 0::numeric AS supplier_payables
                        FROM finance_accounts a LEFT JOIN finance_movements m ON m.account_id = a.id""")
                .query(Finance.class).single();

        List<CriticalItem> critical = jdbc.sql("""
                        SELECT p.id AS product_id, p.name AS product_name, v.sku,
                               concat_ws(' / ', v.color, nullif(v.size, 'STD')) AS variant_label,
                               coalesce(sum(b.on_hand), 0)::int AS on_hand, v.min_stock
                        FROM variants v JOIN products p ON p.id = v.product_id LEFT JOIN stock_balances b ON b.variant_id = v.id
                        WHERE v.active AND p.active
                        GROUP BY p.id, v.id HAVING coalesce(sum(b.on_hand), 0) <= v.min_stock
                        ORDER BY coalesce(sum(b.on_hand), 0), p.name LIMIT 8""")
                .query(CriticalItem.class).list();

        List<RecentSale> recent = jdbc.sql("""
                        SELECT s.id, s.no, s.sold_at, u.full_name AS user_name,
                               (SELECT coalesce(sum(qty), 0) FROM sale_lines l WHERE l.sale_id = s.id)::int AS item_count,
                               s.total, (SELECT string_agg(DISTINCT p.method, ',') FROM payments p WHERE p.sale_id = s.id) AS methods,
                               s.status
                        FROM sales s JOIN users u ON u.id = s.user_id ORDER BY s.sold_at DESC LIMIT 8""")
                .query(RecentSale.class).list();

        List<Action> actions = new ArrayList<>();
        int pendingShifts = count("SELECT count(*) FROM shifts WHERE status = 'PENDING_APPROVAL'");
        if (pendingShifts > 0) {
            actions.add(new Action("SHIFT_DIFF", "Onay bekleyen kasa farkı",
                    pendingShifts + " vardiya kapanışında kasa farkı onay bekliyor", pendingShifts, "/finans/kasa"));
        }
        int pendingCounts = count("SELECT count(*) FROM stock_counts WHERE status = 'SUBMITTED'");
        if (pendingCounts > 0) {
            actions.add(new Action("COUNT", "Onay bekleyen stok sayımı",
                    pendingCounts + " sayım farkı stoğa işlenmeyi bekliyor", pendingCounts, "/stok/sayim"));
        }
        int negative = count("SELECT count(*) FROM stock_balances WHERE on_hand < 0");
        if (negative > 0) {
            actions.add(new Action("NEGATIVE_STOCK", "Eksi stok",
                    negative + " varyantın stoğu eksiye düştü; sayımla kontrol edin", negative, "/stok?status=OUT"));
        }
        int crit = (int) (inventory.summary().criticalVariants() + inventory.summary().outOfStockVariants());
        if (crit > 0) {
            actions.add(new Action("CRITICAL_STOCK", "Kritik stok seviyesi",
                    crit + " varyant minimum seviyede veya tükendi", crit, "/stok?status=CRITICAL"));
        }
        BigDecimal posDue = jdbc.sql("""
                        SELECT coalesce(sum(m.amount), 0) FROM finance_movements m JOIN finance_accounts a ON a.id = m.account_id
                        WHERE a.type = 'POS' AND (m.value_date IS NULL OR m.value_date <= current_date)""")
                .query(BigDecimal.class).single();
        if (posDue.signum() > 0) {
            actions.add(new Action("POS_DUE", "Valörü gelen POS alacağı",
                    "₺" + posDue.setScale(0, RoundingMode.HALF_UP).toPlainString() + " bankaya aktarılmayı bekliyor", 1,
                    "/finans/pos"));
        }
        int openShifts = count("SELECT count(*) FROM shifts WHERE status = 'OPEN'");
        if (openShifts > 0) {
            actions.add(new Action("OPEN_SHIFT", "Açık vardiya", openShifts + " kasa vardiyası açık", openShifts,
                    "/finans/kasa"));
        }

        List<CategoryShare> cats = jdbc.sql("""
                        SELECT coalesce(c.name, 'Kategorisiz') AS name, sum(l.line_total) AS revenue
                        FROM sale_lines l JOIN sales s ON s.id = l.sale_id JOIN variants v ON v.id = l.variant_id
                        JOIN products p ON p.id = v.product_id LEFT JOIN catalog_terms c ON c.id = p.category_id
                        WHERE s.status = 'COMPLETED' AND s.sold_at >= :from
                        GROUP BY c.name ORDER BY revenue DESC LIMIT 6""")
                .param("from", from.atStartOfDay(TR).toOffsetDateTime()).query(CategoryShare.class).list();

        long dead = jdbc.sql("""
                        SELECT count(*) FROM products p WHERE p.active
                          AND EXISTS (SELECT 1 FROM variants v JOIN stock_balances b ON b.variant_id = v.id
                                      WHERE v.product_id = p.id AND b.on_hand > 0)
                          AND NOT EXISTS (SELECT 1 FROM sale_lines l JOIN sales s ON s.id = l.sale_id
                                          JOIN variants v ON v.id = l.variant_id
                                          WHERE v.product_id = p.id AND s.sold_at >= now() - interval '30 days')""")
                .query(Long.class).single();

        return new Dashboard(current, previous, series, fin, inventory.summary(), critical, recent, actions, cats, dead);
    }

    private int count(String sql) {
        return jdbc.sql(sql).query(Integer.class).single();
    }

    /** Brüt kâr = KDV hariç satış − ortalama maliyet − POS komisyonu. */
    private Kpi kpi(LocalDate from, LocalDate toExclusive) {
        record Agg(long count, BigDecimal revenue, BigDecimal vat, BigDecimal cost, BigDecimal commission,
                   BigDecimal discount) {
        }
        Agg a = jdbc.sql("""
                        SELECT count(*) AS count, coalesce(sum(total), 0) AS revenue, coalesce(sum(vat_total), 0) AS vat,
                               coalesce(sum(cost_total), 0) AS cost, coalesce(sum(commission), 0) AS commission,
                               coalesce(sum(discount_total), 0) AS discount
                        FROM sales WHERE status = 'COMPLETED' AND sold_at >= :f AND sold_at < :t""")
                .param("f", from.atStartOfDay(TR).toOffsetDateTime()).param("t", toExclusive.atStartOfDay(TR).toOffsetDateTime())
                .query(Agg.class).single();
        long items = jdbc.sql("""
                        SELECT coalesce(sum(l.qty), 0) FROM sale_lines l JOIN sales s ON s.id = l.sale_id
                        WHERE s.status = 'COMPLETED' AND s.sold_at >= :f AND s.sold_at < :t""")
                .param("f", from.atStartOfDay(TR).toOffsetDateTime()).param("t", toExclusive.atStartOfDay(TR).toOffsetDateTime())
                .query(Long.class).single();
        BigDecimal profit = a.revenue().subtract(a.vat()).subtract(a.cost()).subtract(a.commission());
        BigDecimal avg = a.count() == 0 ? Money.ZERO : a.revenue().divide(BigDecimal.valueOf(a.count()), 2, RoundingMode.HALF_UP);
        return new Kpi(Money.of(a.revenue()), a.count(), Money.of(profit), avg, items, Money.of(a.discount()));
    }

    private List<Point> daily(LocalDate from, int days) {
        LocalDate prevFrom = from.minusDays(days);
        Map<LocalDate, BigDecimal> totals = new java.util.HashMap<>();
        jdbc.sql("""
                        SELECT (sold_at AT TIME ZONE 'Europe/Istanbul')::date AS day, sum(total) AS total FROM sales
                        WHERE status = 'COMPLETED' AND sold_at >= :f GROUP BY 1""")
                .param("f", prevFrom.atStartOfDay(TR).toOffsetDateTime()).query().listOfRows()
                .forEach(r -> totals.put(((java.sql.Date) r.get("day")).toLocalDate(), (BigDecimal) r.get("total")));
        List<Point> out = new ArrayList<>();
        for (int i = 0; i < days; i++) {
            LocalDate d = from.plusDays(i);
            out.add(new Point(String.format("%02d.%02d", d.getDayOfMonth(), d.getMonthValue()),
                    Money.of(totals.get(d)), Money.of(totals.get(d.minusDays(days)))));
        }
        return out;
    }

    private List<Point> hourly(LocalDate day) {
        Map<String, BigDecimal> today = new java.util.HashMap<>();
        Map<String, BigDecimal> yesterday = new java.util.HashMap<>();
        jdbc.sql("""
                        SELECT (sold_at AT TIME ZONE 'Europe/Istanbul')::date AS day,
                               extract(hour FROM sold_at AT TIME ZONE 'Europe/Istanbul')::int AS h, sum(total) AS total
                        FROM sales WHERE status = 'COMPLETED' AND sold_at >= :f AND sold_at < :t GROUP BY 1, 2""")
                .param("f", day.minusDays(1).atStartOfDay(TR).toOffsetDateTime())
                .param("t", day.plusDays(1).atStartOfDay(TR).toOffsetDateTime()).query().listOfRows()
                .forEach(r -> {
                    LocalDate d = ((java.sql.Date) r.get("day")).toLocalDate();
                    (d.equals(day) ? today : yesterday).put(String.valueOf(r.get("h")), (BigDecimal) r.get("total"));
                });
        List<Point> out = new ArrayList<>();
        BigDecimal cumToday = BigDecimal.ZERO;
        BigDecimal cumYesterday = BigDecimal.ZERO;
        int nowHour = OffsetDateTime.now(TR).getHour();
        for (int h = 9; h <= 21; h++) {
            cumYesterday = cumYesterday.add(Money.nz(yesterday.get(String.valueOf(h))));
            cumToday = cumToday.add(Money.nz(today.get(String.valueOf(h))));
            out.add(new Point(String.format("%02d:00", h), h <= nowHour ? Money.of(cumToday) : null, Money.of(cumYesterday)));
        }
        return out;
    }
}
