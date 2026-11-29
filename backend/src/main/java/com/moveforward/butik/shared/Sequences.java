package com.moveforward.butik.shared;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Kiracı bazlı belge numaraları: S-000123, SYM-0004, V-0012 ... */
@Component
public class Sequences {

    private final JdbcClient jdbc;

    public Sequences(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public long next(String key) {
        return jdbc.sql("""
                        INSERT INTO doc_sequences (tenant_id, key, next_value) VALUES (app_current_tenant(), :key, 1)
                        ON CONFLICT (tenant_id, key) DO UPDATE SET next_value = doc_sequences.next_value + 1
                        RETURNING next_value""")
                .param("key", key)
                .query(Long.class)
                .single();
    }

    public String nextNo(String prefix, int width) {
        return prefix + "-" + String.format("%0" + width + "d", next(prefix));
    }
}
