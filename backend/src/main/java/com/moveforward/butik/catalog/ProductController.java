package com.moveforward.butik.catalog;

import com.moveforward.butik.shared.ApiException;
import com.moveforward.butik.shared.security.CurrentUser;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ProductController {

    private final ProductService products;
    private final JdbcClient jdbc;

    public ProductController(ProductService products, JdbcClient jdbc) {
        this.products = products;
        this.jdbc = jdbc;
    }

    @GetMapping("/products")
    @PreAuthorize("hasAuthority('catalog.view')")
    public List<ProductService.ProductRow> list(@RequestParam(required = false) String q,
                                                @RequestParam(required = false) UUID categoryId,
                                                @RequestParam(required = false) UUID brandId,
                                                @RequestParam(required = false) UUID seasonId,
                                                @RequestParam(required = false) String stock,
                                                @RequestParam(required = false) String status) {
        return products.list(q, categoryId, brandId, seasonId, stock, status);
    }

    @PostMapping("/products")
    @PreAuthorize("hasAuthority('catalog.write')")
    public Map<String, UUID> create(@RequestBody ProductService.NewProduct r) {
        return Map.of("id", products.create(r));
    }

    @GetMapping("/products/{id}")
    @PreAuthorize("hasAuthority('catalog.view')")
    public ProductService.ProductDetail detail(@PathVariable UUID id) {
        return products.detail(id);
    }

    @PatchMapping("/products/{id}")
    @PreAuthorize("hasAuthority('catalog.write')")
    public void update(@PathVariable UUID id, @RequestBody ProductService.UpdateProduct r) {
        products.update(id, r);
    }

    @PostMapping("/products/{id}/variants")
    @PreAuthorize("hasAuthority('catalog.write')")
    public Map<String, UUID> addVariant(@PathVariable UUID id, @RequestBody ProductService.NewVariant r) {
        String model = jdbc.sql("SELECT model_code FROM products WHERE id = :id").param("id", id)
                .query(String.class).optional().orElseThrow(() -> ApiException.notFound("Ürün bulunamadı."));
        return Map.of("id", products.addVariant(id, model, r, CurrentUser.get()));
    }

    @PatchMapping("/variants/{id}")
    @PreAuthorize("hasAuthority('catalog.write') or hasAuthority('catalog.price')")
    public void updateVariant(@PathVariable UUID id, @RequestBody ProductService.UpdateVariant r) {
        products.updateVariant(id, r);
    }

    @GetMapping("/pos/catalog")
    @PreAuthorize("hasAuthority('sales.create')")
    public List<ProductService.PosProduct> posCatalog(@RequestParam(required = false) String q,
                                                      @RequestParam(required = false) UUID categoryId) {
        return products.posCatalog(q, categoryId);
    }
}
