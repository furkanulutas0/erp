package com.moveforward.butik.identity;

import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.TenantContext;
import com.moveforward.butik.shared.security.JwtService;
import com.moveforward.butik.tenant.TenantSetup;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final JdbcClient jdbc;
    private final PasswordEncoder passwords;
    private final JwtService jwt;
    private final TenantSetup setup;
    private final TransactionTemplate tx;

    public AuthService(JdbcClient jdbc, PasswordEncoder passwords, JwtService jwt, TenantSetup setup,
                       TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.jwt = jwt;
        this.setup = setup;
        this.tx = tx;
    }

    public record RegisterRequest(String businessName, String storeName, String ownerName, String email,
                                  String password, String phone) {
    }

    public record Session(String token, Me user) {
    }

    public record Me(UUID id, String fullName, String email, String roleCode, String roleName, UUID tenantId,
                     String tenantName, UUID locationId, String locationName, boolean onboarded, List<String> permissions) {
    }

    record UserRow(UUID id, String fullName, String email, String roleCode, String roleName, String permissions,
                   UUID tenantId, String tenantName, UUID locationId, String locationName, boolean onboarded) {
    }

    public Session register(RegisterRequest r) {
        if (blank(r.businessName()) || blank(r.ownerName()) || blank(r.email()) || r.password() == null
                || r.password().length() < 8) {
            throw ApiException.badRequest("VALIDATION",
                    "İşletme adı, ad soyad, e-posta ve en az 8 karakterli şifre zorunludur.");
        }
        Boolean exists = jdbc.sql("SELECT auth_email_exists(:e)").param("e", r.email().trim()).query(Boolean.class).single();
        if (Boolean.TRUE.equals(exists)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Bu e-posta adresiyle kayıtlı bir hesap var.");
        }
        UUID tenantId = UUID.randomUUID();
        UUID userId = TenantContext.callAs(tenantId, () -> tx.execute(s -> {
            TenantSetup.Created c = setup.createDefaults(tenantId, r.businessName().trim(),
                    blank(r.storeName()) ? "Ana Mağaza" : r.storeName().trim(), r.phone());
            return createUser(tenantId, r.email().trim(), r.ownerName().trim(), r.password(), null,
                    c.roles().get("OWNER"), c.locationId(), null);
        }));
        return issueSession(tenantId, userId);
    }

    public UUID createUser(UUID tenantId, String email, String fullName, String password, String pin, UUID roleId,
                           UUID locationId, UUID createdBy) {
        return jdbc.sql("""
                        INSERT INTO users (tenant_id, email, full_name, password_hash, pin_hash, role_id, location_id, created_by)
                        VALUES (:t, lower(:email), :name, :pw, :pin, :role, :loc, :by) RETURNING id""")
                .param("t", tenantId).param("email", email).param("name", fullName)
                .param("pw", passwords.encode(password))
                .param("pin", pin == null || pin.isBlank() ? null : passwords.encode(pin))
                .param("role", roleId).param("loc", locationId).param("by", createdBy)
                .query(UUID.class).single();
    }

    record AuthRow(UUID id, UUID tenantId, String passwordHash, boolean active) {
    }

    public Session login(String email, String password) {
        ApiException invalid = new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                "E-posta veya şifre hatalı.");
        if (blank(email) || password == null) {
            throw invalid;
        }
        AuthRow row = jdbc.sql("SELECT * FROM auth_find_user(:e)").param("e", email.trim())
                .query(AuthRow.class).optional().orElseThrow(() -> invalid);
        if (!row.active() || !passwords.matches(password, row.passwordHash())) {
            throw invalid;
        }
        TenantContext.runAs(row.tenantId(), () ->
                jdbc.sql("UPDATE users SET last_login_at = now() WHERE id = :id").param("id", row.id()).update());
        return issueSession(row.tenantId(), row.id());
    }

    public Session issueSession(UUID tenantId, UUID userId) {
        Me me = TenantContext.callAs(tenantId, () -> me(userId));
        String token = jwt.issue(me.id(), tenantId, me.locationId(), me.fullName(), me.roleCode(), me.permissions());
        return new Session(token, me);
    }

    public Me me(UUID userId) {
        UserRow u = jdbc.sql("""
                        SELECT u.id, u.full_name, u.email, r.code AS role_code, r.name AS role_name, r.permissions,
                               t.id AS tenant_id, t.name AS tenant_name, l.id AS location_id, l.name AS location_name,
                               t.onboarded
                        FROM users u JOIN roles r ON r.id = u.role_id JOIN tenants t ON t.id = u.tenant_id
                        LEFT JOIN locations l ON l.id = coalesce(u.location_id,
                             (SELECT id FROM locations ORDER BY created_at LIMIT 1))
                        WHERE u.id = :id""")
                .param("id", userId).query(UserRow.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "NO_USER", "Oturum geçersiz."));
        List<String> perms = u.permissions() == null || u.permissions().isBlank() ? List.of()
                : Arrays.asList(u.permissions().split(","));
        return new Me(u.id(), u.fullName(), u.email(), u.roleCode(), u.roleName(), u.tenantId(), u.tenantName(),
                u.locationId(), u.locationName(), u.onboarded(), perms);
    }

    record ApproverRow(UUID id, String pinHash, String permissions, boolean active) {
    }

    /**
     * Müdür onayı (tablette PIN ile): onaylayan aynı kiracıda, aktif ve ilgili yetkiye sahip olmalı.
     */
    public UUID verifyApprover(String email, String pin, String permission) {
        if (blank(email) || blank(pin)) {
            throw ApiException.forbidden("Bu işlem yetkili onayı gerektirir.");
        }
        ApproverRow a = jdbc.sql("""
                        SELECT u.id, u.pin_hash, r.permissions, u.active FROM users u JOIN roles r ON r.id = u.role_id
                        WHERE lower(u.email) = lower(:e)""")
                .param("e", email.trim()).query(ApproverRow.class).optional()
                .orElseThrow(() -> ApiException.forbidden("Onaylayan kullanıcı bulunamadı."));
        if (!a.active() || a.pinHash() == null || !passwords.matches(pin, a.pinHash())) {
            throw ApiException.forbidden("Onay PIN'i hatalı.");
        }
        if (!Arrays.asList(a.permissions().split(",")).contains(permission)) {
            throw ApiException.forbidden("Onaylayan kullanıcının bu işlem için yetkisi yok.");
        }
        return a.id();
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
