package com.moveforward.butik.audit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    private final JdbcClient jdbc;

    public AuditController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record AuditRow(UUID id, OffsetDateTime createdAt, String userName, String module, String action,
                           String entity, String entityId, String oldValue, String newValue) {
    }

    @GetMapping
    @PreAuthorize("hasAuthority('audit.view')")
    public List<AuditRow> list(@RequestParam(required = false) String module,
                               @RequestParam(required = false) String entityId,
                               @RequestParam(defaultValue = "200") int limit) {
        return jdbc.sql("""
                        SELECT id, created_at, user_name, module, action, entity, entity_id,
                               old_value::text AS old_value, new_value::text AS new_value
                        FROM audit_log
                        WHERE (CAST(:module AS text) IS NULL OR module = :module)
                          AND (CAST(:eid AS text) IS NULL OR entity_id = :eid)
                        ORDER BY created_at DESC LIMIT :limit""")
                .param("module", module)
                .param("eid", entityId)
                .param("limit", Math.min(limit, 1000))
                .query(AuditRow.class)
                .list();
    }
}
