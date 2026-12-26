package com.moveforward.butik.finance;

import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.security.CurrentUser;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class FinanceController {

    private final FinanceService finance;
    private final ShiftService shifts;

    public FinanceController(FinanceService finance, ShiftService shifts) {
        this.finance = finance;
        this.shifts = shifts;
    }

    @GetMapping("/finance/accounts")
    @PreAuthorize("hasAuthority('finance.view') or hasAuthority('sales.create')")
    public List<FinanceService.AccountRow> accounts() {
        List<FinanceService.AccountRow> all = finance.accounts();
        if (!CurrentUser.get().can("finance.view")) {
            // kasiyer yalnızca ödeme alırken hesap adlarını görür, bakiyeleri görmez
            return all.stream().filter(FinanceService.AccountRow::active)
                    .map(a -> new FinanceService.AccountRow(a.id(), a.type(), a.name(), a.bankName(), null, a.commissionRate(), 0,
                            null, null, true, null, null, null, null)).toList();
        }
        return all;
    }

    @GetMapping("/finance/accounts/{id}")
    @PreAuthorize("hasAuthority('finance.view')")
    public FinanceService.AccountRow account(@PathVariable UUID id) {
        return finance.account(id);
    }

    @PostMapping("/finance/accounts")
    @PreAuthorize("hasAuthority('finance.accounts.manage')")
    public Map<String, UUID> createAccount(@RequestBody FinanceService.SaveAccount r) {
        return Map.of("id", finance.createAccount(r));
    }

    @PatchMapping("/finance/accounts/{id}")
    @PreAuthorize("hasAuthority('finance.accounts.manage')")
    public void updateAccount(@PathVariable UUID id, @RequestBody FinanceService.SaveAccount r) {
        finance.updateAccount(id, r);
    }

    @GetMapping("/finance/movements")
    @PreAuthorize("hasAuthority('finance.view')")
    public List<FinanceService.MovementRow> movements(@RequestParam(required = false) UUID accountId,
                                                      @RequestParam(required = false) String type,
                                                      @RequestParam(defaultValue = "200") int limit) {
        return finance.movements(accountId, type, limit);
    }

    @PostMapping("/finance/movements")
    @PreAuthorize("hasAuthority('finance.write')")
    public Map<String, String> manual(@RequestBody FinanceService.ManualMovement r) {
        return Map.of("no", finance.manual(r));
    }

    @PostMapping("/finance/transfers")
    @PreAuthorize("hasAuthority('finance.write')")
    public Map<String, String> transfer(@RequestBody FinanceService.Transfer r) {
        return Map.of("no", finance.transfer(r));
    }

    @GetMapping("/finance/pos-receivables")
    @PreAuthorize("hasAuthority('finance.view')")
    public List<FinanceService.PosReceivable> posReceivables() {
        return finance.posReceivables();
    }

    public record Settle(BigDecimal amount) {
    }

    @PostMapping("/finance/pos/{id}/settle")
    @PreAuthorize("hasAuthority('finance.write')")
    public Map<String, String> settle(@PathVariable UUID id, @RequestBody(required = false) Settle r) {
        return Map.of("no", finance.settlePos(id, r == null ? null : r.amount()));
    }

    // ------------------------------------------------------------------ vardiya

    @GetMapping("/shifts")
    @PreAuthorize("hasAuthority('finance.view') or hasAuthority('shift.approve')")
    public List<ShiftService.ShiftRow> shifts(@RequestParam(required = false) String status) {
        return shifts.list(status);
    }

    @GetMapping("/shifts/current")
    @PreAuthorize("hasAuthority('shift.own')")
    public Map<String, Object> current() {
        return shifts.current(CurrentUser.get().id())
                .<Map<String, Object>>map(s -> Map.of("shift", s))
                .orElse(Map.of());
    }

    @PostMapping("/shifts/open")
    @PreAuthorize("hasAuthority('shift.own')")
    public ShiftService.ShiftRow open(@RequestBody ShiftService.OpenShift r) {
        return shifts.open(r);
    }

    @GetMapping("/shifts/{id}/summary")
    @PreAuthorize("hasAuthority('shift.own') or hasAuthority('shift.approve')")
    public ShiftService.CloseSummary summary(@PathVariable UUID id) {
        ShiftService.CloseSummary s = shifts.summary(id);
        CurrentUser me = CurrentUser.get();
        if (!s.shift().userId().equals(me.id()) && !me.can("shift.approve")) {
            throw ApiException.forbidden("Bu vardiyayı görüntüleme yetkiniz yok.");
        }
        return s;
    }

    @PostMapping("/shifts/{id}/close")
    @PreAuthorize("hasAuthority('shift.own')")
    public ShiftService.ShiftRow close(@PathVariable UUID id, @RequestBody ShiftService.CloseShift r) {
        return shifts.close(id, r);
    }

    public record Approve(String note) {
    }

    @PostMapping("/shifts/{id}/approve")
    @PreAuthorize("hasAuthority('shift.approve')")
    public ShiftService.ShiftRow approve(@PathVariable UUID id, @RequestBody(required = false) Approve r) {
        return shifts.approve(id, r == null ? null : r.note());
    }
}
