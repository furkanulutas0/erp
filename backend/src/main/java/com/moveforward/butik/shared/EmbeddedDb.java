package com.moveforward.butik.shared;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.concurrent.TimeUnit;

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
                    .setCleanDataDirectory(false), "postgres", APP_ROLE);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * Masaüstü kurulumu: veriler elektrik kesintisine dayanıklı yazılır, bağlantılar şifre ister ve şifreler
     * kuruluma özeldir. Aynı klasörü kullanan ikinci kopyayı çağıran taraf engellemelidir.
     */
    public static synchronized EmbeddedPostgres startDesktop(Path home, int port, String ownerPassword,
                                                             String appPassword) {
        try {
            Path data = home.resolve("data");
            Files.createDirectories(home);
            grantCurrentUser(home);
            Files.createDirectories(data);
            Files.createDirectories(home.resolve("runtime"));
            stopOrphan(data);
            EmbeddedPostgres pg = start(EmbeddedPostgres.builder()
                    .setPort(port)
                    .setDataDirectory(data)
                    .setCleanDataDirectory(false)
                    .setOverrideWorkingDirectory(home.resolve("runtime").toFile())
                    // Kütüphanenin test için varsayılanları (fsync kapalı, synchronous_commit=off) veri kaybettirir.
                    .setServerConfig("fsync", "on")
                    .setServerConfig("full_page_writes", "on")
                    .setServerConfig("synchronous_commit", "on")
                    .setServerConfig("max_connections", "40")
                    // İşletim sisteminin yerel ayarından bağımsız, her bilgisayarda aynı davranış.
                    .setLocaleConfig("locale-provider", "builtin")
                    .setLocaleConfig("builtin-locale", "C.UTF-8")
                    .setLocaleConfig("locale", "C")
                    .setConnectConfig("password", ownerPassword),
                    ownerPassword, appPassword);
            requirePasswords(pg, data, ownerPassword);
            return pg;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (SQLException e) {
            throw new IllegalStateException("Yerel veritabanı güvenliği ayarlanamadı", e);
        }
    }

    /**
     * Windows'ta PostgreSQL yönetici yetkisini bırakarak çalışır. Klasör yalnızca "Administrators" grubu üzerinden
     * yazılabiliyorsa initdb "Permission denied" verir; kullanıcıya doğrudan (alt klasörlere miras kalan) izin verilir.
     */
    private static void grantCurrentUser(Path home) throws IOException {
        if (!System.getProperty("os.name").startsWith("Windows")) {
            return;
        }
        String domain = System.getenv("USERDOMAIN");
        String user = (domain == null ? "" : domain + "\\") + System.getenv("USERNAME");
        Process p = new ProcessBuilder("icacls", home.toString(), "/grant", user + ":(OI)(CI)F", "/T", "/C", "/Q")
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        try {
            // Başarısız olursa (ör. başka kullanıcının klasörü) initdb/pg_ctl kendi hatasını verir.
            p.waitFor(60, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Uygulama zorla kapatıldıysa arkada kalan PostgreSQL veri klasörünü tutmaya devam eder. */
    private static void stopOrphan(Path data) throws IOException {
        Path pidFile = data.resolve("postmaster.pid");
        if (!Files.exists(pidFile)) {
            return;
        }
        long pid = Long.parseLong(Files.readAllLines(pidFile).getFirst().trim());
        ProcessHandle.of(pid)
                .filter(p -> p.info().command().map(c -> c.contains("postgres")).orElse(false))
                .ifPresent(p -> {
                    p.destroy();
                    try {
                        p.onExit().get(15, TimeUnit.SECONDS);
                    } catch (Exception e) {
                        p.destroyForcibly();
                    }
                });
    }

    private static void requirePasswords(EmbeddedPostgres pg, Path data, String ownerPassword)
            throws IOException, SQLException {
        Path hba = data.resolve("pg_hba.conf");
        String wanted = """
                local all all scram-sha-256
                host all all 127.0.0.1/32 scram-sha-256
                host all all ::1/128 scram-sha-256
                """;
        if (Files.readString(hba).equals(wanted)) {
            return;
        }
        Files.writeString(hba, wanted);
        try (Connection c = pg.getPostgresDatabase(java.util.Map.of("password", ownerPassword)).getConnection();
             Statement st = c.createStatement()) {
            st.execute("SELECT pg_reload_conf()");
        }
    }

    /** Testler için: rastgele port, geçici dizin. */
    public static synchronized EmbeddedPostgres startEphemeral() {
        return start(EmbeddedPostgres.builder(), "postgres", APP_ROLE);
    }

    private static EmbeddedPostgres start(EmbeddedPostgres.Builder builder, String ownerPassword,
                                          String appPassword) {
        if (instance != null) {
            return instance;
        }
        try {
            EmbeddedPostgres pg = builder.start();
            try (Connection c = pg.getPostgresDatabase().getConnection(); Statement st = c.createStatement()) {
                st.execute("""
                        DO $$ BEGIN
                          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '%1$s') THEN
                            CREATE ROLE %1$s LOGIN NOSUPERUSER NOBYPASSRLS;
                          END IF;
                        END $$""".formatted(APP_ROLE));
                // Şifreler kodun ürettiği onaltılık dizeler ya da geliştirme sabitleridir.
                st.execute("ALTER ROLE " + APP_ROLE + " PASSWORD '" + appPassword + "'");
                st.execute("ALTER ROLE postgres PASSWORD '" + ownerPassword + "'");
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
