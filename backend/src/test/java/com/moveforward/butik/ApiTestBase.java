package com.moveforward.butik;

import com.moveforward.butik.shared.EmbeddedDb;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.UUID;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"butik.demo-data=false"})
public abstract class ApiTestBase {

    static final EmbeddedPostgres PG = EmbeddedDb.startEphemeral();

    @DynamicPropertySource
    static void db(DynamicPropertyRegistry r) {
        String url = "jdbc:postgresql://localhost:" + PG.getPort() + "/" + EmbeddedDb.DB;
        r.add("spring.datasource.url", () -> url);
        r.add("spring.flyway.url", () -> url);
    }

    @LocalServerPort
    int port;

    protected RestClient client(String token) {
        RestClient.Builder b = RestClient.builder().baseUrl("http://localhost:" + port + "/api/v1")
                .defaultStatusHandler(HttpStatusCode::isError, (req, res) -> {
                });
        if (token != null) {
            b.defaultHeader("Authorization", "Bearer " + token);
        }
        return b.build();
    }

    @SuppressWarnings("unchecked")
    protected String register(String business) {
        String email = "owner-" + UUID.randomUUID() + "@test.local";
        Map<String, Object> res = client(null).post().uri("/auth/register").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("businessName", business, "storeName", "Mağaza", "ownerName", "Test Sahip",
                        "email", email, "password", "test-pass-123"))
                .retrieve().body(Map.class);
        return (String) res.get("token");
    }
}
