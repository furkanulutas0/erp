package com.moveforward.butik.inventory;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Stok defteri. Stok yalnızca buradan, hareketlerle değişir; bakiye (stock_balances) aynı işlemde güncellenen önbellektir.
 */
@Service
public class StockLedger {

    public enum Type {
        OPENING, PURCHASE_IN, SALE_OUT, SALE_RETURN, PURCHASE_RETURN, TRANSFER, COUNT_DIFF, WASTE, ADJUSTMENT,
        ONLINE_RESERVE
    }

    public record Entry(UUID variantId, UUID locationId, Type type, int qty, BigDecimal unitCost, String sourceType,
                        UUID sourceId, String sourceNo, String note, UUID userId, OffsetDateTime occurredAt) {
    }

    private final JdbcClient jdbc;

    public StockLedger(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void record(Entry e) {
        if (e.qty() == 0) {
            return;
        }
        if (e.type() == Type.OPENING || e.type() == Type.PURCHASE_IN) {
            updateAverageCost(e.variantId(), e.qty(), e.unitCost());
        }
        jdbc.sql("""
                        INSERT INTO stock_movements (tenant_id, variant_id, location_id, type, qty, unit_cost, source_type,
                                                     source_id, source_no, note, occurred_at, created_by)
                        VALUES (app_current_tenant(), :v, :l, :type, :qty, :cost, :st, :sid, :sno, :note,
                                coalesce(:at, now()), :by)""")
                .param("v", e.variantId()).param("l", e.locationId()).param("type", e.type().name())
                .param("qty", e.qty()).param("cost", e.unitCost() == null ? BigDecimal.ZERO : e.unitCost())
                .param("st", e.sourceType()).param("sid", e.sourceId()).param("sno", e.sourceNo())
                .param("note", e.note()).param("at", e.occurredAt()).param("by", e.userId())
                .update();
        jdbc.sql("""
                        INSERT INTO stock_balances (tenant_id, variant_id, location_id, on_hand)
                        VALUES (app_current_tenant(), :v, :l, :qty)
                        ON CONFLICT (variant_id, location_id) DO UPDATE SET on_hand = stock_balances.on_hand + :qty""")
                .param("v", e.variantId()).param("l", e.locationId()).param("qty", e.qty())
                .update();
    }

    /** Ağırlıklı ortalama maliyet: (eldeki × ort. + gelen × birim) / (eldeki + gelen). Negatif eldeki sıfır sayılır. */
    void updateAverageCost(UUID variantId, int qtyIn, BigDecimal unitCost) {
        if (qtyIn <= 0 || unitCost == null) {
            return;
        }
        Integer onHand = jdbc.sql("SELECT coalesce(sum(on_hand), 0) FROM stock_balances WHERE variant_id = :v")
                .param("v", variantId).query(Integer.class).single();
        BigDecimal avg = jdbc.sql("SELECT avg_cost FROM variants WHERE id = :v").param("v", variantId)
                .query(BigDecimal.class).single();
        BigDecimal newAvg = averageCost(Math.max(onHand, 0), avg, qtyIn, unitCost);
        jdbc.sql("UPDATE variants SET avg_cost = :a WHERE id = :v").param("a", newAvg).param("v", variantId).update();
    }

    public static BigDecimal averageCost(int onHand, BigDecimal currentAvg, int qtyIn, BigDecimal unitCost) {
        BigDecimal existing = currentAvg.multiply(BigDecimal.valueOf(onHand));
        BigDecimal incoming = unitCost.multiply(BigDecimal.valueOf(qtyIn));
        return existing.add(incoming).divide(BigDecimal.valueOf((long) onHand + qtyIn), 4, RoundingMode.HALF_UP);
    }

    public int onHand(UUID variantId, UUID locationId) {
        return jdbc.sql("SELECT coalesce(on_hand, 0) FROM stock_balances WHERE variant_id = :v AND location_id = :l")
                .param("v", variantId).param("l", locationId).query(Integer.class).optional().orElse(0);
    }
}
