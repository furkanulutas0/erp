package com.moveforward.butik.shared.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Doğrulanmış JWT'den çözülen kullanıcı. Kiracı bilgisi yalnızca buradan alınır. */
public record CurrentUser(UUID id, UUID tenantId, UUID locationId, String name, String roleCode,
                          Collection<String> permissions) {

    public static CurrentUser get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Jwt jwt)) {
            throw new IllegalStateException("Oturum yok");
        }
        return fromJwt(jwt);
    }

    public static CurrentUser fromJwt(Jwt jwt) {
        List<String> perms = jwt.getClaimAsStringList("perms");
        String loc = jwt.getClaimAsString("loc");
        return new CurrentUser(UUID.fromString(jwt.getSubject()), UUID.fromString(jwt.getClaimAsString("tid")),
                loc == null ? null : UUID.fromString(loc), jwt.getClaimAsString("name"), jwt.getClaimAsString("role"),
                perms == null ? List.of() : perms);
    }

    public boolean can(String permission) {
        return permissions.contains(permission);
    }
}
