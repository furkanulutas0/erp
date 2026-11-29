package com.moveforward.butik.sales;

import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sales")
public class SaleController {

    private final SaleService sales;

    public SaleController(SaleService sales) {
        this.sales = sales;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('sales.create')")
    public SaleService.SaleDetail create(@RequestBody SaleService.SaleRequest r) {
        return sales.create(r);
    }

    @GetMapping
    @PreAuthorize("hasAuthority('sales.view')")
    public List<SaleService.SaleRow> list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(required = false) String method,
                                          @RequestParam(defaultValue = "500") int limit) {
        LocalDate t = to == null ? LocalDate.now(SaleService.TR) : to;
        LocalDate f = from == null ? t.minusDays(30) : from;
        // kasiyer yalnızca kendi satışlarını görür
        CurrentUser me = CurrentUser.get();
        UUID user = me.can(Permissions.DASHBOARD_VIEW) ? null : me.id();
        return sales.list(f, t, q, method, user, limit);
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('sales.view')")
    public SaleService.SalesSummary summary(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate t = to == null ? LocalDate.now(SaleService.TR) : to;
        return sales.summary(from == null ? t : from, t);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('sales.view')")
    public SaleService.SaleDetail detail(@PathVariable UUID id) {
        return sales.detail(id);
    }
}
