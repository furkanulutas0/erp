package com.moveforward.butik.catalog;

import com.moveforward.butik.shared.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Kategori, marka, sezon, renk ve beden setleri. */
@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {

    private static final Set<String> KINDS = Set.of("CATEGORY", "BRAND", "SEASON", "COLOR");

    private final JdbcClient jdbc;

    public CatalogController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record Term(UUID id, String kind, String name, long productCount) {
    }

    @GetMapping("/terms")
    public List<Term> terms(@RequestParam(required = false) String kind) {
        return jdbc.sql("""
                        SELECT t.id, t.kind, t.name,
                               (SELECT count(*) FROM products p
                                 WHERE p.category_id = t.id OR p.brand_id = t.id OR p.season_id = t.id) AS product_count
                        FROM catalog_terms t
                        WHERE (CAST(:kind AS text) IS NULL OR t.kind = :kind)
                        ORDER BY t.kind, t.name""")
                .param("kind", kind).query(Term.class).list();
    }

    public record NewTerm(String kind, String name) {
    }

    @PostMapping("/terms")
    @PreAuthorize("hasAuthority('catalog.write')")
    public Term create(@RequestBody NewTerm r) {
        if (r.kind() == null || !KINDS.contains(r.kind()) || r.name() == null || r.name().isBlank()) {
            throw ApiException.badRequest("VALIDATION", "Tür ve ad zorunludur.");
        }
        UUID id = jdbc.sql("""
                        INSERT INTO catalog_terms (tenant_id, kind, name) VALUES (app_current_tenant(), :k, :n)
                        RETURNING id""")
                .param("k", r.kind()).param("n", r.name().trim()).query(UUID.class).single();
        return new Term(id, r.kind(), r.name().trim(), 0);
    }

    public record SizeSet(UUID id, String name, List<String> sizes) {
    }

    record SizeSetRow(UUID id, String name, String sizes) {
    }

    @GetMapping("/size-sets")
    public List<SizeSet> sizeSets() {
        return jdbc.sql("SELECT id, name, sizes FROM size_sets ORDER BY created_at").query(SizeSetRow.class).list()
                .stream().map(s -> new SizeSet(s.id(), s.name(), Arrays.asList(s.sizes().split(",")))).toList();
    }

    public record NewSizeSet(String name, List<String> sizes) {
    }

    @PostMapping("/size-sets")
    @PreAuthorize("hasAuthority('catalog.write')")
    public SizeSet createSizeSet(@RequestBody NewSizeSet r) {
        if (r.name() == null || r.name().isBlank() || r.sizes() == null || r.sizes().isEmpty()) {
            throw ApiException.badRequest("VALIDATION", "Set adı ve en az bir beden zorunludur.");
        }
        List<String> sizes = r.sizes().stream().map(String::trim).filter(s -> !s.isEmpty() && !s.contains(",")).toList();
        UUID id = jdbc.sql("INSERT INTO size_sets (tenant_id, name, sizes) VALUES (app_current_tenant(), :n, :s) RETURNING id")
                .param("n", r.name().trim()).param("s", String.join(",", sizes)).query(UUID.class).single();
        return new SizeSet(id, r.name().trim(), sizes);
    }
}
