package com.moveforward.butik.finance;

import com.moveforward.butik.audit.AuditService;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.Money;
import com.moveforward.butik.shared.Sequences;
import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Kasa vardiyası: açılış nakdi, beklenen vs sayılan nakit, POS slip toplamları, fark onayı. */
@Service
public class ShiftService {

    private final JdbcClient jdbc;
    private final FinanceLedger ledger;
    private final Sequences sequences;
    private final AuditService audit;
    private final JsonMapper json;

    public ShiftService(JdbcClient jdbc, FinanceLedger ledger, Sequences sequences, AuditService audit, JsonMapper json) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        this.sequences = sequences;
        this.audit = audit;
        this.json = json;
    }

    public record ShiftRow(UUID id, String no, UUID userId, String userName, UUID cashAccountId, String cashAccountName,
                           OffsetDateTime openedAt, BigDecimal openingAmount, OffsetDateTime closedAt,
                           BigDecimal expectedCash, BigDecimal countedCash, BigDecimal difference, String cardSlips,
                           String note, String status, String approvedByName, long saleCount, BigDecimal salesTotal) {
    }

    private static final String SELECT = """
            SELECT s.id, s.no, s.user_id, u.full_name AS user_name, s.cash_account_id, a.name AS cash_account_name,
                   s.opened_at, s.opening_amount, s.closed_at, s.expected_cash, s.counted_cash, s.difference,
                   s.card_slips::text AS card_slips, s.note, s.status, ap.full_name AS approved_by_name,
                   (SELECT count(*) FROM sales x WHERE x.shift_id = s.id AND x.status = 'COMPLETED') AS sale_count,
                   (SELECT coalesce(sum(total), 0) FROM sales x WHERE x.shift_id = s.id AND x.status = 'COMPLETED') AS sales_total
            FROM shifts s JOIN users u ON u.id = s.user_id JOIN finance_accounts a ON a.id = s.cash_account_id
            LEFT JOIN users ap ON ap.id = s.approved_by
            """;

    public List<ShiftRow> list(String status) {
        return jdbc.sql(SELECT + " WHERE (CAST(:st AS text) IS NULL OR s.status = :st) ORDER BY s.opened_at DESC LIMIT 200")
                .param("st", status).query(ShiftRow.class).list();
    }

    public Optional<ShiftRow> current(UUID userId) {
        return jdbc.sql(SELECT + " WHERE s.user_id = :u AND s.status = 'OPEN'").param("u", userId)
                .query(ShiftRow.class).optional();
    }

    public ShiftRow get(UUID id) {
        return jdbc.sql(SELECT + " WHERE s.id = :id").param("id", id).query(ShiftRow.class).optional()
                .orElseThrow(() -> ApiException.notFound("Vardiya bulunamadı."));
    }

    public record OpenShift(UUID cashAccountId, BigDecimal openingAmount) {
    }

    @Transactional
    public ShiftRow open(OpenShift r) {
        CurrentUser me = CurrentUser.get();
        if (current(me.id()).isPresent()) {
            throw ApiException.conflict("SHIFT_OPEN", "Zaten açık bir vardiyanız var.");
        }
        UUID cash = r.cashAccountId() != null ? r.cashAccountId()
                : jdbc.sql("SELECT id FROM finance_accounts WHERE type = 'CASH' AND active ORDER BY created_at LIMIT 1")
                .query(UUID.class).optional().orElseThrow(() -> ApiException.badRequest("NO_CASH", "Tanımlı kasa hesabı yok."));
        String type = jdbc.sql("SELECT type FROM finance_accounts WHERE id = :id").param("id", cash).query(String.class)
                .optional().orElseThrow(() -> ApiException.notFound("Kasa bulunamadı."));
        if (!"CASH".equals(type)) {
            throw ApiException.badRequest("NOT_CASH", "Vardiya yalnızca kasa hesabında açılabilir.");
        }
        UUID id = jdbc.sql("""
                        INSERT INTO shifts (tenant_id, no, location_id, cash_account_id, user_id, opening_amount)
                        VALUES (app_current_tenant(), :no, :loc, :cash, :u, :amt) RETURNING id""")
                .param("no", sequences.nextNo("V", 4)).param("loc", me.locationId()).param("cash", cash)
                .param("u", me.id()).param("amt", Money.of(r.openingAmount())).query(UUID.class).single();
        audit.log("finance", "SHIFT_OPENED", "Shift", id, null, Map.of("openingAmount", Money.of(r.openingAmount())));
        return get(id);
    }

    public record CloseSummary(ShiftRow shift, BigDecimal cashSales, BigDecimal cashOther, BigDecimal expectedCash,
                               List<Map<String, Object>> cardTotals, BigDecimal transferTotal) {
    }

    /** Kapanış ekranı için beklenen değerler. */
    public CloseSummary summary(UUID shiftId) {
        ShiftRow s = get(shiftId);
        BigDecimal cashSales = jdbc.sql("""
                        SELECT coalesce(sum(p.amount), 0) FROM payments p JOIN sales x ON x.id = p.sale_id
                        WHERE x.shift_id = :id AND x.status = 'COMPLETED' AND p.method = 'CASH'""")
                .param("id", shiftId).query(BigDecimal.class).single();
        // vardiya süresince kasa hesabına satış dışı nakit hareketleri (tahsilat, ödeme, virman)
        BigDecimal cashOther = jdbc.sql("""
                        SELECT coalesce(sum(m.amount), 0) FROM finance_movements m
                        WHERE m.account_id = :acc AND m.occurred_at >= :from AND m.type NOT IN ('SALE', 'SALE_REFUND', 'CASH_DIFFERENCE')""")
                .param("acc", s.cashAccountId()).param("from", s.openedAt()).query(BigDecimal.class).single();
        List<Map<String, Object>> cards = jdbc.sql("""
                        SELECT a.id AS account_id, a.name, coalesce(sum(p.amount), 0) AS total, count(*) AS count
                        FROM payments p JOIN sales x ON x.id = p.sale_id JOIN finance_accounts a ON a.id = p.account_id
                        WHERE x.shift_id = :id AND x.status = 'COMPLETED' AND p.method = 'CARD'
                        GROUP BY a.id, a.name ORDER BY a.name""")
                .param("id", shiftId).query().listOfRows();
        BigDecimal transfers = jdbc.sql("""
                        SELECT coalesce(sum(p.amount), 0) FROM payments p JOIN sales x ON x.id = p.sale_id
                        WHERE x.shift_id = :id AND x.status = 'COMPLETED' AND p.method = 'TRANSFER'""")
                .param("id", shiftId).query(BigDecimal.class).single();
        BigDecimal expected = Money.of(s.openingAmount().add(cashSales).add(cashOther));
        return new CloseSummary(s, Money.of(cashSales), Money.of(cashOther), expected, cards, Money.of(transfers));
    }

    public record CloseShift(BigDecimal countedCash, Map<String, BigDecimal> cardSlips, String note) {
    }

    @Transactional
    public ShiftRow close(UUID shiftId, CloseShift r) {
        CurrentUser me = CurrentUser.get();
        ShiftRow s = get(shiftId);
        if (!"OPEN".equals(s.status())) {
            throw ApiException.badRequest("SHIFT_CLOSED", "Vardiya zaten kapatılmış.");
        }
        if (!s.userId().equals(me.id()) && !me.can(Permissions.SHIFT_APPROVE)) {
            throw ApiException.forbidden("Yalnızca kendi vardiyanızı kapatabilirsiniz.");
        }
        if (r.countedCash() == null || r.countedCash().signum() < 0) {
            throw ApiException.badRequest("VALIDATION", "Sayılan nakit tutarını girin.");
        }
        CloseSummary sum = summary(shiftId);
        BigDecimal counted = Money.of(r.countedCash());
        BigDecimal diff = counted.subtract(sum.expectedCash());
        boolean needsApproval = diff.signum() != 0 && !me.can(Permissions.SHIFT_APPROVE);
        if (diff.signum() != 0 && (r.note() == null || r.note().isBlank())) {
            throw ApiException.badRequest("NOTE_REQUIRED", "Kasa farkı var; lütfen fark açıklaması girin.");
        }
        jdbc.sql("""
                        UPDATE shifts SET closed_at = now(), expected_cash = :exp, counted_cash = :cnt, difference = :diff,
                               card_slips = :slips::jsonb, note = :note, status = :status,
                               approved_by = :ap, approved_at = CASE WHEN :ap IS NULL THEN NULL ELSE now() END,
                               version = version + 1
                        WHERE id = :id""")
                .param("exp", sum.expectedCash()).param("cnt", counted).param("diff", diff)
                .param("slips", json.writeValueAsString(r.cardSlips() == null ? Map.of() : r.cardSlips()))
                .param("note", r.note()).param("status", needsApproval ? "PENDING_APPROVAL" : "CLOSED")
                .param("ap", needsApproval ? null : me.id()).param("id", shiftId).update();
        if (!needsApproval) {
            recordDifference(s, diff, me.id());
        }
        audit.log("finance", "SHIFT_CLOSED", "Shift", shiftId, Map.of("expectedCash", sum.expectedCash()),
                Map.of("countedCash", counted, "difference", diff, "status", needsApproval ? "PENDING_APPROVAL" : "CLOSED"));
        return get(shiftId);
    }

    @Transactional
    public ShiftRow approve(UUID shiftId, String note) {
        CurrentUser me = CurrentUser.get();
        ShiftRow s = get(shiftId);
        if (!"PENDING_APPROVAL".equals(s.status())) {
            throw ApiException.badRequest("NOT_PENDING", "Vardiya onay beklemiyor.");
        }
        jdbc.sql("""
                        UPDATE shifts SET status = 'CLOSED', approved_by = :ap, approved_at = now(),
                               note = coalesce(note, '') || CASE WHEN :n IS NULL THEN '' ELSE ' · Onay: ' || :n END,
                               version = version + 1 WHERE id = :id""")
                .param("ap", me.id()).param("n", note).param("id", shiftId).update();
        recordDifference(s, s.difference(), me.id());
        audit.log("finance", "SHIFT_DIFFERENCE_APPROVED", "Shift", shiftId, null,
                Map.of("difference", s.difference(), "note", String.valueOf(note)));
        return get(shiftId);
    }

    /** Fark kasa defterine ters/düzeltme kaydı olarak yazılır; böylece defter fiziksel sayımla eşleşir. */
    private void recordDifference(ShiftRow s, BigDecimal diff, UUID userId) {
        if (diff != null && diff.signum() != 0) {
            ledger.record(new FinanceLedger.Entry(s.cashAccountId(), FinanceLedger.Type.CASH_DIFFERENCE, diff,
                    "Vardiya kasa farkı (" + s.no() + ")", null, null, "SHIFT", s.id(), s.no(), null, userId, null));
        }
    }
}
