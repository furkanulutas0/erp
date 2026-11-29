package com.moveforward.butik.inventory;

import com.moveforward.butik.audit.AuditService;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.Money;
import com.moveforward.butik.shared.Sequences;
import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class InventoryService {

    private final JdbcClient jdbc;
    private final StockLedger ledger;
    private final Sequences sequences;
    private final AuditService audit;

    public InventoryService(JdbcClient jdbc, StockLedger ledger, Sequences sequences, AuditService audit) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        this.sequences = sequences;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ bakiyeler

    public record BalanceRow(UUID variantId, UUID productId, String productName, String modelCode, String categoryName,
                             String sku, String barcode, String size, String color, int onHand, int reserved,
                             int available, int minStock, BigDecimal avgCost, BigDecimal salePrice, String status) {
    }

    public List<BalanceRow> balances(String q, UUID categoryId, String size, String color, String status) {
        String like = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        List<BalanceRow> rows = jdbc.sql("""
                        SELECT v.id AS variant_id, p.id AS product_id, p.name AS product_name, p.model_code,
                               c.name AS category_name, v.sku,
                               (SELECT min(code) FROM barcodes bc WHERE bc.variant_id = v.id) AS barcode,
                               v.size, v.color,
                               coalesce(sum(b.on_hand), 0)::int AS on_hand, coalesce(sum(b.reserved), 0)::int AS reserved,
                               (coalesce(sum(b.on_hand), 0) - coalesce(sum(b.reserved), 0))::int AS available,
                               v.min_stock, v.avg_cost, v.sale_price,
                               CASE WHEN coalesce(sum(b.on_hand), 0) <= 0 THEN 'OUT'
                                    WHEN coalesce(sum(b.on_hand), 0) <= v.min_stock THEN 'CRITICAL'
                                    ELSE 'NORMAL' END AS status
                        FROM variants v JOIN products p ON p.id = v.product_id
                        LEFT JOIN catalog_terms c ON c.id = p.category_id
                        LEFT JOIN stock_balances b ON b.variant_id = v.id
                        WHERE v.active AND p.active
                          AND (CAST(:q AS text) IS NULL OR lower(p.name) LIKE :q OR lower(v.sku) LIKE :q
                               OR lower(p.model_code) LIKE :q
                               OR EXISTS (SELECT 1 FROM barcodes bc WHERE bc.variant_id = v.id AND bc.code LIKE :q))
                          AND (CAST(:cat AS uuid) IS NULL OR p.category_id = :cat)
                          AND (CAST(:size AS text) IS NULL OR v.size = :size)
                          AND (CAST(:color AS text) IS NULL OR v.color = :color)
                        GROUP BY v.id, p.id, c.name
                        ORDER BY p.name, v.color, v.created_at""")
                .param("q", like).param("cat", categoryId).param("size", size).param("color", color)
                .query(BalanceRow.class).list();
        if (status != null && !status.isBlank()) {
            rows = rows.stream().filter(r -> r.status().equals(status)).toList();
        }
        if (!CurrentUser.get().can(Permissions.COST_VIEW)) {
            rows = rows.stream().map(r -> new BalanceRow(r.variantId(), r.productId(), r.productName(), r.modelCode(),
                    r.categoryName(), r.sku(), r.barcode(), r.size(), r.color(), r.onHand(), r.reserved(),
                    r.available(), r.minStock(), null, r.salePrice(), r.status())).toList();
        }
        return rows;
    }

    public record StockSummary(long totalUnits, BigDecimal stockValue, BigDecimal retailValue, long criticalVariants,
                               long outOfStockVariants, long activeProducts, long activeVariants) {
    }

    public StockSummary summary() {
        StockSummary s = jdbc.sql("""
                        WITH v AS (
                          SELECT v.id, v.product_id, v.avg_cost, v.sale_price, v.min_stock,
                                 coalesce((SELECT sum(on_hand) FROM stock_balances b WHERE b.variant_id = v.id), 0) AS qty
                          FROM variants v JOIN products p ON p.id = v.product_id WHERE v.active AND p.active)
                        SELECT coalesce(sum(greatest(qty, 0)), 0) AS total_units,
                               coalesce(sum(greatest(qty, 0) * avg_cost), 0)::numeric(18,2) AS stock_value,
                               coalesce(sum(greatest(qty, 0) * sale_price), 0)::numeric(18,2) AS retail_value,
                               count(*) FILTER (WHERE qty > 0 AND qty <= min_stock) AS critical_variants,
                               count(*) FILTER (WHERE qty <= 0) AS out_of_stock_variants,
                               count(DISTINCT product_id) AS active_products, count(*) AS active_variants
                        FROM v""")
                .query(StockSummary.class).single();
        if (!CurrentUser.get().can(Permissions.COST_VIEW)) {
            return new StockSummary(s.totalUnits(), null, s.retailValue(), s.criticalVariants(),
                    s.outOfStockVariants(), s.activeProducts(), s.activeVariants());
        }
        return s;
    }

    // ------------------------------------------------------------------ hareketler

    public record MovementRow(UUID id, OffsetDateTime occurredAt, String type, int qty, BigDecimal unitCost,
                              String productName, String sku, String size, String color, String locationName,
                              String sourceType, String sourceNo, String note, String userName) {
    }

    public List<MovementRow> movements(String type, UUID variantId, String q, int limit) {
        String like = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        List<MovementRow> rows = jdbc.sql("""
                        SELECT m.id, m.occurred_at, m.type, m.qty, m.unit_cost, p.name AS product_name, v.sku, v.size,
                               v.color, l.name AS location_name, m.source_type, m.source_no, m.note,
                               u.full_name AS user_name
                        FROM stock_movements m JOIN variants v ON v.id = m.variant_id JOIN products p ON p.id = v.product_id
                        JOIN locations l ON l.id = m.location_id LEFT JOIN users u ON u.id = m.created_by
                        WHERE (CAST(:type AS text) IS NULL OR m.type = :type)
                          AND (CAST(:v AS uuid) IS NULL OR m.variant_id = :v)
                          AND (CAST(:q AS text) IS NULL OR lower(p.name) LIKE :q OR lower(v.sku) LIKE :q
                               OR lower(coalesce(m.source_no, '')) LIKE :q)
                        ORDER BY m.occurred_at DESC, m.created_at DESC LIMIT :limit""")
                .param("type", type).param("v", variantId).param("q", like).param("limit", Math.min(limit, 1000))
                .query(MovementRow.class).list();
        if (!CurrentUser.get().can(Permissions.COST_VIEW)) {
            rows = rows.stream().map(r -> new MovementRow(r.id(), r.occurredAt(), r.type(), r.qty(), null,
                    r.productName(), r.sku(), r.size(), r.color(), r.locationName(), r.sourceType(), r.sourceNo(),
                    r.note(), r.userName())).toList();
        }
        return rows;
    }

    // ------------------------------------------------------------------ stok girişi

    public record EntryLine(UUID variantId, int qty, BigDecimal unitCost) {
    }

    public record StockEntry(String supplierName, String documentNo, String note, List<EntryLine> lines) {
    }

    public record EntryResult(String no, int totalQty, BigDecimal totalCost) {
    }

    @Transactional
    public EntryResult entry(StockEntry r) {
        if (r.lines() == null || r.lines().isEmpty()) {
            throw ApiException.badRequest("VALIDATION", "En az bir ürün satırı ekleyin.");
        }
        CurrentUser me = CurrentUser.get();
        String no = sequences.nextNo("GRS", 5);
        UUID sourceId = UUID.randomUUID();
        int totalQty = 0;
        BigDecimal totalCost = BigDecimal.ZERO;
        String note = join(r.supplierName(), r.documentNo(), r.note());
        for (EntryLine l : r.lines()) {
            if (l.qty() <= 0) {
                throw ApiException.badRequest("VALIDATION", "Adet sıfırdan büyük olmalıdır.");
            }
            BigDecimal cost = Money.of(l.unitCost());
            ledger.record(new StockLedger.Entry(l.variantId(), me.locationId(), StockLedger.Type.PURCHASE_IN, l.qty(),
                    cost, "STOCK_ENTRY", sourceId, no, note, me.id(), null));
            jdbc.sql("UPDATE variants SET purchase_price = :c WHERE id = :v AND :c > 0")
                    .param("c", cost).param("v", l.variantId()).update();
            totalQty += l.qty();
            totalCost = totalCost.add(cost.multiply(BigDecimal.valueOf(l.qty())));
        }
        audit.log("inventory", "STOCK_ENTRY", "StockEntry", no, null,
                Map.of("lines", r.lines().size(), "qty", totalQty, "supplier", String.valueOf(r.supplierName())));
        return new EntryResult(no, totalQty, Money.of(totalCost));
    }

    // ------------------------------------------------------------------ düzeltme (fire/zayi, düzeltme)

    public record Adjustment(UUID variantId, Integer newQty, Integer delta, String reason, String note) {
    }

    private static final Set<String> ADJ_REASONS = Set.of("WASTE", "ADJUSTMENT");

    @Transactional
    public Map<String, Object> adjust(Adjustment r) {
        CurrentUser me = CurrentUser.get();
        String reason = r.reason() == null ? "ADJUSTMENT" : r.reason();
        if (!ADJ_REASONS.contains(reason)) {
            throw ApiException.badRequest("VALIDATION", "Geçersiz düzeltme nedeni.");
        }
        if (r.note() == null || r.note().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Düzeltme açıklaması zorunludur.");
        }
        int current = ledger.onHand(r.variantId(), me.locationId());
        int delta = r.delta() != null ? r.delta() : (r.newQty() == null ? 0 : r.newQty() - current);
        if (delta == 0) {
            throw ApiException.badRequest("NO_CHANGE", "Stok miktarı değişmiyor.");
        }
        String no = sequences.nextNo("DZT", 5);
        BigDecimal cost = jdbc.sql("SELECT avg_cost FROM variants WHERE id = :v").param("v", r.variantId())
                .query(BigDecimal.class).single();
        ledger.record(new StockLedger.Entry(r.variantId(), me.locationId(), StockLedger.Type.valueOf(reason), delta,
                cost, "ADJUSTMENT", null, no, r.note(), me.id(), null));
        audit.log("inventory", "STOCK_ADJUSTED", "Variant", r.variantId(),
                Map.of("onHand", current), Map.of("onHand", current + delta, "reason", reason, "note", r.note(), "no", no));
        return Map.of("no", no, "before", current, "after", current + delta);
    }

    // ------------------------------------------------------------------ sayım

    public record CountRow(UUID id, String no, String name, String scope, String categoryName, String status,
                           OffsetDateTime createdAt, String createdByName, long lineCount, long countedLines,
                           long diffLines, long diffQty) {
    }

    public List<CountRow> counts() {
        return jdbc.sql("""
                        SELECT c.id, c.no, c.name, c.scope, t.name AS category_name, c.status, c.created_at,
                               u.full_name AS created_by_name,
                               count(l.id) AS line_count, count(l.counted_qty) AS counted_lines,
                               count(l.id) FILTER (WHERE l.counted_qty IS NOT NULL AND l.counted_qty <> l.system_qty) AS diff_lines,
                               coalesce(sum(l.counted_qty - l.system_qty) FILTER (WHERE l.counted_qty IS NOT NULL), 0) AS diff_qty
                        FROM stock_counts c LEFT JOIN stock_count_lines l ON l.count_id = c.id
                        LEFT JOIN catalog_terms t ON t.id = c.category_id LEFT JOIN users u ON u.id = c.created_by
                        GROUP BY c.id, t.name, u.full_name ORDER BY c.created_at DESC""")
                .query(CountRow.class).list();
    }

    public record NewCount(String name, UUID categoryId) {
    }

    @Transactional
    public UUID startCount(NewCount r) {
        CurrentUser me = CurrentUser.get();
        String no = sequences.nextNo("SYM", 4);
        UUID id = jdbc.sql("""
                        INSERT INTO stock_counts (tenant_id, no, name, scope, category_id, location_id, created_by)
                        VALUES (app_current_tenant(), :no, :name, :scope, :cat, :loc, :by) RETURNING id""")
                .param("no", no).param("name", r.name() == null || r.name().isBlank() ? "Stok sayımı " + no : r.name())
                .param("scope", r.categoryId() == null ? "FULL" : "CATEGORY").param("cat", r.categoryId())
                .param("loc", me.locationId()).param("by", me.id()).query(UUID.class).single();
        // sistem stoğu sayım başladığı andaki bakiye olarak dondurulur
        jdbc.sql("""
                        INSERT INTO stock_count_lines (tenant_id, count_id, variant_id, system_qty)
                        SELECT app_current_tenant(), :id, v.id,
                               coalesce((SELECT on_hand FROM stock_balances b WHERE b.variant_id = v.id AND b.location_id = :loc), 0)
                        FROM variants v JOIN products p ON p.id = v.product_id
                        WHERE v.active AND p.active AND (CAST(:cat AS uuid) IS NULL OR p.category_id = :cat)""")
                .param("id", id).param("loc", me.locationId()).param("cat", r.categoryId()).update();
        return id;
    }

    public record CountLine(UUID id, UUID variantId, String productName, String sku, String size, String color,
                            int systemQty, Integer countedQty) {
    }

    public record CountDetail(CountRow count, List<CountLine> lines) {
    }

    public CountDetail count(UUID id) {
        CountRow c = counts().stream().filter(x -> x.id().equals(id)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Sayım bulunamadı."));
        List<CountLine> lines = jdbc.sql("""
                        SELECT l.id, l.variant_id, p.name AS product_name, v.sku, v.size, v.color, l.system_qty, l.counted_qty
                        FROM stock_count_lines l JOIN variants v ON v.id = l.variant_id JOIN products p ON p.id = v.product_id
                        WHERE l.count_id = :id ORDER BY p.name, v.color, v.created_at""")
                .param("id", id).query(CountLine.class).list();
        return new CountDetail(c, lines);
    }

    public record CountEntry(UUID lineId, Integer countedQty) {
    }

    @Transactional
    public void saveCountLines(UUID id, List<CountEntry> entries) {
        requireStatus(id, "OPEN");
        for (CountEntry e : entries) {
            if (e.countedQty() != null && e.countedQty() < 0) {
                throw ApiException.badRequest("VALIDATION", "Sayılan adet negatif olamaz.");
            }
            jdbc.sql("UPDATE stock_count_lines SET counted_qty = :q WHERE id = :l AND count_id = :c")
                    .param("q", e.countedQty()).param("l", e.lineId()).param("c", id).update();
        }
    }

    @Transactional
    public void submitCount(UUID id) {
        requireStatus(id, "OPEN");
        jdbc.sql("UPDATE stock_counts SET status = 'SUBMITTED', submitted_at = now(), version = version + 1 WHERE id = :id")
                .param("id", id).update();
    }

    /** Onay: farklar COUNT_DIFF hareketi olarak deftere yazılır. Sayılmayan satırlar değiştirilmez. */
    @Transactional
    public Map<String, Object> approveCount(UUID id) {
        requireStatus(id, "SUBMITTED");
        CurrentUser me = CurrentUser.get();
        CountDetail d = count(id);
        UUID loc = jdbc.sql("SELECT location_id FROM stock_counts WHERE id = :id").param("id", id).query(UUID.class).single();
        int moved = 0;
        int net = 0;
        for (CountLine l : d.lines()) {
            if (l.countedQty() == null) {
                continue;
            }
            int diff = l.countedQty() - l.systemQty();
            if (diff != 0) {
                BigDecimal cost = jdbc.sql("SELECT avg_cost FROM variants WHERE id = :v").param("v", l.variantId())
                        .query(BigDecimal.class).single();
                ledger.record(new StockLedger.Entry(l.variantId(), loc, StockLedger.Type.COUNT_DIFF, diff, cost,
                        "STOCK_COUNT", id, d.count().no(), "Sayım farkı", me.id(), null));
                moved++;
                net += diff;
            }
        }
        jdbc.sql("""
                        UPDATE stock_counts SET status = 'APPROVED', approved_at = now(), approved_by = :by,
                               version = version + 1 WHERE id = :id""")
                .param("by", me.id()).param("id", id).update();
        audit.log("inventory", "STOCK_COUNT_APPROVED", "StockCount", id, null,
                Map.of("no", d.count().no(), "movements", moved, "netDiff", net));
        return Map.of("movements", moved, "netDiff", net);
    }

    @Transactional
    public void cancelCount(UUID id) {
        String status = jdbc.sql("SELECT status FROM stock_counts WHERE id = :id").param("id", id)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("Sayım bulunamadı."));
        if ("APPROVED".equals(status)) {
            throw ApiException.badRequest("COUNT_APPROVED", "Onaylanmış sayım iptal edilemez.");
        }
        jdbc.sql("UPDATE stock_counts SET status = 'CANCELLED', version = version + 1 WHERE id = :id").param("id", id).update();
    }

    private void requireStatus(UUID id, String expected) {
        String status = jdbc.sql("SELECT status FROM stock_counts WHERE id = :id").param("id", id)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("Sayım bulunamadı."));
        if (!status.equals(expected)) {
            throw ApiException.badRequest("COUNT_STATUS", "Sayım bu işlem için uygun durumda değil.");
        }
    }

    private static String join(String... parts) {
        return String.join(" · ", java.util.Arrays.stream(parts).filter(p -> p != null && !p.isBlank()).toList());
    }
}
