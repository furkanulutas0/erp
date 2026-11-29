package com.moveforward.butik;

import com.moveforward.butik.inventory.StockLedger;
import com.moveforward.butik.shared.Money;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class DomainRulesTest {

    @Test
    void weightedAverageCost() {
        // 10 adet × 100 + 10 adet × 200 → 150
        assertThat(StockLedger.averageCost(10, new BigDecimal("100"), 10, new BigDecimal("200")))
                .isEqualByComparingTo("150");
        // eldeki sıfırsa gelen maliyet
        assertThat(StockLedger.averageCost(0, new BigDecimal("999"), 5, new BigDecimal("80")))
                .isEqualByComparingTo("80");
    }

    @Test
    void vatIncludedInGrossPrice() {
        // ₺1.100 KDV %10 dahil → KDV ₺100
        assertThat(Money.vatIncluded(new BigDecimal("1100"), BigDecimal.TEN)).isEqualByComparingTo("100.00");
        assertThat(Money.vatIncluded(new BigDecimal("120"), new BigDecimal("20"))).isEqualByComparingTo("20.00");
    }

    @Test
    void posCommission() {
        assertThat(Money.percentOf(new BigDecimal("10000"), new BigDecimal("1.85"))).isEqualByComparingTo("185.00");
    }
}
