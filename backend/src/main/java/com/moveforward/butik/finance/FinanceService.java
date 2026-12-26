package com.moveforward.butik.finance;

import com.moveforward.butik.audit.AuditService;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.Money;
import com.moveforward.butik.shared.Sequences;
import com.moveforward.butik.shared.security.CurrentUser;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class FinanceService {

    private static final Set<String> TYPES = Set.of("CASH", "BANK", "POS", "CREDIT_CARD");

    private final JdbcClient jdbc;
    private final FinanceLedger ledger;
    private final Sequences sequences;
    private final AuditService audit;

    public FinanceService(JdbcClient jdbc, FinanceLedger ledger, Sequences sequences, AuditService audit) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        this.sequences = sequences;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ hesaplar

    public record AccountRow(UUID id, String type, String name, String bankName, String iban, BigDecimal commissionRate,
                             int valueDays, UUID linkedAccountId, String linkedAccountName, boolean active,
                             BigDecimal balance, OffsetDateTime lastMovementAt, BigDecimal todayIn, BigDecimal todayOut) {
    }

    public List<AccountRow> accounts() {
        return jdbc.sql("""
                        SELECT a.id, a.type, a.name, a.bank_name, a.iban, a.commission_rate, a.value_days,
                               a.linked_account_id, la.name AS linked_account_name, a.active,
                               coalesce(sum(m.amount), 0) AS balance, max(m.occurred_at) AS last_movement_at,
                               coalesce(sum(m.amount) FILTER (WHERE m.amount > 0 AND m.occurred_at >= date_trunc('day', now())), 0) AS today_in,
                               coalesce(-sum(m.amount) FILTER (WHERE m.amount < 0 AND m.occurred_at >= date_trunc('day', now())), 0) AS today_out
                        FROM finance_accounts a LEFT JOIN finance_movements m ON m.account_id = a.id
                        LEFT JOIN finance_accounts la ON la.id = a.linked_account_id
                        GROUP BY a.id, la.name
                        ORDER BY CASE a.type WHEN 'CASH' THEN 1 WHEN 'BANK' THEN 2 WHEN 'POS' THEN 3 ELSE 4 END, a.created_at""")
                .query(AccountRow.class).list();
    }

    public AccountRow account(UUID id) {
        return accounts().stream().filter(a -> a.id().equals(id)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Hesap bulunamadı."));
    }

    public record SaveAccount(String type, String name, String bankName, String iban, BigDecimal commissionRate,
                              Integer valueDays, UUID linkedAccountId, Boolean active, BigDecimal openingBalance) {
    }

    @Transactional
    public UUID createAccount(SaveAccount r) {
        if (r.type() == null || !TYPES.contains(r.type()) || r.name() == null || r.name().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Hesap türü ve adı zorunludur.");
        }
        if ("POS".equals(r.type()) && r.linkedAccountId() == null) {
            throw ApiException.badRequest("VALIDATION", "POS cihazı için bağlı banka hesabı seçilmelidir.");
        }
        CurrentUser me = CurrentUser.get();
        UUID id = jdbc.sql("""
                        INSERT INTO finance_accounts (tenant_id, type, name, bank_name, iban, commission_rate, value_days,
                                                      linked_account_id, created_by)
                        VALUES (app_current_tenant(), :type, :name, :bank, :iban, :com, :vd, :link, :by) RETURNING id""")
                .param("type", r.type()).param("name", r.name().trim()).param("bank", r.bankName())
                .param("iban", r.iban()).param("com", r.commissionRate() == null ? BigDecimal.ZERO : r.commissionRate())
                .param("vd", r.valueDays() == null ? 0 : r.valueDays()).param("link", r.linkedAccountId())
                .param("by", me.id()).query(UUID.class).single();
        if (r.openingBalance() != null && r.openingBalance().signum() != 0) {
            ledger.record(new FinanceLedger.Entry(id, FinanceLedger.Type.OPENING_BALANCE, Money.of(r.openingBalance()),
                    "Açılış bakiyesi", null, null, "ACCOUNT", id, null, null, me.id(), null));
        }
        audit.log("finance", "ACCOUNT_CREATED", "FinanceAccount", id, null, r);
        return id;
    }

    @Transactional
    public void updateAccount(UUID id, SaveAccount r) {
        AccountRow old = account(id);
        if (r.name() != null && r.name().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Hesap adı zorunludur.");
        }
        if (r.linkedAccountId() != null && !"BANK".equals(account(r.linkedAccountId()).type())) {
            throw ApiException.badRequest("VALIDATION", "Bağlı hesap bir banka hesabı olmalıdır.");
        }
        jdbc.sql("""
                        UPDATE finance_accounts SET name = coalesce(:name, name), bank_name = :bank, iban = :iban,
                               commission_rate = coalesce(:com, commission_rate), value_days = coalesce(:vd, value_days),
                               linked_account_id = coalesce(:link, linked_account_id), active = coalesce(:active, active),
                               version = version + 1
                        WHERE id = :id""")
                .param("name", r.name() == null ? null : r.name().trim()).param("bank", r.bankName()).param("iban", r.iban())
                .param("com", r.commissionRate()).param("vd", r.valueDays()).param("link", r.linkedAccountId())
                .param("active", r.active()).param("id", id).update();
        audit.log("finance", "ACCOUNT_UPDATED", "FinanceAccount", id, old, r);
    }

    // ------------------------------------------------------------------ hareketler

    public record MovementRow(UUID id, OffsetDateTime occurredAt, UUID accountId, String accountName, String accountType,
                              String type, BigDecimal amount, String description, String counterparty,
                              LocalDate valueDate, String sourceType, String sourceNo, String userName,
                              BigDecimal runningBalance) {
    }

    public List<MovementRow> movements(UUID accountId, String type, int limit) {
        return jdbc.sql("""
                        SELECT * FROM (
                          SELECT m.id, m.occurred_at, m.account_id, a.name AS account_name, a.type AS account_type, m.type,
                                 m.amount, m.description, m.counterparty, m.value_date, m.source_type, m.source_no,
                                 u.full_name AS user_name,
                                 sum(m.amount) OVER (PARTITION BY m.account_id ORDER BY m.occurred_at, m.created_at, m.id) AS running_balance
                          FROM finance_movements m JOIN finance_accounts a ON a.id = m.account_id
                          LEFT JOIN users u ON u.id = m.created_by
                          WHERE (CAST(:acc AS uuid) IS NULL OR m.account_id = :acc)) x
                        WHERE (CAST(:type AS text) IS NULL OR x.type = :type)
                        ORDER BY x.occurred_at DESC LIMIT :limit""")
                .param("acc", accountId).param("type", type).param("limit", Math.min(limit, 1000))
                .query(MovementRow.class).list();
    }

    public record ManualMovement(UUID accountId, String direction, BigDecimal amount, String description,
                                 String counterparty, LocalDate date) {
    }

    /** Tahsilat (para girişi) veya ödeme/gider (para çıkışı). */
    @Transactional
    public String manual(ManualMovement r) {
        if (r.accountId() == null || r.amount() == null || r.amount().signum() <= 0) {
            throw ApiException.badRequest("VALIDATION", "Hesap ve sıfırdan büyük tutar zorunludur.");
        }
        if (r.description() == null || r.description().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Açıklama zorunludur.");
        }
        boolean in = "IN".equals(r.direction());
        CurrentUser me = CurrentUser.get();
        account(r.accountId());
        String no = sequences.nextNo(in ? "THS" : "ODM", 5);
        ledger.record(new FinanceLedger.Entry(r.accountId(), in ? FinanceLedger.Type.INCOME : FinanceLedger.Type.EXPENSE,
                in ? Money.of(r.amount()) : Money.of(r.amount()).negate(), r.description(), r.counterparty(), r.date(),
                "MANUAL", null, no, null, me.id(), r.date() == null ? null : r.date().atTime(12, 0).atOffset(OffsetDateTime.now().getOffset())));
        return no;
    }

    public record Transfer(UUID fromAccountId, UUID toAccountId, BigDecimal amount, String description) {
    }

    /** Virman: iki bacaklı, aynı transfer_group ile. */
    @Transactional
    public String transfer(Transfer r) {
        if (r.fromAccountId() == null || r.toAccountId() == null || r.fromAccountId().equals(r.toAccountId())) {
            throw ApiException.badRequest("VALIDATION", "Farklı iki hesap seçin.");
        }
        if (r.amount() == null || r.amount().signum() <= 0) {
            throw ApiException.badRequest("VALIDATION", "Tutar sıfırdan büyük olmalıdır.");
        }
        AccountRow from = account(r.fromAccountId());
        AccountRow to = account(r.toAccountId());
        CurrentUser me = CurrentUser.get();
        String no = sequences.nextNo("VRM", 5);
        UUID group = UUID.randomUUID();
        BigDecimal amount = Money.of(r.amount());
        String desc = r.description() == null || r.description().isBlank()
                ? from.name() + " → " + to.name() : r.description();
        ledger.record(new FinanceLedger.Entry(from.id(), FinanceLedger.Type.TRANSFER_OUT, amount.negate(), desc, to.name(),
                null, "TRANSFER", group, no, group, me.id(), null));
        ledger.record(new FinanceLedger.Entry(to.id(), FinanceLedger.Type.TRANSFER_IN, amount, desc, from.name(),
                null, "TRANSFER", group, no, group, me.id(), null));
        audit.log("finance", "TRANSFER", "FinanceAccount", from.id(), null,
                Map.of("no", no, "from", from.name(), "to", to.name(), "amount", amount));
        return no;
    }

    // ------------------------------------------------------------------ POS alacakları

    public record PosReceivable(UUID accountId, String name, String bankName, BigDecimal commissionRate, int valueDays,
                                String linkedAccountName, BigDecimal grossSales, BigDecimal commission,
                                BigDecimal expectedNet, BigDecimal settled, BigDecimal pending,
                                LocalDate nextValueDate, BigDecimal dueToday) {
    }

    public List<PosReceivable> posReceivables() {
        return jdbc.sql("""
                        SELECT a.id AS account_id, a.name, a.bank_name, a.commission_rate, a.value_days,
                               la.name AS linked_account_name,
                               coalesce(sum(m.amount) FILTER (WHERE m.type = 'SALE'), 0) AS gross_sales,
                               coalesce(-sum(m.amount) FILTER (WHERE m.type = 'POS_COMMISSION'), 0) AS commission,
                               coalesce(sum(m.amount) FILTER (WHERE m.type IN ('SALE','POS_COMMISSION','SALE_REFUND')), 0) AS expected_net,
                               coalesce(-sum(m.amount) FILTER (WHERE m.type = 'POS_SETTLEMENT'), 0) AS settled,
                               coalesce(sum(m.amount), 0) AS pending,
                               min(m.value_date) FILTER (WHERE m.type = 'SALE' AND m.value_date > current_date) AS next_value_date,
                               greatest(coalesce(sum(m.amount) FILTER (WHERE m.value_date IS NULL OR m.value_date <= current_date), 0), 0) AS due_today
                        FROM finance_accounts a LEFT JOIN finance_movements m ON m.account_id = a.id
                        LEFT JOIN finance_accounts la ON la.id = a.linked_account_id
                        WHERE a.type = 'POS'
                        GROUP BY a.id, la.name ORDER BY a.created_at""")
                .query(PosReceivable.class).list();
    }

    /** Valörü gelen POS alacağını bağlı banka hesabına aktarır (gerçekleşen banka geçişi). */
    @Transactional
    public String settlePos(UUID posId, BigDecimal amount) {
        AccountRow pos = account(posId);
        if (!"POS".equals(pos.type()) || pos.linkedAccountId() == null) {
            throw ApiException.badRequest("NOT_POS", "Bağlı banka hesabı olan bir POS seçin.");
        }
        PosReceivable rec = posReceivables().stream().filter(p -> p.accountId().equals(posId)).findFirst().orElseThrow();
        BigDecimal value = amount == null ? rec.dueToday() : Money.of(amount);
        if (value.signum() <= 0) {
            throw ApiException.badRequest("NOTHING_DUE", "Valörü gelmiş POS alacağı bulunmuyor.");
        }
        if (value.compareTo(rec.pending()) > 0) {
            throw ApiException.badRequest("EXCEEDS", "Aktarılacak tutar bekleyen alacaktan büyük olamaz.");
        }
        CurrentUser me = CurrentUser.get();
        String no = sequences.nextNo("PGS", 5);
        UUID group = UUID.randomUUID();
        ledger.record(new FinanceLedger.Entry(posId, FinanceLedger.Type.POS_SETTLEMENT, value.negate(),
                "POS valör geçişi", pos.linkedAccountName(), LocalDate.now(), "POS_SETTLEMENT", group, no, group, me.id(), null));
        ledger.record(new FinanceLedger.Entry(pos.linkedAccountId(), FinanceLedger.Type.POS_SETTLEMENT, value,
                "POS valör geçişi · " + pos.name(), pos.name(), LocalDate.now(), "POS_SETTLEMENT", group, no, group, me.id(), null));
        return no;
    }
}
