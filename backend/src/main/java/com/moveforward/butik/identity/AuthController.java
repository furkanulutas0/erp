package com.moveforward.butik.identity;

import com.moveforward.butik.shared.security.CurrentUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    public record LoginRequest(String email, String password) {
    }

    @PostMapping("/login")
    public AuthService.Session login(@RequestBody LoginRequest r) {
        return auth.login(r.email(), r.password());
    }

    @PostMapping("/register")
    public AuthService.Session register(@RequestBody AuthService.RegisterRequest r) {
        return auth.register(r);
    }

    @GetMapping("/me")
    public AuthService.Me me() {
        return auth.me(CurrentUser.get().id());
    }

    /** Yetkiler değiştiğinde (ör. rol güncellemesi) yeni token almak için. */
    @PostMapping("/refresh")
    public AuthService.Session refresh() {
        CurrentUser u = CurrentUser.get();
        return auth.issueSession(u.tenantId(), u.id());
    }
}
