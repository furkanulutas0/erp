package com.moveforward.butik.audit;

import com.moveforward.butik.shared.security.CurrentUser;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.util.UUID;

/** Denetim izi: fiyat, stok, kasa ve yetki değişiklikleri eski/yeni değerle saklanır. */
@Service
public class AuditService {

    private final JdbcClient jdbc;
    private final JsonMapper json;

    public AuditService(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public void log(String module, String action, String entity, Object entityId, Object oldValue, Object newValue) {
        UUID userId = null;
        String userName = "Sistem";
        try {
            CurrentUser u = CurrentUser.get();
            userId = u.id();
            userName = u.name();
        } catch (IllegalStateException ignored) {
            // sistem işlemi (kayıt, demo verisi)
        }
        jdbc.sql("""
                        INSERT INTO audit_log (tenant_id, user_id, user_name, action, module, entity, entity_id, old_value, new_value)
                        VALUES (app_current_tenant(), :uid, :uname, :action, :module, :entity, :eid, :old::jsonb, :new::jsonb)""")
                .param("uid", userId)
                .param("uname", userName)
                .param("action", action)
                .param("module", module)
                .param("entity", entity)
                .param("eid", entityId == null ? null : entityId.toString())
                .param("old", oldValue == null ? null : json.writeValueAsString(oldValue))
                .param("new", newValue == null ? null : json.writeValueAsString(newValue))
                .update();
    }
}
