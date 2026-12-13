package com.moveforward.butik;

import com.moveforward.butik.desktop.DesktopLauncher;
import com.moveforward.butik.shared.EmbeddedDb;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class ButikApplication {

    public static void main(String[] args) {
        // Masaüstü kurulumu (jpackage) bu bayrakla açılır.
        if (Boolean.getBoolean("butik.desktop")) {
            DesktopLauncher.run(ButikApplication.class, args);
            return;
        }
        // Harici veritabanı verilmediyse gerçek bir PostgreSQL'i (RLS dahil) gömülü olarak başlat.
        boolean external = System.getenv("SPRING_DATASOURCE_URL") != null;
        boolean disabled = "false".equalsIgnoreCase(System.getenv("BUTIK_EMBEDDED_DB"));
        if (!external && !disabled) {
            EmbeddedDb.startPersistent(54329, ".data/pg");
        }
        SpringApplication.run(ButikApplication.class, args);
    }
}
