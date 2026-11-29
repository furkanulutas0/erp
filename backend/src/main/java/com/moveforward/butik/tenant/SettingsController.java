package com.moveforward.butik.tenant;

import com.moveforward.butik.audit.AuditService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class SettingsController {

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final AuditService audit;

    public SettingsController(JdbcClient jdbc, JsonMapper json, AuditService audit) {
        this.jdbc = jdbc;
        this.json = json;
        this.audit = audit;
    }

    record TenantRow(UUID id, String name, String phone, String address, String taxOffice, String taxNo,
                     String settings, boolean onboarded) {
    }

    public record BusinessSettings(UUID id, String name, String phone, String address, String taxOffice, String taxNo,
                                   boolean onboarded, JsonNode settings) {
    }

    @GetMapping("/settings")
    public BusinessSettings get() {
        TenantRow t = jdbc.sql("SELECT id, name, phone, address, tax_office, tax_no, settings::text AS settings, onboarded FROM tenants")
                .query(TenantRow.class).single();
        return new BusinessSettings(t.id(), t.name(), t.phone(), t.address(), t.taxOffice(), t.taxNo(), t.onboarded(),
                json.readTree(t.settings()));
    }

    public record UpdateSettings(String name, String phone, String address, String taxOffice, String taxNo,
                                 Map<String, Object> settings) {
    }

    @PutMapping("/settings")
    @PreAuthorize("hasAuthority('settings.manage')")
    @Transactional
    public BusinessSettings update(@RequestBody UpdateSettings r) {
        BusinessSettings old = get();
        jdbc.sql("""
                        UPDATE tenants SET name = coalesce(:name, name), phone = :phone, address = :address,
                               tax_office = :to, tax_no = :tn,
                               settings = settings || coalesce(:s::jsonb, '{}'::jsonb), version = version + 1""")
                .param("name", r.name()).param("phone", r.phone()).param("address", r.address())
                .param("to", r.taxOffice()).param("tn", r.taxNo())
                .param("s", r.settings() == null ? null : json.writeValueAsString(r.settings()))
                .update();
        // para birimi v1'de sabit TRY
        jdbc.sql("UPDATE tenants SET settings = jsonb_set(settings, '{currency}', '\"TRY\"')").update();
        BusinessSettings now = get();
        audit.log("tenant", "SETTINGS_CHANGED", "Tenant", old.id(), old, now);
        return now;
    }

    @PostMapping("/settings/onboarding-complete")
    @PreAuthorize("hasAuthority('settings.manage')")
    public void completeOnboarding() {
        jdbc.sql("UPDATE tenants SET onboarded = true").update();
    }

    public record LocationRow(UUID id, String name, String type, String address, String phone) {
    }

    @GetMapping("/locations")
    public List<LocationRow> locations() {
        return jdbc.sql("SELECT id, name, type, address, phone FROM locations ORDER BY created_at")
                .query(LocationRow.class).list();
    }

    public record UpdateLocation(UUID id, String name, String address, String phone) {
    }

    @PutMapping("/locations")
    @PreAuthorize("hasAuthority('settings.manage')")
    @Transactional
    public void updateLocation(@RequestBody UpdateLocation r) {
        jdbc.sql("UPDATE locations SET name = coalesce(:n, name), address = :a, phone = :p, version = version + 1 WHERE id = :id")
                .param("n", r.name()).param("a", r.address()).param("p", r.phone()).param("id", r.id()).update();
        audit.log("tenant", "LOCATION_CHANGED", "Location", r.id(), null, r);
    }
}
