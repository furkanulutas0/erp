package com.moveforward.butik.desktop;

import com.moveforward.butik.shared.EmbeddedDb;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.ConfigurableApplicationContext;

import javax.swing.JOptionPane;
import java.awt.Color;
import java.awt.Desktop;
import java.awt.Font;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.MenuItem;
import java.awt.PopupMenu;
import java.awt.SystemTray;
import java.awt.TrayIcon;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.net.URI;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/**
 * Masaüstü (çevrimdışı) açılış: tek kopya, kuruluma özel anahtarlar, yalnızca bu bilgisayardan erişim,
 * hazır olunca uygulama penceresi ve sistem tepsisi simgesi.
 * Ayarlar: -Dbutik.home=&lt;klasör&gt;, -Dbutik.open=false, -Dbutik.tray=false.
 */
public final class DesktopLauncher {

    private static final int PREFERRED_PORT = 47821;

    /** Süreç boyunca açık kalır; kapanınca işletim sistemi kilidi bırakır. */
    private static FileLock appLock;

    private DesktopLauncher() {
    }

    public static void run(Class<?> application, String[] args) {
        System.setProperty("java.awt.headless", "false");
        try {
            Path home = DesktopHome.resolve();
            Files.createDirectories(home.resolve("logs"));
            Path urlFile = home.resolve("url.txt");
            if (System.getProperty("os.name").startsWith("Windows")
                    && !java.nio.charset.StandardCharsets.US_ASCII.newEncoder().canEncode(home.toString())) {
                throw new IllegalStateException("Veri klasörünün yolunda Türkçe karakter olamaz: " + home);
            }

            var channel = FileChannel.open(home.resolve("app.lock"), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
            appLock = channel.tryLock();
            if (appLock == null) {
                // Zaten çalışıyor: yalnızca penceresini aç.
                if (Files.exists(urlFile)) {
                    open(Files.readString(urlFile).trim());
                }
                System.exit(0);
            }
            Files.deleteIfExists(urlFile);

            DesktopHome.Secrets secrets = DesktopHome.secrets(home);
            int port = DesktopHome.freePort(PREFERRED_PORT);
            String url = "http://127.0.0.1:" + port;

            System.setProperty("logging.file.name", home.resolve("logs/butik.log").toString());
            System.setProperty("server.address", "127.0.0.1");
            System.setProperty("server.port", String.valueOf(port));
            System.setProperty("butik.demo-data", "false");
            System.setProperty("butik.jwt.secret", secrets.jwt());
            System.setProperty("butik.cors-origins", url);
            System.setProperty("spring.datasource.password", secrets.dbApp());
            System.setProperty("spring.flyway.password", secrets.dbOwner());

            EmbeddedDb.startDesktop(home, DesktopHome.freePort(54329), secrets.dbOwner(), secrets.dbApp());

            SpringApplication app = new SpringApplication(application);
            app.setHeadless(false);
            app.addListeners((ApplicationListener<ApplicationReadyEvent>) event -> {
                try {
                    Files.writeString(urlFile, url);
                } catch (IOException e) {
                    throw new IllegalStateException(e);
                }
                tray(url, event.getApplicationContext());
                open(url);
            });
            app.run(args);
        } catch (Throwable e) {
            fail(e);
        }
    }

    /** Windows'ta Edge'in adres çubuksuz "uygulama" penceresi; bulunamazsa varsayılan tarayıcı. */
    private static void open(String url) {
        if (!Boolean.parseBoolean(System.getProperty("butik.open", "true"))) {
            return;
        }
        try {
            for (String base : new String[]{System.getenv("ProgramFiles(x86)"), System.getenv("ProgramFiles")}) {
                if (base == null) {
                    continue;
                }
                Path edge = Path.of(base, "Microsoft", "Edge", "Application", "msedge.exe");
                if (Files.exists(edge)) {
                    new ProcessBuilder(edge.toString(), "--app=" + url).start();
                    return;
                }
            }
            Desktop.getDesktop().browse(URI.create(url));
        } catch (Exception e) {
            if (!GraphicsEnvironment.isHeadless()) {
                JOptionPane.showMessageDialog(null, "Tarayıcınızda şu adresi açın: " + url);
            }
        }
    }

    private static void tray(String url, ConfigurableApplicationContext context) {
        if (!Boolean.parseBoolean(System.getProperty("butik.tray", "true")) || !SystemTray.isSupported()) {
            return;
        }
        PopupMenu menu = new PopupMenu();
        MenuItem show = new MenuItem("Aç");
        show.addActionListener(e -> open(url));
        MenuItem quit = new MenuItem("Kapat");
        quit.addActionListener(e -> new Thread(() -> System.exit(SpringApplication.exit(context))).start());
        menu.add(show);
        menu.add(quit);
        TrayIcon icon = new TrayIcon(icon(), "İşletme Yönetim Sistemi", menu);
        icon.setImageAutoSize(true);
        icon.addActionListener(e -> open(url));
        try {
            SystemTray.getSystemTray().add(icon);
        } catch (java.awt.AWTException ignored) {
            // Tepsi yoksa uygulama yine çalışır.
        }
    }

    private static Image icon() {
        BufferedImage img = new BufferedImage(32, 32, BufferedImage.TYPE_INT_ARGB);
        var g = img.createGraphics();
        g.setColor(new Color(0x2563EB));
        g.fillRoundRect(0, 0, 32, 32, 8, 8);
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 22));
        g.drawString("B", 9, 24);
        g.dispose();
        return img;
    }

    private static void fail(Throwable e) {
        e.printStackTrace();
        // Pencereli Windows uygulamasında konsol yoktur ve veritabanı günlükçüden önce açılır: hatayı dosyaya yaz.
        try (var out = new java.io.PrintWriter(Files.newBufferedWriter(
                DesktopHome.resolve().resolve("logs/startup-error.log")))) {
            e.printStackTrace(out);
        } catch (IOException ignored) {
            // Günlük yazılamıyorsa aşağıdaki pencere tek bilgi kaynağıdır.
        }
        if (!GraphicsEnvironment.isHeadless() && Boolean.parseBoolean(System.getProperty("butik.open", "true"))) {
            JOptionPane.showMessageDialog(null,
                    "Uygulama başlatılamadı.\n" + e.getMessage() + "\n\nGünlükler: " + DesktopHome.resolve().resolve("logs"),
                    "İşletme Yönetim Sistemi", JOptionPane.ERROR_MESSAGE);
        }
        System.exit(1);
    }
}
