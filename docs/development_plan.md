    # Geliştirme planı — v1

Nov 28, 2026 · @Furkan Ulutas

## Varsayımlar ve çalışma düzeni

v1 (Faz 0 + Faz 1) 12 sprintte, yani yaklaşık 24 haftada özellik olarak tamamlanır; ardından 4 haftalık pilot gelir. Bu süre aşağıdaki ekip varsayımına dayanır.

- **Ekip:** 1 backend (Java/Spring Boot) + 1 frontend (React) geliştirici, tam zamanlı. Ürün sahibi ve test sorumluluğu ekipte. Yarı zamanlı çalışılırsa süreler yaklaşık iki katına çıkar.
- **Sprint:** 2 hafta. Her sprint sonunda çalışan bir demo ve staging'e dağıtım.
- **Sıralama ilkesi:** Önce defterler (stok ve para hareketleri), sonra onları üreten ekranlar. Çevrimdışı satış, kasa akışı çevrimiçi olarak oturduktan sonra eklenir.
- **Ortamlar:** local (Docker Compose), staging (her merge sonrası otomatik), production (etiketli sürümle, manuel onay).
- **Tamamlanma tanımı (DoD):** Kod incelendi; birim ve entegrasyon testleri geçti; kiracı izolasyon testi geçti; API OpenAPI'de belgelendi; staging'de demo edildi; denetim izi gereken işlemler loglanıyor.
- **Takip:** Backlog ve sprint panosu (Jira, Linear veya GitHub Projects); her kullanıcı hikayesi spec'teki bir bölüme bağlanır.

## Zaman çizelgesi

&#91;embedded content: v1 geliştirme takvimi · 6 iş akışı, 4 kilometre taşı\]

M1 temel hazır, M2 ilk satış, M3 v1 özellik tamam, M4 pilot canlı; kabul kriterleri aşağıdaki tabloda.

## Sprint planı

Her satır bir sprint; “Demo” sütunu sprint sonunda staging'de gösterilecek çalışan akıştır.

| Sprint | Hafta | Kapsam | Demo çıktısı |
| --- | --- | --- | --- |
| S1 | 1–2 | Repo, CI/CD, modüler monolith iskeleti, PostgreSQL + Flyway, kiracı (tenant) ve RLS, giriş/JWT, frontend iskeleti ve tasarım bileşenleri | Yeni kiracı açılır, sahibi giriş yapar; iki kiracı birbirinin verisini göremez |
| S2 | 3–4 | Kullanıcı, rol ve yetkiler, mağaza ayarları, kategori/marka/sezon, beden setleri, ürün ve varyant matrisi, fiyat | Ürün beden × renk matrisiyle açılır, kasiyer rolü fiyatı değiştiremez |
| S3 | 5–6 | Stok defteri ve hareket tipleri, stok bakiyesi, manuel stok sayımı, denetim izi (audit log) | Sayım girilir, fark hareketi onayla oluşur, bakiye güncellenir |
| S4 | 7–8 | Kasa ekranı (çevrimiçi): ürün arama, sepet, indirim, nakit/kart/havale ödeme, parçalı ödeme, bilgi fişi | Tablette ürün aranıp satılır, stok düşer |
| S5 | 9–10 | Finans hesapları (kasa, POS, banka), finans defteri, virman, vardiya açılış/kapanış, POS komisyon ve valör | Gün sonu kasa ve POS farkla kapanır; beklenen POS alacağı görünür |
| S6 | 11–12 | Müşteri kartı, müşteri carisi, veresiye ve tahsilat, iade ve değişim, onay akışları | Veresiye satış ve fişli iade uçtan uca çalışır |
| S7 | 13–14 | Tedarikçi, satınalma siparişi (opsiyonel), mal kabul, alış faturası, alış iadesi, ortalama maliyet | Mal kabulü stok ve tedarikçi borcunu, maliyeti günceller |
| S8 | 15–16 | Çek/senet (alınan ve verilen), vade takvimi, giderler ve tekrarlayan gider | Tedarikçiye çek verilir, vadesinde bankadan düşer |
| S9 | 17–18 | Sadakat: puan kazanım/harcama, hediye çeki, doğum günü indirimi, müşteri API'sinin ilk sürümü | Satışta puan kazanılır, sonraki satışta harcanır |
| S10 | 19–20 | Çevrimdışı satış: PWA, yerel veritabanı, katalog önbelleği, outbox, senkronizasyon job'ı, cihaz kaydı | İnternet kesilir, satış sürer; bağlantı gelince kayıtlar merkeze geçer |
| S11 | 21–22 | Online kanallar ve siparişler, stok rezervi, Excel stok çıktısı; dashboard ve raporlar | Butik sahibi günün cirosunu, kârını ve kasasını tek ekranda görür |
| S12 | 23–24 | Sertleştirme: güvenlik testi, KVKK metinleri, yedekleme ve geri dönüş testi, performans, kiracı açılış (onboarding) akışı, hata düzeltme | v1 aday sürümü production'da |
| Pilot | 25–28 | Gerçek butikte kullanım, haftalık geri bildirim, kritik düzeltmeler | Pilot butik 4 hafta günlük kapanışı sistemden yapıyor |

## Kilometre taşları ve kabul kriterleri

Dört kilometre taşı var; her biri bir sonraki aşamaya geçmeden önce karşılanması gereken kapıdır.

| Kilometre taşı | Sprint sonu | Kabul kriterleri |
| --- | --- | --- |
| M1 — Temel hazır | S3 (hafta 6) | Kiracı izolasyon testleri yeşil; ürün, varyant ve stok sayımı çalışıyor; CI/CD staging'e otomatik dağıtıyor |
| M2 — İlk satış | S5 (hafta 10) | Tablette satış yapılır, stok düşer, kasa ve POS hareketi oluşur, vardiya farkıyla kapanır |
| M3 — v1 özellik tamam | S11 (hafta 22) | Spec'teki v1 modüllerinin hepsi staging'de; çevrimdışı satış senkronu kayıp/çift kayıt üretmiyor |
| M4 — Pilot canlı | S12 (hafta 24) | Production'da yedekleme ve geri dönüş test edildi; pilot butik verisi yüklendi; destek kanalı hazır |

Pilot sonunda karar: Faz 2'ye geçilir mi, hangi entegrasyon önce gelir?

## Teknik temel

S1'de kurulup tüm proje boyunca kullanılacak altyapı ve kurallar.

**Kod ve yapı**

- Tek repo (monorepo): `backend/` (Spring Boot, Spring Modulith), `frontend/` (React + TypeScript, Vite, PWA), `infra/` (Docker, Kubernetes/Helm veya PaaS tanımları).
- Backend modülleri spec bölümleriyle birebir: `tenant`, `identity`, `catalog`, `inventory`, `sales`, `purchasing`, `finance`, `customer`, `loyalty`, `channel`, `reporting`, `audit`. Modüller arası erişim yalnızca public API veya domain event ile.
- Veritabanı değişiklikleri Flyway ile; her tabloda `tenant_id` ve RLS politikası migration'ın parçası.
- Git akışı: `main` + kısa ömürlü feature dalları, pull request ve inceleme zorunlu.

**Test stratejisi**

- Birim testleri: domain kuralları (fiyat, indirim, puan, ortalama maliyet, valör hesabı).
- Entegrasyon testleri: Testcontainers ile gerçek PostgreSQL; her modül için kiracı izolasyon testi zorunlu.
- Modül sınır testi: Spring Modulith ile modül bağımlılıkları CI'da doğrulanır.
- Uçtan uca: Playwright ile kritik akışlar (satış, iade, vardiya kapanışı, çevrimdışı senkron).
- Defter tutarlılığı: stok ve finans bakiyelerinin hareketlerden yeniden hesaplanabildiğini doğrulayan gece çalışan kontrol.

**CI/CD ve izleme**

- CI: derleme, testler, statik analiz (SonarQube veya benzeri), bağımlılık taraması, container imajı.
- CD: merge sonrası staging'e otomatik, etiketle production'a onaylı dağıtım.
- İzleme: yapılandırılmış loglar (tenant\_id ile), metrikler (Micrometer + Prometheus/Grafana), hata takibi (Sentry veya benzeri), çalışma saati uyarıları.

## Riskler ve önlemler

En büyük teknik risk çevrimdışı senkron, en büyük ürün riski pilot butik bulunamamasıdır.

| Risk | Etki | Önlem |
| --- | --- | --- |
| Çevrimdışı senkron çift veya kayıp kayıt üretir | Kasa ve stok rakamları bozulur, güven kaybolur | İstemci UUID ile idempotent API S4'ten itibaren; S10'da yalnızca senkron eklenir; senkron için ayrı uçtan uca test seti |
| Kiracı verisi sızar | Hukuki ve itibar riski | RLS + her modül için zorunlu izolasyon testi; tenant bilgisi yalnızca JWT'den |
| Kapsam büyür (entegrasyon, barkod, çok şube talepleri) | v1 gecikir | Kapsam dışı listesi spec'te sabit; yeni talepler v1 sonrası backlog'a |
| Pilot butik bulunamaz veya geç bulunur | Gerçek geri bildirim gecikir | Pilot adayı S4'e kadar belirlenir, M2 demosuna davet edilir |
| Finans hesapları (POS valör, çek vadesi, ortalama maliyet) yanlış | Yanlış kâr ve nakit raporu | Domain kuralları için kapsamlı birim testleri; mali müşavire örnek senaryolarla doğrulatma |
| Tablet ve tarayıcı farklılıkları (PWA, yerel veritabanı desteği) | Kasa bazı cihazlarda çalışmaz | Desteklenen cihaz/tarayıcı listesi S1'de belirlenir; S10 öncesi cihaz testi |
| Ekip kapasitesi (yarı zamanlı çalışma) | Takvim iki katına çıkar | Sprint sonu demolarla gerçek hız ölçülür; S3 sonrası plan yeniden tahmin edilir |

## v1 sonrası backlog

Pilot geri bildirimiyle sıralanacak; aşağıdaki sıra bir öneridir.

**Faz 2 — Entegrasyon**

1. Banka ekstre import ve otomatik eşleştirme, ardından açık bankacılık API'si
2. Pazaryeri stok ve sipariş entegrasyonu (Trendyol, Hepsiburada)
3. e-Arşiv / e-Fatura (özel entegratör) ve ÖKC-POS cihazı entegrasyonu — ihtiyaç doğarsa

**Faz 3 — Büyüme**

1. Barkod okutma, iç barkod üretimi ve etiket basımı
2. Müşteri mobil uygulaması (müşteri API'si üzerinde)
3. Çok şube, merkez depo ve transferler
4. Veri taşıma araçları (Excel ve diğer POS yazılımlarından)
5. Muhasebe programına aktarım (Logo, Mikro, Luca)
6. Abonelik, faturalandırma ve plan limitleri (fiyatlandırma modeli netleşince)
