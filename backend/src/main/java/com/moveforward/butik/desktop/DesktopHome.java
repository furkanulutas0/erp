package com.moveforward.butik.desktop;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Properties;

/** Masaüstü kurulumunun veri klasörü: veritabanı, kuruluma özel anahtarlar, günlükler. */
public final class DesktopHome {

    private DesktopHome() {
    }

    public record Secrets(String jwt, String dbOwner, String dbApp) {
    }

    /** -Dbutik.home verilmezse Windows'ta C:\ProgramData\Butik, diğerlerinde ~/.butik. */
    public static Path resolve() {
        String explicit = System.getProperty("butik.home");
        if (explicit != null && !explicit.isBlank()) {
            return Path.of(explicit).toAbsolutePath();
        }
        String programData = System.getenv("ProgramData");
        return programData != null ? Path.of(programData, "Butik") : Path.of(System.getProperty("user.home"), ".butik");
    }

    /** İlk açılışta rastgele üretir ve saklar; sonraki açılışlarda aynısını okur. */
    public static Secrets secrets(Path home) throws IOException {
        Path file = home.resolve("secrets.properties");
        Properties p = new Properties();
        if (Files.exists(file)) {
            try (var in = Files.newInputStream(file)) {
                p.load(in);
            }
        } else {
            p.setProperty("jwt", random());
            p.setProperty("db.owner", random());
            p.setProperty("db.app", random());
            // Yarım yazılmış dosya kalmasın: veritabanı bu şifrelerle kurulur.
            Path tmp = home.resolve("secrets.properties.tmp");
            try (var out = Files.newOutputStream(tmp)) {
                p.store(out, "Silmeyin: veritabanina erisim bu dosyaya baglidir.");
            }
            Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE);
        }
        Secrets s = new Secrets(p.getProperty("jwt"), p.getProperty("db.owner"), p.getProperty("db.app"));
        if (s.jwt() == null || s.dbOwner() == null || s.dbApp() == null) {
            throw new IllegalStateException(file + " bozuk. Yedekten geri yükleyin.");
        }
        return s;
    }

    private static String random() {
        byte[] b = new byte[32];
        new SecureRandom().nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    /** Tercih edilen port boşsa onu, değilse rastgele boş bir port döner. */
    public static int freePort(int preferred) throws IOException {
        InetAddress loopback = InetAddress.getByName("127.0.0.1");
        try (var s = new ServerSocket(preferred, 1, loopback)) {
            return s.getLocalPort();
        } catch (IOException busy) {
            try (var s = new ServerSocket(0, 1, loopback)) {
                return s.getLocalPort();
            }
        }
    }
}
