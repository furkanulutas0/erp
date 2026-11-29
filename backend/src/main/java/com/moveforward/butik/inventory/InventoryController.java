package com.moveforward.butik.inventory;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryController {

    private final InventoryService inventory;

    public InventoryController(InventoryService inventory) {
        this.inventory = inventory;
    }

    @GetMapping("/balances")
    @PreAuthorize("hasAuthority('inventory.view')")
    public List<InventoryService.BalanceRow> balances(@RequestParam(required = false) String q,
                                                      @RequestParam(required = false) UUID categoryId,
                                                      @RequestParam(required = false) String size,
                                                      @RequestParam(required = false) String color,
                                                      @RequestParam(required = false) String status) {
        return inventory.balances(q, categoryId, size, color, status);
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('inventory.view')")
    public InventoryService.StockSummary summary() {
        return inventory.summary();
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAuthority('inventory.view')")
    public List<InventoryService.MovementRow> movements(@RequestParam(required = false) String type,
                                                        @RequestParam(required = false) UUID variantId,
                                                        @RequestParam(required = false) String q,
                                                        @RequestParam(defaultValue = "300") int limit) {
        return inventory.movements(type, variantId, q, limit);
    }

    @PostMapping("/entries")
    @PreAuthorize("hasAuthority('inventory.entry')")
    public InventoryService.EntryResult entry(@RequestBody InventoryService.StockEntry r) {
        return inventory.entry(r);
    }

    @PostMapping("/adjustments")
    @PreAuthorize("hasAuthority('inventory.approve')")
    public Map<String, Object> adjust(@RequestBody InventoryService.Adjustment r) {
        return inventory.adjust(r);
    }

    @GetMapping("/counts")
    @PreAuthorize("hasAuthority('inventory.count')")
    public List<InventoryService.CountRow> counts() {
        return inventory.counts();
    }

    @PostMapping("/counts")
    @PreAuthorize("hasAuthority('inventory.count')")
    public Map<String, UUID> start(@RequestBody InventoryService.NewCount r) {
        return Map.of("id", inventory.startCount(r));
    }

    @GetMapping("/counts/{id}")
    @PreAuthorize("hasAuthority('inventory.count')")
    public InventoryService.CountDetail count(@PathVariable UUID id) {
        return inventory.count(id);
    }

    @PutMapping("/counts/{id}/lines")
    @PreAuthorize("hasAuthority('inventory.count')")
    public void save(@PathVariable UUID id, @RequestBody List<InventoryService.CountEntry> entries) {
        inventory.saveCountLines(id, entries);
    }

    @PostMapping("/counts/{id}/submit")
    @PreAuthorize("hasAuthority('inventory.count')")
    public void submit(@PathVariable UUID id) {
        inventory.submitCount(id);
    }

    @PostMapping("/counts/{id}/approve")
    @PreAuthorize("hasAuthority('inventory.approve')")
    public Map<String, Object> approve(@PathVariable UUID id) {
        return inventory.approveCount(id);
    }

    @PostMapping("/counts/{id}/cancel")
    @PreAuthorize("hasAuthority('inventory.count')")
    public void cancel(@PathVariable UUID id) {
        inventory.cancelCount(id);
    }
}
