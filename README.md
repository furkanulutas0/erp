# İşletme Yönetim Sistemi

Tek mağazalı işletmeler için çok kiracılı (multi-tenant) SaaS: stok, satış (tablet POS), kasa, banka ve POS tek ekranda.
Kaynak dokümanlar: [docs/spec.md](docs/spec.md), [docs/development_plan.md](docs/development_plan.md), [docs/design.md](docs/design.md);
arayüz Google Stitch projesindeki ekranlardan uyarlanmıştır ([docs/stitch/](docs/stitch/)).

## Bu sürümde neler var (Plan: S1–S5 → kilometre taşı M2 "İlk satış")

| Sprint | Kapsam | Durum |
| --- | --- | --- |
| S1 | Monorepo, Spring Boot 4 modüler monolith, PostgreSQL + Flyway, kiracı + **RLS**, JWT giriş, React iskeleti ve tasarım bileşenleri | ✅ |
| S2 | Kullanıcı/rol/yetki matrisi, mağaza ayarları, kategori/marka/sezon/renk, beden setleri, **beden × renk varyant matrisi**, fiyat | ✅ |
| S3 | **Stok defteri** (hareket tipleri, bakiye önbelleği), stok girişi, düzeltme, **sayım + onay**, denetim izi | ✅ |
| S4 | Tablet **kasa ekranı**: arama, varyant seçimi, satır/sepet indirimi, **müdür PIN onayı**, nakit/kart/havale, **parçalı ödeme**, para üstü, bilgi fişi, bekletilen sepet, idempotent satış (istemci UUID) | ✅ |
| S5 | **Finans defteri**: kasa/banka/POS hesapları, virman, tahsilat/ödeme, **vardiya açılış/kapanış** (fark onayı), POS komisyon + valör, beklenen POS alacakları ve bankaya geçiş | ✅ |
| S6–S11 | Müşteri/cari/iade, satın alma, çek-senet/gider, sadakat, çevrimdışı satış (PWA), online kanallar/raporlar | Menüde "Yakında" (sprint etiketiyle) |

Ek olarak: dashboard (KPI, satış grafiği, finans/stok özeti, aksiyon merkezi), satış geçmişi/detayı, ilk kurulum (onboarding), denetim kayıtları ekranı, CSV (Excel uyumlu) dışa aktarım.

## Çalıştırma

Gereksinimler: JDK 21+ (Homebrew `openjdk` yeterli), Maven, Node 20+. **Docker veya PostgreSQL kurmanız gerekmez** — backend ilk açılışta
gömülü bir PostgreSQL 18 başlatır (`backend/.data/pg`), RLS dahil gerçek veritabanıyla çalışır.

```bash
cd backend && mvn spring-boot:run          # http://localhost:8080  (JAVA_HOME bir JDK'yı göstermeli)
```

```bash
cd frontend && npm install && npm run dev  # http://localhost:5173  (/api → 8080 proxy)
```

Demo verisi ilk açılışta otomatik oluşur (son 15 günün satışları, 10 ürün / 72 varyant, banka ve iki POS). Yerel test hesapları
(şifre `demo1234`): `owner@demo.butik` (işletme sahibi), `mudur@demo.butik` (mağaza müdürü, indirim onay PIN'i `1234`),
`kasiyer@demo.butik` (kasiyer). Kapatmak için `BUTIK_DEMO_DATA=false`; sıfırlamak için `backend/.data` klasörünü silin.

Testler (gömülü PostgreSQL ile entegrasyon testleri dahil):

```bash
cd backend && mvn test
```

## Masaüstü (çevrimdışı) sürüm

Arayüz, Java ve PostgreSQL tek pakette; internet gerekmez. Ayrıntılar: [docs/desktop_plan.md](docs/desktop_plan.md).

```bash
cd frontend && npm ci && npm run build
cd ../backend && mvn -Pdesktop clean package -DskipTests
java -Dbutik.desktop=true -jar target/butik-backend-0.1.0-SNAPSHOT.jar
```

Veriler `C:\ProgramData\Butik` (Windows) ya da `~/.butik` altında tutulur. Windows kurulum dosyasını
`.github/workflows/desktop.yml` üretir (Actions → çalıştırmanın `Butik-kurulum` çıktısı). **Henüz yedekleme yok:
gerçek işletme verisiyle kullanmayın.**

## Mimari

- **backend/** — Java 21 hedefli Spring Boot 4.2, modüller spec bölümleriyle birebir paketlenmiştir: `tenant`, `identity`, `catalog`,
  `inventory`, `sales`, `finance`, `reporting`, `audit` (+ `shared`). Veri erişimi `JdbcClient` ile açık SQL.
- **Kiracı izolasyonu:** kiracı yalnızca JWT'deki `tid` claim'inden çözülür; her bağlantıda `app.tenant_id` oturum değişkeni ayarlanır ve
  tüm tablolarda PostgreSQL **Row Level Security** zorunludur. Uygulama, tablo sahibi olmayan `butik_app` rolüyle bağlanır
  (migration'lar `postgres` ile). İzolasyon `TenantIsolationTest` ile hem API hem SQL seviyesinde doğrulanır.
- **İki defter:** `stock_movements` (adet) ve `finance_movements` (para). Bakiyeler hareketlerden türetilir; defterlerde UPDATE/DELETE
  yetkisi uygulama rolünden **veritabanı seviyesinde kaldırılmıştır** — düzeltme ters kayıtla yapılır.
- **Ortalama maliyet** (ağırlıklı), **KDV dahil fiyat**, **brüt kâr = KDV hariç satış − maliyet − POS komisyonu**.
- **Satış idempotent:** istemci UUID'si tekrar gelirse ikinci satış yazılmaz (S10 çevrimdışı senkron için hazır).
- **frontend/** — React 19 + TypeScript + Vite + Tailwind v4 + TanStack Query. Tasarım tokenları Stitch projesinden
  (`src/index.css`), Inter + Material Symbols.

## Üretim notları

`SPRING_DATASOURCE_URL`/`USERNAME`/`PASSWORD` (uygulama rolü), `FLYWAY_URL`/`USER`/`PASSWORD` (sahip rolü), `BUTIK_JWT_SECRET`
(≥32 bayt), `BUTIK_CORS_ORIGINS` ve `BUTIK_DEMO_DATA=false` verilmelidir. Uygulama rolü için bkz. `infra/init-app-role.sql`.

## CI/CD

`.github/workflows/ci-cd.yml`: her PR ve `main` push'unda backend (`mvn verify`, gömülü PostgreSQL ile testler) ve frontend
(lint + build) çalışır. `main`'e gelen değişiklikler testler geçerse Cloudflare'e deploy edilir: frontend Workers statik dosyaları,
backend ise aynı Worker'a bağlı bir Cloudflare Container olarak (`frontend/wrangler.jsonc`, `backend/Dockerfile`).

Gerekli GitHub secret'ları: `CLOUDFLARE_API_TOKEN` (Workers Scripts + Containers düzenleme yetkili API token) ve `CLOUDFLARE_ACCOUNT_ID`.
Container'daki veritabanı gömülü PostgreSQL'dir ve kalıcı değildir; kalıcı veri için harici PostgreSQL bağlanmalıdır.
