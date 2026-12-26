package com.moveforward.butik.sales;

import com.moveforward.butik.finance.FinanceLedger;
import com.moveforward.butik.finance.ShiftService;
import com.moveforward.butik.identity.AuthService;
import com.moveforward.butik.inventory.StockLedger;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.Money;
import com.moveforward.butik.shared.Sequences;
import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class SaleService {

    static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    private final JdbcClient jdbc;
    private final StockLedger stock;
    private final FinanceLedger finance;
    private final ShiftService shifts;
    private final Sequences sequences;
    private final AuthService auth;

    public SaleService(JdbcClient jdbc, StockLedger stock, FinanceLedger finance, ShiftService shifts,
                       Sequences sequences, AuthService auth) {
        this.jdbc = jdbc;
        this.stock = stock;
        this.finance = finance;
        this.shifts = shifts;
        this.sequences = sequences;
        this.auth = auth;
    }

    // ------------------------------------------------------------------ istek modeli

    public record LineRequest(UUID variantId, int qty, BigDecimal discount) {
    }

    public record PaymentRequest(String method, BigDecimal amount, UUID accountId, BigDecimal tendered,
                                 Integer installments) {
    }

    public record Approval(String email, String pin) {
    }

    public record SaleRequest(UUID clientUuid, List<LineRequest> lines, BigDecimal cartDiscount,
                              List<PaymentRequest> payments, String documentNo, String note, Approval approval) {
    }

    record VariantInfo(UUID id, String sku, String size, String color, BigDecimal salePrice, BigDecimal avgCost,
                       String productName, BigDecimal vatRate) {
    }

    record AccountInfo(UUID id, String type, String name, BigDecimal commissionRate, int valueDays) {
    }

    // ------------------------------------------------------------------ satış

    @Transactional
    public SaleDetail create(SaleRequest r) {
        return create(r, null);
    }

    /** soldAt yalnızca sistem içi kullanım (demo verisi) içindir; API her zaman sunucu saatini kullanır. */
    @Transactional
    public SaleDetail create(SaleRequest r, OffsetDateTime soldAtOverride) {
        if (r.clientUuid() == null) {
            throw ApiException.badRequest("VALIDATION", "İşlem kimliği (clientUuid) zorunludur.");
        }
        // Idempotent: aynı istemci UUID'si ikinci kez yazılmaz (çevrimdışı senkron ve tekrar denemeler için).
        UUID existing = jdbc.sql("SELECT id FROM sales WHERE client_uuid = :c").param("c", r.clientUuid())
                .query(UUID.class).optional().orElse(null);
        if (existing != null) {
            return detail(existing);
        }
        if (r.lines() == null || r.lines().isEmpty()) {
            throw ApiException.badRequest("EMPTY_CART", "Sepet boş.");
        }
        CurrentUser me = CurrentUser.get();
        ShiftService.ShiftRow shift = shifts.current(me.id())
                .orElseThrow(() -> ApiException.badRequest("NO_SHIFT", "Satış için önce kasa vardiyası açın."));
        OffsetDateTime soldAt = soldAtOverride != null ? soldAtOverride : OffsetDateTime.now(TR);

        // --- satırlar (fiyat her zaman sunucudaki güncel fiyattır)
        List<UUID> ids = r.lines().stream().map(LineRequest::variantId).distinct().toList();
        Map<UUID, VariantInfo> variants = new HashMap<>();
        jdbc.sql("""
                        SELECT v.id, v.sku, v.size, v.color, v.sale_price, v.avg_cost, p.name AS product_name, p.vat_rate
                        FROM variants v JOIN products p ON p.id = v.product_id
                        WHERE v.id IN (:ids) AND v.active AND p.active""")
                .param("ids", ids).query(VariantInfo.class).list().forEach(v -> variants.put(v.id(), v));

        record Line(VariantInfo v, int qty, BigDecimal gross, BigDecimal discount, BigDecimal total) {
        }
        List<Line> lines = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal lineDiscounts = BigDecimal.ZERO;
        for (LineRequest l : r.lines()) {
            VariantInfo v = variants.get(l.variantId());
            if (v == null) {
                throw ApiException.badRequest("UNKNOWN_VARIANT", "Sepetteki bir ürün artık satışta değil.");
            }
            if (l.qty() <= 0) {
                throw ApiException.badRequest("VALIDATION", "Adet sıfırdan büyük olmalıdır.");
            }
            BigDecimal gross = Money.of(v.salePrice().multiply(BigDecimal.valueOf(l.qty())));
            BigDecimal disc = Money.of(l.discount());
            if (disc.signum() < 0 || disc.compareTo(gross) > 0) {
                throw ApiException.badRequest("VALIDATION", "Satır indirimi satır tutarını aşamaz.");
            }
            lines.add(new Line(v, l.qty(), gross, disc, gross.subtract(disc)));
            subtotal = subtotal.add(gross);
            lineDiscounts = lineDiscounts.add(disc);
        }
        BigDecimal afterLines = subtotal.subtract(lineDiscounts);
        BigDecimal cartDiscount = Money.of(r.cartDiscount());
        if (cartDiscount.signum() < 0 || cartDiscount.compareTo(afterLines) > 0) {
            throw ApiException.badRequest("VALIDATION", "Sepet indirimi toplamı aşamaz.");
        }
        BigDecimal total = Money.of(afterLines.subtract(cartDiscount));
        BigDecimal discountTotal = lineDiscounts.add(cartDiscount);

        // --- indirim limiti: aşılırsa müdür onayı (PIN)
        UUID approvedBy = null;
        if (discountTotal.signum() > 0 && !me.can(Permissions.SALES_DISCOUNT_UNLIMITED)) {
            BigDecimal limit = discountLimit();
            BigDecimal pct = discountTotal.multiply(Money.HUNDRED).divide(subtotal, 2, RoundingMode.HALF_UP);
            if (pct.compareTo(limit) > 0) {
                if (r.approval() == null) {
                    throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "DISCOUNT_APPROVAL_REQUIRED",
                            "İndirim %" + pct.stripTrailingZeros().toPlainString() + " — yetki limitiniz %"
                                    + limit.stripTrailingZeros().toPlainString() + ". Müdür onayı gerekiyor.");
                }
                approvedBy = auth.verifyApprover(r.approval().email(), r.approval().pin(),
                        Permissions.SALES_DISCOUNT_UNLIMITED);
            }
        }

        // --- ödemeler
        if (r.payments() == null || r.payments().isEmpty()) {
            throw ApiException.badRequest("NO_PAYMENT", "Ödeme bilgisi eksik.");
        }
        BigDecimal paid = BigDecimal.ZERO;
        record Pay(String method, BigDecimal amount, BigDecimal tendered, AccountInfo account, BigDecimal commission,
                   int installments) {
        }
        List<Pay> pays = new ArrayList<>();
        for (PaymentRequest p : r.payments()) {
            BigDecimal amount = Money.of(p.amount());
            if (amount.signum() <= 0) {
                throw ApiException.badRequest("VALIDATION", "Ödeme tutarı sıfırdan büyük olmalıdır.");
            }
            AccountInfo acc = switch (p.method() == null ? "" : p.method()) {
                case "CASH" -> account(shift.cashAccountId());
                case "CARD" -> requireType(p.accountId(), "POS", "Kartlı ödeme için POS cihazı seçin.");
                case "TRANSFER" -> requireType(p.accountId(), "BANK", "Havale/EFT için banka hesabı seçin.");
                default -> throw ApiException.badRequest("PAYMENT_METHOD", "Bu ödeme yöntemi henüz desteklenmiyor.");
            };
            BigDecimal tendered = p.tendered() == null ? null : Money.of(p.tendered());
            if ("CASH".equals(p.method()) && tendered != null && tendered.compareTo(amount) < 0) {
                throw ApiException.badRequest("VALIDATION", "Alınan nakit, nakit ödeme tutarından az olamaz.");
            }
            // İstekteki tutar ürün bedelinin payıdır; kartta POS komisyonu bunun üstüne eklenip karttan çekilir.
            // Bankanın komisyonu da çekilen tutarın tamamı üzerinden hesaplanır.
            BigDecimal charged = amount;
            BigDecimal commission = Money.ZERO;
            if ("CARD".equals(p.method())) {
                charged = amount.add(Money.percentOf(amount, acc.commissionRate()));
                commission = Money.percentOf(charged, acc.commissionRate());
            }
            pays.add(new Pay(p.method(), charged, tendered, acc, commission,
                    p.installments() == null ? 1 : Math.max(1, p.installments())));
            paid = paid.add(amount);
        }
        if (paid.compareTo(total) != 0) {
            throw ApiException.badRequest("PAYMENT_MISMATCH",
                    "Ödeme toplamı (" + paid + ") satış tutarıyla (" + total + ") eşleşmiyor.");
        }

        BigDecimal productTotal = total;
        total = pays.stream().map(Pay::amount).reduce(Money.ZERO, BigDecimal::add);

        // --- KDV ve maliyet (sepet indirimi satırlara orantılı dağıtılır)
        BigDecimal vatTotal = BigDecimal.ZERO;
        BigDecimal costTotal = BigDecimal.ZERO;
        for (Line l : lines) {
            BigDecimal share = afterLines.signum() == 0 ? BigDecimal.ZERO
                    : cartDiscount.multiply(l.total()).divide(afterLines, 2, RoundingMode.HALF_UP);
            vatTotal = vatTotal.add(Money.vatIncluded(l.total().subtract(share), l.v().vatRate()));
            costTotal = costTotal.add(l.v().avgCost().multiply(BigDecimal.valueOf(l.qty())));
        }
        // POS farkı da satış bedelidir: KDV'si ürünlerle aynı oranda artar.
        if (total.compareTo(productTotal) != 0) {
            vatTotal = vatTotal.multiply(total).divide(productTotal, 2, RoundingMode.HALF_UP);
        }
        BigDecimal commissionTotal = pays.stream().map(Pay::commission).reduce(BigDecimal.ZERO, BigDecimal::add);

        // --- belge
        String no = sequences.nextNo("S", 6);
        UUID loc = locationOf(shift.id());
        UUID saleId = jdbc.sql("""
                        INSERT INTO sales (tenant_id, no, client_uuid, location_id, shift_id, user_id, sold_at, subtotal,
                                           discount_total, total, vat_total, cost_total, commission, document_no,
                                           approved_by, note)
                        VALUES (app_current_tenant(), :no, :cu, :loc, :shift, :u, :at, :sub, :disc, :total, :vat, :cost,
                                :com, :doc, :ap, :note) RETURNING id""")
                .param("no", no).param("cu", r.clientUuid()).param("loc", loc)
                .param("shift", shift.id()).param("u", me.id()).param("at", soldAt).param("sub", Money.of(subtotal))
                .param("disc", Money.of(discountTotal)).param("total", total).param("vat", Money.of(vatTotal))
                .param("cost", Money.of(costTotal)).param("com", Money.of(commissionTotal))
                .param("doc", blankToNull(r.documentNo())).param("ap", approvedBy).param("note", blankToNull(r.note()))
                .query(UUID.class).single();

        List<String> warnings = new ArrayList<>();
        for (Line l : lines) {
            jdbc.sql("""
                            INSERT INTO sale_lines (tenant_id, sale_id, variant_id, product_name, variant_label, sku, qty,
                                                    unit_price, discount, line_total, vat_rate, unit_cost)
                            VALUES (app_current_tenant(), :s, :v, :pn, :vl, :sku, :q, :up, :d, :t, :vat, :c)""")
                    .param("s", saleId).param("v", l.v().id()).param("pn", l.v().productName())
                    .param("vl", label(l.v())).param("sku", l.v().sku()).param("q", l.qty())
                    .param("up", l.v().salePrice()).param("d", l.discount()).param("t", l.total())
                    .param("vat", l.v().vatRate()).param("c", l.v().avgCost()).update();
            stock.record(new StockLedger.Entry(l.v().id(), loc, StockLedger.Type.SALE_OUT, -l.qty(), l.v().avgCost(),
                    "SALE", saleId, no, null, me.id(), soldAt));
            // Stok eksiye düşse de satış reddedilmez; uyarı üretilir, manuel sayımla düzeltilir.
            if (stock.onHand(l.v().id(), loc) < 0) {
                warnings.add(l.v().productName() + " (" + label(l.v()) + ") stoğu eksiye düştü.");
            }
        }
        LocalDate day = soldAt.atZoneSameInstant(TR).toLocalDate();
        for (Pay p : pays) {
            jdbc.sql("""
                            INSERT INTO payments (tenant_id, sale_id, method, amount, tendered, account_id, installments, commission)
                            VALUES (app_current_tenant(), :s, :m, :a, :t, :acc, :inst, :com)""")
                    .param("s", saleId).param("m", p.method()).param("a", p.amount()).param("t", p.tendered())
                    .param("acc", p.account().id()).param("inst", p.installments()).param("com", p.commission()).update();
            LocalDate valueDate = "CARD".equals(p.method()) ? day.plusDays(p.account().valueDays()) : day;
            finance.record(new FinanceLedger.Entry(p.account().id(), FinanceLedger.Type.SALE, p.amount(),
                    "Satış " + no, null, valueDate, "SALE", saleId, no, null, me.id(), soldAt));
            if (p.commission().signum() > 0) {
                finance.record(new FinanceLedger.Entry(p.account().id(), FinanceLedger.Type.POS_COMMISSION,
                        p.commission().negate(), "POS komisyonu " + no, null, valueDate, "SALE", saleId, no, null,
                        me.id(), soldAt));
            }
        }
        SaleDetail d = detail(saleId);
        return new SaleDetail(d.sale(), d.lines(), d.payments(), warnings);
    }

    private UUID locationOf(UUID shiftId) {
        return jdbc.sql("SELECT location_id FROM shifts WHERE id = :id").param("id", shiftId).query(UUID.class).single();
    }

    private BigDecimal discountLimit() {
        return jdbc.sql("SELECT coalesce((settings->>'discountLimitPercent')::numeric, 10) FROM tenants")
                .query(BigDecimal.class).single();
    }

    private AccountInfo account(UUID id) {
        return jdbc.sql("SELECT id, type, name, commission_rate, value_days FROM finance_accounts WHERE id = :id AND active")
                .param("id", id).query(AccountInfo.class).optional()
                .orElseThrow(() -> ApiException.badRequest("ACCOUNT", "Ödeme hesabı bulunamadı."));
    }

    private AccountInfo requireType(UUID id, String type, String message) {
        if (id == null) {
            throw ApiException.badRequest("ACCOUNT", message);
        }
        AccountInfo a = account(id);
        if (!type.equals(a.type())) {
            throw ApiException.badRequest("ACCOUNT", message);
        }
        return a;
    }

    private static String label(VariantInfo v) {
        List<String> parts = new ArrayList<>();
        if (v.color() != null && !v.color().isBlank()) {
            parts.add(v.color());
        }
        if (v.size() != null && !v.size().isBlank()) {
            parts.add("STD".equals(v.size()) ? "Standart" : v.size());
        }
        return String.join(" / ", parts);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    // ------------------------------------------------------------------ sorgular

    public record SaleRow(UUID id, String no, OffsetDateTime soldAt, String userName, String shiftNo, int itemCount,
                          BigDecimal subtotal, BigDecimal discountTotal, BigDecimal total, BigDecimal vatTotal,
                          BigDecimal costTotal, BigDecimal commission, String methods, String status,
                          String documentNo, String channel, String note, String approvedByName) {
    }

    public record SaleLineRow(UUID id, UUID variantId, String productName, String variantLabel, String sku, int qty,
                              BigDecimal unitPrice, BigDecimal discount, BigDecimal lineTotal, BigDecimal vatRate) {
    }

    public record PaymentRow(UUID id, String method, BigDecimal amount, BigDecimal tendered, String accountName,
                             BigDecimal commission, int installments) {
    }

    public record SaleDetail(SaleRow sale, List<SaleLineRow> lines, List<PaymentRow> payments, List<String> warnings) {
    }

    private static final String SALE_SELECT = """
            SELECT s.id, s.no, s.sold_at, u.full_name AS user_name, sh.no AS shift_no,
                   (SELECT coalesce(sum(qty), 0) FROM sale_lines l WHERE l.sale_id = s.id)::int AS item_count,
                   s.subtotal, s.discount_total, s.total, s.vat_total, s.cost_total, s.commission,
                   (SELECT string_agg(DISTINCT p.method, ',') FROM payments p WHERE p.sale_id = s.id) AS methods,
                   s.status, s.document_no, s.channel, s.note, ap.full_name AS approved_by_name
            FROM sales s JOIN users u ON u.id = s.user_id LEFT JOIN shifts sh ON sh.id = s.shift_id
            LEFT JOIN users ap ON ap.id = s.approved_by
            """;

    public SaleDetail detail(UUID id) {
        SaleRow sale = jdbc.sql(SALE_SELECT + " WHERE s.id = :id").param("id", id).query(SaleRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("Satış bulunamadı."));
        List<SaleLineRow> lines = jdbc.sql("""
                        SELECT id, variant_id, product_name, variant_label, sku, qty, unit_price, discount, line_total, vat_rate
                        FROM sale_lines WHERE sale_id = :id ORDER BY product_name""")
                .param("id", id).query(SaleLineRow.class).list();
        List<PaymentRow> payments = jdbc.sql("""
                        SELECT p.id, p.method, p.amount, p.tendered, a.name AS account_name, p.commission, p.installments
                        FROM payments p JOIN finance_accounts a ON a.id = p.account_id WHERE p.sale_id = :id""")
                .param("id", id).query(PaymentRow.class).list();
        return new SaleDetail(hideCost(sale), lines, payments, List.of());
    }

    public List<SaleRow> list(LocalDate from, LocalDate to, String q, String method, UUID userId, int limit) {
        String like = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        return jdbc.sql(SALE_SELECT + """
                         WHERE s.sold_at >= :from AND s.sold_at < :to
                           AND (CAST(:q AS text) IS NULL OR lower(s.no) LIKE :q OR lower(coalesce(s.document_no, '')) LIKE :q
                                OR EXISTS (SELECT 1 FROM sale_lines l WHERE l.sale_id = s.id AND lower(l.product_name) LIKE :q))
                           AND (CAST(:m AS text) IS NULL OR EXISTS (SELECT 1 FROM payments p WHERE p.sale_id = s.id AND p.method = :m))
                           AND (CAST(:u AS uuid) IS NULL OR s.user_id = :u)
                         ORDER BY s.sold_at DESC LIMIT :limit""")
                .param("from", start(from)).param("to", start(to.plusDays(1))).param("q", like).param("m", method)
                .param("u", userId).param("limit", Math.min(limit, 2000))
                .query(SaleRow.class).list().stream().map(this::hideCost).toList();
    }

    public record SalesSummary(long count, BigDecimal revenue, BigDecimal avgBasket, BigDecimal discountTotal,
                               long items, Map<String, BigDecimal> byMethod) {
    }

    public SalesSummary summary(LocalDate from, LocalDate to) {
        record Agg(long count, BigDecimal revenue, BigDecimal discountTotal, long items) {
        }
        Agg a = jdbc.sql("""
                        SELECT count(*) AS count, coalesce(sum(total), 0) AS revenue,
                               coalesce(sum(discount_total), 0) AS discount_total,
                               coalesce((SELECT sum(l.qty) FROM sale_lines l JOIN sales x ON x.id = l.sale_id
                                         WHERE x.status = 'COMPLETED' AND x.sold_at >= :from AND x.sold_at < :to), 0) AS items
                        FROM sales WHERE status = 'COMPLETED' AND sold_at >= :from AND sold_at < :to""")
                .param("from", start(from)).param("to", start(to.plusDays(1))).query(Agg.class).single();
        Map<String, BigDecimal> byMethod = new LinkedHashMap<>();
        jdbc.sql("""
                        SELECT p.method, sum(p.amount) AS amount FROM payments p JOIN sales s ON s.id = p.sale_id
                        WHERE s.status = 'COMPLETED' AND s.sold_at >= :from AND s.sold_at < :to GROUP BY p.method""")
                .param("from", start(from)).param("to", start(to.plusDays(1))).query()
                .listOfRows().forEach(row -> byMethod.put((String) row.get("method"), (BigDecimal) row.get("amount")));
        BigDecimal avg = a.count() == 0 ? Money.ZERO : a.revenue().divide(BigDecimal.valueOf(a.count()), 2, RoundingMode.HALF_UP);
        return new SalesSummary(a.count(), Money.of(a.revenue()), avg, Money.of(a.discountTotal()), a.items(), byMethod);
    }

    static OffsetDateTime start(LocalDate d) {
        return d.atStartOfDay(TR).toOffsetDateTime();
    }

    private SaleRow hideCost(SaleRow s) {
        if (CurrentUser.get().can(Permissions.COST_VIEW)) {
            return s;
        }
        return new SaleRow(s.id(), s.no(), s.soldAt(), s.userName(), s.shiftNo(), s.itemCount(), s.subtotal(),
                s.discountTotal(), s.total(), s.vatTotal(), null, null, s.methods(), s.status(), s.documentNo(),
                s.channel(), s.note(), s.approvedByName());
    }
}
