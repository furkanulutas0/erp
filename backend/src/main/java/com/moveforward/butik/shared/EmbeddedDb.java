package com.moveforward.butik.shared;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Gömülü PostgreSQL. Yerelde Docker olmadan gerçek PostgreSQL (RLS) ile çalışmak ve testler için.
 * Süper kullanıcı (postgres) yalnızca migration'ı çalıştırır; uygulama RLS'e tabi butik_app rolüyle bağlanır.
 */
public final class EmbeddedDb {

    public static final String APP_ROLE = "butik_app";
    public static final String DB = "butik";

    private static EmbeddedPostgres instance;

    private EmbeddedDb() {
    }

    public static synchronized EmbeddedPostgres startPersistent(int port, String dataDir) {
        try {
            Path dir = Path.of(dataDir).toAbsolutePath();
            Files.createDirectories(dir);
            // Kilit dosyası veri dizininin dışında: initdb boş olmayan dizinde çalışmaz.
            try (var ch = java.nio.channels.FileChannel.open(dir.resolveSibling(dir.getFileName() + ".lock"),
                    java.nio.file.StandardOpenOption.CREATE, java.nio.file.StandardOpenOption.WRITE);
                 var lock = ch.tryLock()) {
                if (lock == null) {
                    throw new IllegalStateException("Yerel veritabanı (" + dir + ") başka bir backend süreci tarafından kullanılıyor. "
                            + "Çalışan backend'i durdurun (ör. `lsof -t -i :8080 | xargs kill`) ve tekrar deneyin.");
                }
            }
            return start(EmbeddedPostgres.builder()
                    .setPort(port)
                    .setDataDirectory(dir)
                    .setCleanDataDirectory(false));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Testler için: rastgele port, geçici dizin. */
    public static synchronized EmbeddedPostgres startEphemeral() {
        return start(EmbeddedPostgres.builder());
    }

    private static EmbeddedPostgres start(EmbeddedPostgres.Builder builder) {
        if (instance != null) {
            return instance;
        }
        try {
            EmbeddedPostgres pg = builder.start();
            try (Connection c = pg.getPostgresDatabase().getConnection(); Statement st = c.createStatement()) {
                st.execute("""
                        DO $$ BEGIN
                          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '%1$s') THEN
                            CREATE ROLE %1$s LOGIN PASSWORD '%1$s' NOSUPERUSER NOBYPASSRLS;
                          END IF;
                        END $$""".formatted(APP_ROLE));
                st.execute("ALTER ROLE postgres PASSWORD 'postgres'");
                var rs = st.executeQuery("SELECT 1 FROM pg_database WHERE datname = '" + DB + "'");
                if (!rs.next()) {
                    st.execute("CREATE DATABASE " + DB);
                }
            }
            String url = "jdbc:postgresql://localhost:" + pg.getPort() + "/" + DB;
            System.setProperty("spring.datasource.url", url);
            System.setProperty("spring.flyway.url", url);
            instance = pg;
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                try {
                    pg.close();
                } catch (IOException ignored) {
                }
            }));
            return pg;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (SQLException e) {
            throw new IllegalStateException("Gömülü PostgreSQL hazırlanamadı", e);
        }
    }
}
