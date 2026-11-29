package com.moveforward.butik.identity;

import com.moveforward.butik.audit.AuditService;
import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.security.CurrentUser;
import com.moveforward.butik.shared.security.Permissions;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class UserController {

    private final JdbcClient jdbc;
    private final AuthService auth;
    private final PasswordEncoder passwords;
    private final AuditService audit;

    public UserController(JdbcClient jdbc, AuthService auth, PasswordEncoder passwords, AuditService audit) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.passwords = passwords;
        this.audit = audit;
    }

    public record UserRow(UUID id, String fullName, String email, UUID roleId, String roleName, String roleCode,
                          String locationName, boolean active, boolean hasPin, OffsetDateTime lastLoginAt) {
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('users.manage')")
    public List<UserRow> users() {
        return jdbc.sql("""
                        SELECT u.id, u.full_name, u.email, r.id AS role_id, r.name AS role_name, r.code AS role_code,
                               l.name AS location_name, u.active, (u.pin_hash IS NOT NULL) AS has_pin, u.last_login_at
                        FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN locations l ON l.id = u.location_id
                        ORDER BY u.created_at""")
                .query(UserRow.class).list();
    }

    public record CreateUser(String fullName, String email, String password, String pin, UUID roleId) {
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('users.manage')")
    @Transactional
    public Map<String, UUID> create(@RequestBody CreateUser r) {
        if (r.fullName() == null || r.fullName().isBlank() || r.email() == null || r.email().isBlank()
                || r.password() == null || r.password().length() < 8 || r.roleId() == null) {
            throw ApiException.badRequest("VALIDATION", "Ad, e-posta, rol ve en az 8 karakterli şifre zorunludur.");
        }
        validatePin(r.pin());
        if (Boolean.TRUE.equals(jdbc.sql("SELECT auth_email_exists(:e)").param("e", r.email()).query(Boolean.class).single())) {
            throw ApiException.conflict("EMAIL_TAKEN", "Bu e-posta adresiyle kayıtlı bir kullanıcı var.");
        }
        CurrentUser me = CurrentUser.get();
        UUID id = auth.createUser(me.tenantId(), r.email(), r.fullName(), r.password(), r.pin(), r.roleId(),
                me.locationId(), me.id());
        audit.log("identity", "USER_CREATED", "User", id, null, Map.of("email", r.email(), "roleId", r.roleId()));
        return Map.of("id", id);
    }

    public record UpdateUser(String fullName, UUID roleId, Boolean active, String pin, String password) {
    }

    @PatchMapping("/users/{id}")
    @PreAuthorize("hasAuthority('users.manage')")
    @Transactional
    public void update(@PathVariable UUID id, @RequestBody UpdateUser r) {
        UserRow old = users().stream().filter(u -> u.id().equals(id)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Kullanıcı bulunamadı."));
        if (id.equals(CurrentUser.get().id()) && Boolean.FALSE.equals(r.active())) {
            throw ApiException.badRequest("SELF_DISABLE", "Kendi hesabınızı pasifleştiremezsiniz.");
        }
        validatePin(r.pin());
        if (r.password() != null && !r.password().isBlank() && r.password().length() < 8) {
            throw ApiException.badRequest("VALIDATION", "Şifre en az 8 karakter olmalıdır.");
        }
        jdbc.sql("""
                        UPDATE users SET full_name = coalesce(:name, full_name), role_id = coalesce(:role, role_id),
                               active = coalesce(:active, active),
                               pin_hash = coalesce(:pin, pin_hash), password_hash = coalesce(:pw, password_hash),
                               version = version + 1
                        WHERE id = :id""")
                .param("name", r.fullName()).param("role", r.roleId()).param("active", r.active())
                .param("pin", r.pin() == null || r.pin().isBlank() ? null : passwords.encode(r.pin()))
                .param("pw", r.password() == null || r.password().isBlank() ? null : passwords.encode(r.password()))
                .param("id", id).update();
        audit.log("identity", "USER_UPDATED", "User", id,
                Map.of("roleId", old.roleId(), "active", old.active()),
                Map.of("roleId", r.roleId() == null ? old.roleId() : r.roleId(),
                        "active", r.active() == null ? old.active() : r.active(),
                        "pinChanged", r.pin() != null && !r.pin().isBlank()));
    }

    private static void validatePin(String pin) {
        if (pin != null && !pin.isBlank() && !pin.matches("\\d{4,6}")) {
            throw ApiException.badRequest("VALIDATION", "PIN 4–6 haneli rakamlardan oluşmalıdır.");
        }
    }

    public record RoleRow(UUID id, String code, String name, boolean system, List<String> permissions, long userCount) {
    }

    record RoleDb(UUID id, String code, String name, boolean system, String permissions, long userCount) {
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('users.manage')")
    public List<RoleRow> roles() {
        return jdbc.sql("""
                        SELECT r.id, r.code, r.name, r.system, r.permissions,
                               (SELECT count(*) FROM users u WHERE u.role_id = r.id) AS user_count
                        FROM roles r ORDER BY r.created_at""")
                .query(RoleDb.class).list().stream()
                .map(r -> new RoleRow(r.id(), r.code(), r.name(), r.system(),
                        r.permissions().isBlank() ? List.of() : Arrays.asList(r.permissions().split(",")), r.userCount()))
                .toList();
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('users.manage')")
    public Map<String, Map<String, String>> permissions() {
        return Permissions.CATALOG;
    }

    public record SaveRole(String name, List<String> permissions) {
    }

    @PostMapping("/roles")
    @PreAuthorize("hasAuthority('users.manage')")
    @Transactional
    public Map<String, UUID> createRole(@RequestBody SaveRole r) {
        if (r.name() == null || r.name().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Rol adı zorunludur.");
        }
        String perms = String.join(",", sanitize(r.permissions()));
        UUID id = jdbc.sql("""
                        INSERT INTO roles (tenant_id, code, name, permissions) VALUES (app_current_tenant(), :code, :name, :p)
                        RETURNING id""")
                .param("code", "CUSTOM_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .param("name", r.name().trim()).param("p", perms).query(UUID.class).single();
        audit.log("identity", "ROLE_CREATED", "Role", id, null, Map.of("name", r.name(), "permissions", perms));
        return Map.of("id", id);
    }

    @PutMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('users.manage')")
    @Transactional
    public void updateRole(@PathVariable UUID id, @RequestBody SaveRole r) {
        RoleRow old = roles().stream().filter(x -> x.id().equals(id)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Rol bulunamadı."));
        if ("OWNER".equals(old.code())) {
            throw ApiException.badRequest("OWNER_LOCKED", "İşletme sahibi rolünün yetkileri değiştirilemez.");
        }
        String perms = String.join(",", sanitize(r.permissions()));
        jdbc.sql("UPDATE roles SET name = coalesce(:name, name), permissions = :p, version = version + 1 WHERE id = :id")
                .param("name", r.name()).param("p", perms).param("id", id).update();
        audit.log("identity", "ROLE_PERMISSIONS_CHANGED", "Role", id,
                Map.of("permissions", String.join(",", old.permissions())), Map.of("permissions", perms));
    }

    private static Set<String> sanitize(List<String> perms) {
        Set<String> valid = Permissions.all();
        Set<String> out = new LinkedHashSet<>();
        if (perms != null) {
            perms.stream().filter(valid::contains).forEach(out::add);
        }
        return out;
    }
}
