package com.moveforward.butik.finance;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

/** Para defteri. Hareketler silinmez/değiştirilmez (DB yetkisi de yok); düzeltme ters kayıtla yapılır. */
@Service
public class FinanceLedger {

    public enum Type {
        OPENING_BALANCE, SALE, SALE_REFUND, POS_COMMISSION, POS_SETTLEMENT, TRANSFER_IN, TRANSFER_OUT, INCOME,
        EXPENSE, CASH_DIFFERENCE, SHIFT_OPENING
    }

    public record Entry(UUID accountId, Type type, BigDecimal amount, String description, String counterparty,
                        LocalDate valueDate, String sourceType, UUID sourceId, String sourceNo, UUID transferGroup,
                        UUID userId, OffsetDateTime occurredAt) {
    }

    private final JdbcClient jdbc;

    public FinanceLedger(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void record(Entry e) {
        if (e.amount() == null || e.amount().signum() == 0) {
            return;
        }
        jdbc.sql("""
                        INSERT INTO finance_movements (tenant_id, account_id, type, amount, description, counterparty,
                                                       value_date, source_type, source_id, source_no, transfer_group,
                                                       occurred_at, created_by)
                        VALUES (app_current_tenant(), :acc, :type, :amount, :desc, :cp, :vd, :st, :sid, :sno, :tg,
                                coalesce(:at, now()), :by)""")
                .param("acc", e.accountId()).param("type", e.type().name()).param("amount", e.amount())
                .param("desc", e.description()).param("cp", e.counterparty()).param("vd", e.valueDate())
                .param("st", e.sourceType()).param("sid", e.sourceId()).param("sno", e.sourceNo())
                .param("tg", e.transferGroup()).param("at", e.occurredAt()).param("by", e.userId())
                .update();
    }

    public BigDecimal balance(UUID accountId) {
        return jdbc.sql("SELECT coalesce(sum(amount), 0) FROM finance_movements WHERE account_id = :a")
                .param("a", accountId).query(BigDecimal.class).single();
    }
}
