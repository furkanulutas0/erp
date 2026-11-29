package com.moveforward.butik.catalog;

import com.moveforward.butik.audit.AuditService;
import com.moveforward.butik.inventory.StockLedger;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.Money;
import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class ProductService {

    private final JdbcClient jdbc;
    private final StockLedger ledger;
    private final AuditService audit;

    public ProductService(JdbcClient jdbc, StockLedger ledger, AuditService audit) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ list

    public record ProductRow(UUID id, String name, String modelCode, String categoryName, UUID categoryId,
                             String brandName, String seasonName, String imageUrl, boolean active, int variantCount,
                             long totalStock, BigDecimal minPrice, BigDecimal maxPrice, BigDecimal avgPurchasePrice,
                             String sizes, String colors, int criticalVariants, int outOfStockVariants) {
    }

    public List<ProductRow> list(String q, UUID categoryId, UUID brandId, UUID seasonId, String stock, String status) {
        String like = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        List<ProductRow> rows = jdbc.sql("""
                        WITH v AS (
                          SELECT v.product_id, v.id, v.size, v.color, v.sale_price, v.purchase_price, v.min_stock,
                                 coalesce((SELECT sum(on_hand) FROM stock_balances b WHERE b.variant_id = v.id), 0) AS stock
                          FROM variants v WHERE v.active)
                        SELECT p.id, p.name, p.model_code, c.name AS category_name, p.category_id, b.name AS brand_name,
                               s.name AS season_name, p.image_url, p.active,
                               count(v.id)::int AS variant_count, coalesce(sum(v.stock), 0) AS total_stock,
                               min(v.sale_price) AS min_price, max(v.sale_price) AS max_price,
                               avg(v.purchase_price)::numeric(18,2) AS avg_purchase_price,
                               (SELECT string_agg(q.size, ',') FROM (SELECT x.size FROM variants x WHERE x.product_id = p.id AND x.active
                                  GROUP BY x.size ORDER BY min(x.created_at)) q) AS sizes,
                               (SELECT string_agg(q.color, ',') FROM (SELECT x.color FROM variants x WHERE x.product_id = p.id AND x.active
                                  GROUP BY x.color ORDER BY min(x.created_at)) q) AS colors,
                               count(v.id) FILTER (WHERE v.stock > 0 AND v.stock <= v.min_stock)::int AS critical_variants,
                               count(v.id) FILTER (WHERE v.stock <= 0)::int AS out_of_stock_variants
                        FROM products p
                        LEFT JOIN v ON v.product_id = p.id
                        LEFT JOIN catalog_terms c ON c.id = p.category_id
                        LEFT JOIN catalog_terms b ON b.id = p.brand_id
                        LEFT JOIN catalog_terms s ON s.id = p.season_id
                        WHERE (CAST(:q AS text) IS NULL OR lower(p.name) LIKE :q OR lower(p.model_code) LIKE :q
                               OR EXISTS (SELECT 1 FROM variants x LEFT JOIN barcodes bc ON bc.variant_id = x.id
                                          WHERE x.product_id = p.id AND (lower(x.sku) LIKE :q OR bc.code LIKE :q)))
                          AND (CAST(:cat AS uuid) IS NULL OR p.category_id = :cat)
                          AND (CAST(:brand AS uuid) IS NULL OR p.brand_id = :brand)
                          AND (CAST(:season AS uuid) IS NULL OR p.season_id = :season)
                          AND (CAST(:status AS text) IS NULL OR (:status = 'ACTIVE' AND p.active) OR (:status = 'PASSIVE' AND NOT p.active))
                        GROUP BY p.id, c.name, b.name, s.name
                        ORDER BY p.created_at DESC""")
                .param("q", like).param("cat", categoryId).param("brand", brandId).param("season", seasonId)
                .param("status", status)
                .query(ProductRow.class).list();
        if (stock != null) {
            rows = rows.stream().filter(r -> switch (stock) {
                case "in" -> r.totalStock() > 0;
                case "critical" -> r.criticalVariants() > 0;
                case "out" -> r.outOfStockVariants() > 0;
                default -> true;
            }).toList();
        }
        if (!CurrentUser.get().can(Permissions.COST_VIEW)) {
            rows = rows.stream().map(r -> new ProductRow(r.id(), r.name(), r.modelCode(), r.categoryName(),
                    r.categoryId(), r.brandName(), r.seasonName(), r.imageUrl(), r.active(), r.variantCount(),
                    r.totalStock(), r.minPrice(), r.maxPrice(), null, r.sizes(), r.colors(), r.criticalVariants(),
                    r.outOfStockVariants())).toList();
        }
        return rows;
    }

    // ------------------------------------------------------------------ create

    public record NewVariant(String size, String color, String sku, String barcode, BigDecimal purchasePrice,
                             BigDecimal salePrice, BigDecimal onlinePrice, Integer minStock, Integer initialStock) {
    }

    public record NewProduct(String name, String modelCode, UUID categoryId, UUID brandId, UUID seasonId,
                             String description, String imageUrl, BigDecimal vatRate, List<NewVariant> variants) {
    }

    @Transactional
    public UUID create(NewProduct r) {
        if (r.name() == null || r.name().isBlank() || r.modelCode() == null || r.modelCode().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Ürün adı ve model kodu zorunludur.");
        }
        if (r.variants() == null || r.variants().isEmpty()) {
            throw ApiException.badRequest("VALIDATION", "En az bir varyant seçilmelidir.");
        }
        CurrentUser me = CurrentUser.get();
        String model = r.modelCode().trim().toUpperCase(Locale.ROOT);
        UUID productId = jdbc.sql("""
                        INSERT INTO products (tenant_id, model_code, name, category_id, brand_id, season_id, vat_rate,
                                              description, image_url, created_by)
                        VALUES (app_current_tenant(), :code, :name, :cat, :brand, :season, :vat, :desc, :img, :by)
                        RETURNING id""")
                .param("code", model).param("name", r.name().trim()).param("cat", r.categoryId())
                .param("brand", r.brandId()).param("season", r.seasonId())
                .param("vat", r.vatRate() == null ? BigDecimal.TEN : r.vatRate())
                .param("desc", r.description()).param("img", r.imageUrl()).param("by", me.id())
                .query(UUID.class).single();
        Set<String> seen = new HashSet<>();
        for (NewVariant v : r.variants()) {
            String key = (v.size() + "|" + v.color()).toLowerCase(Locale.ROOT);
            if (!seen.add(key)) {
                throw ApiException.badRequest("DUPLICATE_VARIANT", "Aynı beden/renk iki kez seçilmiş: " + v.size() + " / " + v.color());
            }
            addVariant(productId, model, v, me);
        }
        audit.log("catalog", "PRODUCT_CREATED", "Product", productId, null,
                Map.of("name", r.name(), "modelCode", model, "variants", r.variants().size()));
        return productId;
    }

    @Transactional
    public UUID addVariant(UUID productId, String modelCode, NewVariant v, CurrentUser me) {
        if (v.salePrice() == null || v.salePrice().signum() < 0) {
            throw ApiException.badRequest("VALIDATION", "Satış fiyatı zorunludur.");
        }
        String sku = v.sku() == null || v.sku().isBlank() ? sku(modelCode, v.size(), v.color()) : v.sku().trim().toUpperCase(Locale.ROOT);
        BigDecimal purchase = Money.of(v.purchasePrice());
        UUID variantId = jdbc.sql("""
                        INSERT INTO variants (tenant_id, product_id, sku, size, color, purchase_price, sale_price,
                                              online_price, avg_cost, min_stock, created_by)
                        VALUES (app_current_tenant(), :p, :sku, :size, :color, :pp, :sp, :op, :pp, :min, :by)
                        RETURNING id""")
                .param("p", productId).param("sku", sku).param("size", v.size()).param("color", v.color())
                .param("pp", purchase).param("sp", Money.of(v.salePrice()))
                .param("op", v.onlinePrice() == null ? null : Money.of(v.onlinePrice()))
                .param("min", v.minStock() == null ? 0 : v.minStock()).param("by", me.id())
                .query(UUID.class).single();
        if (v.barcode() != null && !v.barcode().isBlank()) {
            jdbc.sql("INSERT INTO barcodes (tenant_id, variant_id, code) VALUES (app_current_tenant(), :v, :c)")
                    .param("v", variantId).param("c", v.barcode().trim()).update();
        }
        if (v.initialStock() != null && v.initialStock() > 0) {
            ledger.record(new StockLedger.Entry(variantId, me.locationId(), StockLedger.Type.OPENING, v.initialStock(),
                    purchase, "PRODUCT", productId, null, "Başlangıç stoğu", me.id(), null));
            // açılış hareketi ortalama maliyeti zaten alış fiyatına eşitler
            jdbc.sql("UPDATE variants SET avg_cost = :c WHERE id = :v").param("c", purchase).param("v", variantId).update();
        }
        return variantId;
    }

    static String sku(String model, String size, String color) {
        StringBuilder sb = new StringBuilder(model);
        if (size != null && !size.isBlank() && !"STD".equalsIgnoreCase(size)) {
            sb.append('-').append(size.trim().toUpperCase(Locale.ROOT));
        }
        if (color != null && !color.isBlank()) {
            String ascii = Normalizer.normalize(color.trim(), Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                    .replace('ı', 'i').replace('İ', 'I').toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
            sb.append('-').append(ascii, 0, Math.min(3, ascii.length()));
        }
        return sb.toString();
    }

    // ------------------------------------------------------------------ detail

    public record VariantRow(UUID id, String sku, String size, String color, String barcode, BigDecimal purchasePrice,
                             BigDecimal salePrice, BigDecimal onlinePrice, BigDecimal avgCost, int minStock,
                             int onHand, int reserved, boolean active) {
    }

    public record ProductInfo(UUID id, String name, String modelCode, UUID categoryId, String categoryName,
                              UUID brandId, String brandName, UUID seasonId, String seasonName, BigDecimal vatRate,
                              String description, String imageUrl, boolean active, OffsetDateTime createdAt) {
    }

    public record MovementRow(UUID id, OffsetDateTime occurredAt, String type, int qty, String sku, String size,
                              String color, String sourceNo, String note, String userName) {
    }

    public record Performance(long unitsSold, BigDecimal revenue, BigDecimal grossProfit, String topSize,
                              String topColor) {
    }

    public record ProductDetail(ProductInfo product, List<VariantRow> variants, List<MovementRow> movements,
                                Performance performance) {
    }

    public ProductDetail detail(UUID id) {
        ProductInfo p = jdbc.sql("""
                        SELECT p.id, p.name, p.model_code, p.category_id, c.name AS category_name, p.brand_id,
                               b.name AS brand_name, p.season_id, s.name AS season_name, p.vat_rate, p.description,
                               p.image_url, p.active, p.created_at
                        FROM products p LEFT JOIN catalog_terms c ON c.id = p.category_id
                        LEFT JOIN catalog_terms b ON b.id = p.brand_id LEFT JOIN catalog_terms s ON s.id = p.season_id
                        WHERE p.id = :id""")
                .param("id", id).query(ProductInfo.class).optional()
                .orElseThrow(() -> ApiException.notFound("Ürün bulunamadı."));
        boolean cost = CurrentUser.get().can(Permissions.COST_VIEW);
        List<VariantRow> variants = jdbc.sql("""
                        SELECT v.id, v.sku, v.size, v.color,
                               (SELECT string_agg(code, ', ') FROM barcodes bc WHERE bc.variant_id = v.id) AS barcode,
                               v.purchase_price, v.sale_price, v.online_price, v.avg_cost, v.min_stock,
                               coalesce((SELECT sum(on_hand) FROM stock_balances b WHERE b.variant_id = v.id), 0)::int AS on_hand,
                               coalesce((SELECT sum(reserved) FROM stock_balances b WHERE b.variant_id = v.id), 0)::int AS reserved,
                               v.active
                        FROM variants v WHERE v.product_id = :id ORDER BY v.color, v.created_at""")
                .param("id", id).query(VariantRow.class).list();
        if (!cost) {
            variants = variants.stream().map(v -> new VariantRow(v.id(), v.sku(), v.size(), v.color(), v.barcode(),
                    null, v.salePrice(), v.onlinePrice(), null, v.minStock(), v.onHand(), v.reserved(), v.active())).toList();
        }
        List<MovementRow> movements = jdbc.sql("""
                        SELECT m.id, m.occurred_at, m.type, m.qty, v.sku, v.size, v.color, m.source_no, m.note,
                               u.full_name AS user_name
                        FROM stock_movements m JOIN variants v ON v.id = m.variant_id LEFT JOIN users u ON u.id = m.created_by
                        WHERE v.product_id = :id ORDER BY m.occurred_at DESC LIMIT 100""")
                .param("id", id).query(MovementRow.class).list();
        record Agg(Long units, BigDecimal revenue, BigDecimal cost) {
        }
        Agg agg = jdbc.sql("""
                        SELECT coalesce(sum(l.qty), 0) AS units, coalesce(sum(l.line_total), 0) AS revenue,
                               coalesce(sum(l.unit_cost * l.qty), 0) AS cost
                        FROM sale_lines l JOIN sales s ON s.id = l.sale_id JOIN variants v ON v.id = l.variant_id
                        WHERE v.product_id = :id AND s.status = 'COMPLETED'""")
                .param("id", id).query(Agg.class).single();
        String topSize = jdbc.sql("""
                        SELECT v.size FROM sale_lines l JOIN variants v ON v.id = l.variant_id JOIN sales s ON s.id = l.sale_id
                        WHERE v.product_id = :id AND s.status = 'COMPLETED' GROUP BY v.size ORDER BY sum(l.qty) DESC LIMIT 1""")
                .param("id", id).query(String.class).optional().orElse(null);
        String topColor = jdbc.sql("""
                        SELECT v.color FROM sale_lines l JOIN variants v ON v.id = l.variant_id JOIN sales s ON s.id = l.sale_id
                        WHERE v.product_id = :id AND s.status = 'COMPLETED' GROUP BY v.color ORDER BY sum(l.qty) DESC LIMIT 1""")
                .param("id", id).query(String.class).optional().orElse(null);
        Performance perf = new Performance(agg.units(), Money.of(agg.revenue()),
                cost ? Money.of(agg.revenue().subtract(agg.cost())) : null, topSize, topColor);
        return new ProductDetail(p, variants, movements, perf);
    }

    // ------------------------------------------------------------------ update

    public record UpdateProduct(String name, UUID categoryId, UUID brandId, UUID seasonId, BigDecimal vatRate,
                                String description, String imageUrl, Boolean active) {
    }

    @Transactional
    public void update(UUID id, UpdateProduct r) {
        ProductInfo old = detail(id).product();
        jdbc.sql("""
                        UPDATE products SET name = coalesce(:name, name), category_id = :cat, brand_id = :brand,
                               season_id = :season, vat_rate = coalesce(:vat, vat_rate), description = :desc,
                               image_url = :img, active = coalesce(:active, active), version = version + 1
                        WHERE id = :id""")
                .param("name", r.name()).param("cat", r.categoryId()).param("brand", r.brandId())
                .param("season", r.seasonId()).param("vat", r.vatRate()).param("desc", r.description())
                .param("img", r.imageUrl()).param("active", r.active()).param("id", id).update();
        audit.log("catalog", "PRODUCT_UPDATED", "Product", id, old, r);
    }

    public record UpdateVariant(BigDecimal salePrice, BigDecimal onlinePrice, BigDecimal purchasePrice,
                                Integer minStock, Boolean active, String barcode) {
    }

    @Transactional
    public void updateVariant(UUID variantId, UpdateVariant r) {
        CurrentUser me = CurrentUser.get();
        VariantRow old = jdbc.sql("""
                        SELECT v.id, v.sku, v.size, v.color, NULL AS barcode, v.purchase_price, v.sale_price,
                               v.online_price, v.avg_cost, v.min_stock, 0 AS on_hand, 0 AS reserved, v.active
                        FROM variants v WHERE v.id = :id""")
                .param("id", variantId).query(VariantRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("Varyant bulunamadı."));
        boolean priceChange = (r.salePrice() != null && r.salePrice().compareTo(old.salePrice()) != 0)
                || (r.onlinePrice() != null && (old.onlinePrice() == null || r.onlinePrice().compareTo(old.onlinePrice()) != 0))
                || (r.purchasePrice() != null && r.purchasePrice().compareTo(old.purchasePrice()) != 0);
        if (priceChange && !me.can(Permissions.CATALOG_PRICE)) {
            throw ApiException.forbidden("Fiyat değiştirme yetkiniz bulunmuyor.");
        }
        jdbc.sql("""
                        UPDATE variants SET sale_price = coalesce(:sp, sale_price), online_price = coalesce(:op, online_price),
                               purchase_price = coalesce(:pp, purchase_price), min_stock = coalesce(:min, min_stock),
                               active = coalesce(:active, active), version = version + 1
                        WHERE id = :id""")
                .param("sp", r.salePrice()).param("op", r.onlinePrice()).param("pp", r.purchasePrice())
                .param("min", r.minStock()).param("active", r.active()).param("id", variantId).update();
        if (r.barcode() != null && !r.barcode().isBlank()) {
            jdbc.sql("""
                            INSERT INTO barcodes (tenant_id, variant_id, code) VALUES (app_current_tenant(), :v, :c)
                            ON CONFLICT (tenant_id, code) DO NOTHING""")
                    .param("v", variantId).param("c", r.barcode().trim()).update();
        }
        Map<String, Object> before = new LinkedHashMap<>();
        Map<String, Object> after = new LinkedHashMap<>();
        diff(before, after, "salePrice", old.salePrice(), r.salePrice());
        diff(before, after, "onlinePrice", old.onlinePrice(), r.onlinePrice());
        diff(before, after, "purchasePrice", old.purchasePrice(), r.purchasePrice());
        diff(before, after, "minStock", old.minStock(), r.minStock());
        diff(before, after, "active", old.active(), r.active());
        if (!after.isEmpty()) {
            audit.log("catalog", priceChange ? "PRICE_CHANGED" : "VARIANT_UPDATED", "Variant", variantId,
                    withSku(before, old.sku()), withSku(after, old.sku()));
        }
    }

    private static Map<String, Object> withSku(Map<String, Object> m, String sku) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sku", sku);
        out.putAll(m);
        return out;
    }

    private static void diff(Map<String, Object> before, Map<String, Object> after, String key, Object oldV, Object newV) {
        if (newV == null) {
            return;
        }
        boolean same = oldV instanceof BigDecimal a && newV instanceof BigDecimal b ? a.compareTo(b) == 0 : newV.equals(oldV);
        if (!same) {
            before.put(key, oldV);
            after.put(key, newV);
        }
    }

    // ------------------------------------------------------------------ POS katalog

    public record PosVariant(UUID id, String sku, String size, String color, BigDecimal price, int available) {
    }

    public record PosProduct(UUID id, String name, String modelCode, String categoryName, UUID categoryId,
                             String imageUrl, BigDecimal vatRate, List<PosVariant> variants) {
    }

    record PosRow(UUID productId, String name, String modelCode, String categoryName, UUID categoryId,
                  String imageUrl, BigDecimal vatRate, UUID variantId, String sku, String size, String color,
                  BigDecimal price, int available) {
    }

    public List<PosProduct> posCatalog(String q, UUID categoryId) {
        String like = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        UUID loc = CurrentUser.get().locationId();
        List<PosRow> rows = jdbc.sql("""
                        SELECT p.id AS product_id, p.name, p.model_code, c.name AS category_name, p.category_id,
                               p.image_url, p.vat_rate, v.id AS variant_id, v.sku, v.size, v.color,
                               v.sale_price AS price,
                               coalesce((SELECT b.on_hand - b.reserved FROM stock_balances b
                                          WHERE b.variant_id = v.id AND b.location_id = :loc), 0) AS available
                        FROM products p JOIN variants v ON v.product_id = p.id AND v.active
                        LEFT JOIN catalog_terms c ON c.id = p.category_id
                        WHERE p.active
                          AND (CAST(:cat AS uuid) IS NULL OR p.category_id = :cat)
                          AND (CAST(:q AS text) IS NULL OR lower(p.name) LIKE :q OR lower(p.model_code) LIKE :q
                               OR lower(v.sku) LIKE :q
                               OR EXISTS (SELECT 1 FROM barcodes bc WHERE bc.variant_id = v.id AND bc.code LIKE :q))
                        ORDER BY p.name, v.color, v.created_at
                        LIMIT 600""")
                .param("loc", loc).param("cat", categoryId).param("q", like)
                .query(PosRow.class).list();
        Map<UUID, PosProduct> out = new LinkedHashMap<>();
        for (PosRow r : rows) {
            out.computeIfAbsent(r.productId(), k -> new PosProduct(r.productId(), r.name(), r.modelCode(),
                            r.categoryName(), r.categoryId(), r.imageUrl(), r.vatRate(), new java.util.ArrayList<>()))
                    .variants().add(new PosVariant(r.variantId(), r.sku(), r.size(), r.color(), r.price(), r.available()));
        }
        return List.copyOf(out.values());
    }
}
