# Butik Yönetim Sistemi — Ürün Spec'i

Nov 28, 2026 · @Furkan Ulutas · Taslak v0.1

## Amaç ve kapsam

Butiklerin stok, satış, alış, kasa, banka ve POS işlemlerini tek ekrandan yönettiği, çok kiracılı (multi-tenant) bir web SaaS ürünü kuruyoruz. Hedef müşteri: tek mağazalı, giyim/aksesuar satan, beden-renk varyantlı ürünle çalışan butikler.

**v1 için alınan kararlar**

- **Model:** Çok kiracılı SaaS; her butik bir kiracı (tenant), abonelikle kullanır.
- **Platform:** Responsive web; yönetim bilgisayardan, kasa ekranı tablette çalışır.
- **Ürün yapısı:** Beden/renk varyantlı ürün, online satış kanalı, sadakat programı ve çek/senet takibi. Ürünler kasada aranarak seçilir; barkod okutma sonraki faza kaldı.
- **Entegrasyon:** v1'de dış entegrasyon yok. e-Fatura/e-Arşiv, ÖKC/POS cihazı, banka hareketleri ve pazaryeri kayıtları elle girilir veya dosyadan alınır.

**Başarı ölçütü (v1):** Bir butik, kasada ürünü arayarak satış yapıp gün sonunda kasa, POS ve stok rakamlarını sistemden kapatabiliyor.

**Kapsam dışı (v1):** Muhasebe defteri / mali müşavir modülü, bordro, e-ticaret sitesi kurulumu, otomatik entegrasyonlar, resmi belge kesimi (ÖKC/e-Arşiv), barkod okuyucu ve etiket basımı, çok şube, çoklu para birimi, onboarding'de veri taşıma, muhasebe programına aktarım.

## Kullanıcı rolleri ve yetkiler

Yetki rol bazlıdır; butik sahibi rolleri özelleştirebilir. Her işlem kim, ne zaman, hangi mağazada bilgisiyle loglanır.

| Rol | Kim | Yapabilecekleri | Yapamayacakları |
| --- | --- | --- | --- |
| Platform admin | Biz (SaaS sahibi) | Kiracı açma/kapama, plan ve abonelik, destek erişimi | Kiracı verisini izinsiz değiştirme |
| Butik sahibi | İşletme sahibi | Tüm modüller, kullanıcı/rol yönetimi, raporlar, ayarlar | — |
| Mağaza müdürü | Mağaza sorumlusu | Satış, iade, alış, mal kabul, stok sayım, kasa aç/kapa, mağaza raporları | Kullanıcı yönetimi, banka hesabı tanımı |
| Kasiyer / satış danışmanı | Tezgah personeli | Satış, limitli indirim, müşteri kaydı, kendi kasa vardiyası | Fiyat değiştirme, onaysız iade, maliyet görme |
| Muhasebe (opsiyonel) | Mali müşavir / iç muhasebe | Finans kayıtları, cari, raporlar, dışa aktarım | Satış yapma, stok düzeltme |

**Onay gerektiren işlemler:** Limit üstü indirim, fişsiz iade, stok düzeltme, kasa farkı kapatma, satış iptali.

## Ürün, varyant, barkod ve stok

Stok her zaman **varyant (SKU) × lokasyon** düzeyinde tutulur ve yalnızca stok hareketleriyle değişir; bakiye doğrudan düzenlenmez.

**Ürün kartı**

- Model (üst ürün): ad, model kodu, kategori, marka, sezon, tedarikçi, KDV oranı, görseller, açıklama.
- Varyant eksenleri: beden ve renk (ileride kumaş gibi 3. eksen eklenebilir). Beden setleri tanımlanır (S-M-L-XL, 36-44, Standart).
- Model kaydında beden × renk matrisiyle varyantlar toplu üretilir.
- Varyant: SKU, barkod (bir varyanta birden fazla barkod), alış fiyatı, satış fiyatı, aktif/pasif.

**Barkod**

- v1'de barkod alanı opsiyoneldir ve elle girilebilir; okutma ve iç barkod üretimi (EAN-13, kiracıya özel önek) sonraki fazdadır.
- Etiket basımı (sonraki faz): ürün adı, beden, renk, fiyat, barkod; mal kabulde adet kadar toplu basım.

**Fiyat**

- Fiyat listeleri: mağaza fiyatı, online fiyatı; KDV dahil girilir.
- Kampanya: yüzde/tutar indirim, kategori veya ürün bazlı, tarih aralıklı.

**Stok hareket tipleri:** Alış girişi, satış çıkışı, satış iadesi, alış iadesi, transfer (çok şube gelince), sayım farkı, fire/zayi, online rezerv.

**Stok sayımı:** Ürün listesinde sayılan adet elle girilir; tam veya kısmi (kategori/raf). Çevrimdışı satışlardan doğan negatif stoklar da bu manuel kontrolle düzeltilir. Sayım kapanınca fark hareketi onayla oluşur.

**Lokasyon:** v1'de her kiracının tek mağazası vardır. Veri modeli lokasyonu korur; çok şube ve depo ileride açılır.

**Maliyet:** Ağırlıklı ortalama maliyet; brüt kâr raporları bununla hesaplanır.

## Satış / kasa ekranı (POS)

Kasa ekranı tablet için tasarlanır: ürünü bul, sepet oluştur, ödeme al, fiş bas — hedef bir satış 30 saniyenin altında.

**Satış akışı**

1. Kasiyer vardiya/kasa açılışı yapar (açılış nakit tutarı girilir).
2. Ürün ad, model kodu veya kategoriyle aranır; beden/renk seçilerek sepete eklenir. Barkod okutma sonraki fazda eklenir.
3. Satır veya sepet indirimi uygulanır; limit üstü indirim müdür onayı ister.
4. Müşteri telefon numarasıyla bulunur veya hızlı kayıt açılır (opsiyonel); puan bakiyesi ve geçerli kuponlar gösterilir.
5. Ödeme alınır: nakit, kredi kartı (hangi POS cihazı olduğu seçilir), havale/EFT, hediye çeki, sadakat puanı, veresiye (cari). Parçalı ödeme desteklenir.
6. Satış tamamlanır; stok düşer, kasa/POS/cari hareketi oluşur, bilgi fişi basılır veya SMS/WhatsApp ile gönderilir.

**v1 notu:** Resmi satış belgesi (ÖKC fişi veya e-Arşiv) sistem dışında kesilir; satışa belge numarası elle girilebilir.

**İade ve değişim**

- Fişli iade: orijinal satış bulunur, satır seçilir, ödeme tipine göre geri ödeme (nakit, karta iade kaydı, hediye çeki).
- Değişim: iade + yeni satış tek işlemde; fark tahsil edilir veya iade edilir.
- Fişsiz iade: müdür onayıyla.

**Diğer:** Sepeti beklemeye alma, satış iptali (onaylı), satış danışmanına prim için personel atama, internet kesintisinde çevrimdışı satış (bkz. Çevrimdışı çalışma).

**Vardiya kapanışı (Z raporu benzeri):** Beklenen nakit vs sayılan nakit, POS cihazı bazında kart toplamları, fark açıklaması ve onay.

## Müşteri ve sadakat

Sadakat programı v1'de var: puan, hediye çeki ve doğum günü indirimi. Müşteri verisi ve sadakat kuralları ayrı bir modül ve API arkasında tutulur; ileride müşteri mobil uygulaması aynı API'yi kullanır.

- **Müşteri kartı:** ad, telefon (tekil anahtar), e-posta, doğum tarihi, iletişim izni (KVKK/İYS), not, satın alma geçmişi.
- **Puan:** Kiracı kazanım oranını belirler (örn. her 100 TL'ye X puan); puan satışta ödeme olarak harcanabilir. İade edilen satışın puanı geri alınır. Puanların son kullanma süresi tanımlanabilir.
- **Hediye çeki:** Tutar, kod, son kullanma tarihi; satışta ödeme tipi olarak kullanılır. Satılan hediye çeki ciro değil, müşteriye borç olarak izlenir.
- **Doğum günü indirimi:** Doğum günü haftasında/ayında müşteriye tanımlı indirim; kasada otomatik önerilir.
- **Mobil uygulamaya hazırlık:** Puan ve kampanya hesabı sunucuda yapılır, kasa ekranı yalnızca API'yi çağırır. Müşteri kimliği personel kimliğinden ayrı tutulur (ayrı oturum alanı, telefon + OTP ile girişe uygun). Puan hareketleri olay (event) olarak saklanır, uygulama geçmişi buradan gösterir.

## Alış, tedarikçi ve mal kabul

Alış, sipariş → mal kabul → alış faturası → ödeme sırasıyla ilerler; küçük butikler için sipariş adımı atlanabilir (doğrudan mal kabul).

- **Tedarikçi kartı:** unvan, VKN/TCKN, vergi dairesi, adres, iletişim, IBAN, vade günü, para birimi (TRY varsayılan).
- **Satınalma siparişi (opsiyonel):** ürün/varyant, adet, alış fiyatı, beklenen teslim tarihi; durum: taslak, gönderildi, kısmi geldi, tamamlandı.
- **Mal kabul:** barkod okutarak veya beden × renk matrisine adet girerek; eksik/fazla gelen satırlar işaretlenir. Kabul edilince stok girişi oluşur, etiket basımı önerilir.
- **Alış faturası:** fatura no, tarih, KDV kırılımı, iskonto, vade. Tedarikçi carisine borç yazar ve ortalama maliyeti günceller. Fatura PDF/görsel eklenebilir.
- **Alış iadesi:** tedarikçiye iade; stoktan düşer, cariden alacak oluşturur.
- **Konsinye mal (opsiyonel):** satıldıkça tedarikçiye borç doğar; v1.1 adayı.

## Finans: kasa, banka, POS, cari, gider

Tüm para hareketleri tek bir **finans hesabı** soyutlaması üzerinden yürür; kasa, banka hesabı ve POS birer hesap tipidir. Her satış, alış, ödeme ve gider en az bir hesap hareketi üretir.

| Hesap tipi | Örnek | Nasıl beslenir | Mutabakat |
| --- | --- | --- | --- |
| Kasa (nakit) | Mağaza kasası, merkez kasa | Nakit satış/iade, nakit ödeme, kasadan bankaya yatırma | Vardiya kapanışında sayım |
| POS | Garanti POS, Ziraat POS (cihaz bazlı) | Kartlı satış; komisyon oranı ve valör günü tanımlı | Gün sonu POS slip toplamı elle girilir; valörde bankaya geçiş |
| Banka | İş Bankası vadesiz TL | Havale/EFT tahsilat, POS valör geçişleri, tedarikçi ödemeleri, giderler | v1: elle kayıt veya Excel/CSV ekstre import ile eşleştirme |
| Kredi kartı (işletme) | Şirket kartı | Kartla ödenen giderler/alışlar | Ekstre dönemi kapanışı |

**POS ayrıntısı:** Her POS cihazı için komisyon oranı (taksit sayısına göre), blokaj/valör günü ve bağlı banka hesabı tanımlanır. Sistem beklenen net tutarı ve geçiş tarihini hesaplar; “beklenen POS alacakları” raporu bunu gösterir.

**Virman:** Kasadan bankaya, bankadan kasaya, hesaplar arası transfer.

**Cari hesaplar**

- Müşteri carisi: veresiye satış, tahsilat, bakiye, ekstre; müşteri bazlı kredi limiti.
- Tedarikçi carisi: alış faturası, ödeme, iade, vade takibi; “bu hafta vadesi gelen ödemeler” listesi.
- Çek/senet takibi v1'de var (aşağıda).

**Çek ve senet**

- **Verilen çek/senet:** Tedarikçiye ödeme olarak verilir; banka, çek no, tutar, vade tarihi, lehdar. Verildiğinde tedarikçi borcunu kapatır, vadesinde ilgili banka hesabından çıkış oluşur.
- **Alınan çek/senet:** Müşteriden tahsilat olarak alınır; portföyde tutulur, tahsile verilir veya tedarikçiye ciro edilir.
- **Durumlar:** portföyde, ciro edildi, tahsile verildi, tahsil edildi / ödendi, karşılıksız / protestolu, iade.
- **Vade takvimi:** Önümüzdeki günlerde ödenecek ve tahsil edilecek çek/senetler; nakit akışı raporuna girer.

**Giderler:** Kira, elektrik, personel, kargo gibi gider kategorileri; tek seferlik veya tekrarlayan gider; belge eki; hangi hesaptan ödendiği.

**Kural:** Kapatılmış güne/vardiyaya ait hareket değiştirilemez; düzeltme ters kayıtla yapılır.

## Online satış kanalları

v1'de online satışlar entegrasyonsuz, **kanal** olarak elle veya CSV ile işlenir; amaç mağaza ve online stokun tek yerden doğru görünmesi.

- **Kanal tanımı:** Instagram/WhatsApp, kendi web sitesi, Trendyol, Hepsiburada vb. Her kanalın komisyon oranı, kargo varsayımı ve tahsilat hesabı tanımlanır.
- **Online sipariş:** kanal, sipariş no, müşteri, ürünler, kargo bilgisi; durum: alındı → hazırlanıyor → kargoda → teslim / iade.
- **Stok rezervi:** sipariş girilince stok rezerve edilir, kargoya verilince düşer; iptalde rezerv çözülür.
- **Kanal stok tamponu:** “Online'a son 1 adedi gösterme” gibi güvenlik stoğu kuralı.
- **Stok dışa aktarımı:** pazaryeri panellerine yüklenmek üzere SKU/barkod/stok/fiyat Excel çıktısı.
- **Pazaryeri tahsilatı:** kanalın hakediş tarihinde komisyon düşülmüş tutar banka hesabına geçer (POS valörüne benzer).

Otomatik pazaryeri entegrasyonu Faz 2 konusu.

## Raporlar ve dashboard

Ana ekran butik sahibine “bugün ne sattım, kasamda ne var, kime borcum var” sorularını tek bakışta yanıtlar. Tüm raporlar tarih, mağaza ve kanal filtresi alır; Excel/PDF dışa aktarılır.

| Alan | Rapor | Soru |
| --- | --- | --- |
| Satış | Günlük/haftalık ciro, ödeme tipine göre kırılım | Ne kadar sattım, nasıl tahsil ettim? |
| Satış | En çok/en az satan model ve varyant | Hangi beden/renk dönüyor? |
| Satış | Personel performansı | Kim ne sattı? |
| Kâr | Brüt kâr (satış − ortalama maliyet − POS/kanal komisyonu) | Gerçekte ne kazandım? |
| Stok | Anlık stok (varyant × lokasyon), stok değeri | Elimde ne var, değeri ne? |
| Stok | Kritik stok, ölü stok (X gündür satılmayan), satış hızı | Neyi yeniden almalı, neyi indirime sokmalıyım? |
| Finans | Kasa/banka/POS bakiyeleri, beklenen POS ve pazaryeri alacakları | Param nerede, ne zaman gelecek? |
| Finans | Cari yaşlandırma, vadesi gelen ödemeler | Kime ne kadar borcum/alacağım var? |
| Finans | Gelir-gider özeti (aylık) | Bu ay kâr mı zarar mı? |
| Kontrol | Vardiya kapanış farkları, iptal/iade/indirim logu | Kasada sorun var mı? |

## Çok kiracılı mimari, güvenlik ve teknik gereksinimler

Önerilen başlangıç: tek uygulama (moduler monolith), paylaşımlı veritabanı, her tabloda `tenant_id` ve veritabanı seviyesinde satır güvenliği. Mikroservise bölmek, modül sınırları oturduktan sonra düşünülür.

**Kiracı izolasyonu**

- Her istekte kiracı, oturumdan (JWT claim) çözülür; URL'den gelen kiracı bilgisine güvenilmez.
- PostgreSQL Row Level Security ile `tenant_id` filtresi zorunlu; uygulama hatasında bile başka kiracının verisi dönmez.
- Kiracı bazlı ayarlar: para birimi, KDV oranları, fiş şablonu, barkod öneki, logo.
- Plan limitleri (fiyatlandırma netleşince): kullanıcı sayısı, ürün sayısı, tablet sayısı.

**API-first yapı**

- Tüm iş kuralları backend'de; web paneli, kasa ekranı ve ileride müşteri mobil uygulaması aynı REST API'yi kullanır.
- İki API yüzeyi: personel API'si (panel/kasa) ve müşteri API'si (puan, hediye çeki, kampanya, alışveriş geçmişi). Müşteri API'si v1'de tanımlanır ama dışa açılmaz.
- API sürümlenir (`/api/v1`), OpenAPI ile belgelenir.

**Güvenlik ve uyum**

- Parola + opsiyonel 2FA; kasiyer için tablette PIN ile hızlı kullanıcı değiştirme.
- KVKK: müşteri iletişim izni, aydınlatma metni, veri silme/anonimleştirme talebi, VERBİS gerekliliği kontrolü.
- Denetim izi (audit log): fiyat, stok, kasa ve yetki değişiklikleri eski/yeni değerle saklanır.
- Finansal kayıtlar fiziksel olarak silinmez; iptal/ters kayıt kullanılır.
- Yedekleme: günlük tam + sürekli WAL arşivi; kiracı bazlı veri dışa aktarımı.

**Teknik öneri (tartışılacak)**

| Katman | Öneri | Gerekçe |
| --- | --- | --- |
| Backend | Java 21 + Spring Boot Son Sürüm, modüler monolith (Spring Modulith) | Ekibin uzmanlığı, modül sınırlarını koda yansıtma |
| Veritabanı | PostgreSQL | RLS, JSONB, lisans maliyeti yok |
| Frontend | React + TypeScript, PWA | Tablet kasa ekranı, çevrimdışı satış (yerel veritabanı) |
| Raporlama | SQL view/materialized view + PDF şablonları (JasperReports) | Mevcut deneyim |
| Altyapı | Docker, Kubernetes veya yönetilen PaaS | Başlangıçta tek bölge, yatay ölçek |

**Performans hedefleri:** Ürün aramasından sepete ekleme < 300 ms; 10.000 varyantlı kiracıda ürün araması < 500 ms; çalışma saatlerinde %99,5 erişilebilirlik.

### Çevrimdışı çalışma (karar)

Bağlantı kesilince kasa satışa devam eder: işlemler tabletteki yerel veritabanına yazılır, bağlantı gelince senkronizasyon job'ı bunları merkez veritabanına aktarır.

- **Yerel veritabanı:** PWA içinde IndexedDB veya OPFS üzerinde SQLite-WASM. Ürün, varyant, barkod, fiyat, kampanya ve son stok bakiyesi önceden önbelleğe alınır; çevrimiçiyken değişiklikler (delta) düzenli çekilir.
- **Giden kutusu (outbox):** Her işlem istemcide üretilen UUID ile “bekleyen” kuyruğuna yazılır. Belge numarası cihaz önekiyle üretilir (örn. K1-000123), böylece cihazlar arasında çakışmaz.
- **Senkronizasyon job'ı:** Bağlantı gelince kuyruğu sırayla gönderir. Sunucu UUID ile idempotent işler; aynı satış iki kez yazılmaz. Başarılı kayıtlar işaretlenir, hatalılar kasada uyarı olarak görünür ve tekrar denenir.
- **Çevrimdışıyken yapılabilenler:** Barkodla satış, nakit/kart/havale tahsilatı, önbellekteki satışlar için fişli iade/değişim, önbellekteki rol ve PIN ile müdür onayı.
- **Yapılamayanlar:** Veresiye satış (cari limit kontrolü gerekir), stok düzeltme ve sayım kapanışı, yeni ürün tanımı, vardiya kapanışı (senkron bitene kadar bekler).
- **Çakışma kuralları:** Stok eksiye düşerse satış reddedilmez; negatif stok uyarısı ve raporu oluşur. Satış, satış anındaki fiyat ve kampanyayla kaydedilir. İşlem tarihi cihazdaki gerçek zaman olarak korunur. (Satış için manuel stok kontrolü önerilir.)
- **Güvenlik:** Yerel veri cihazda şifreli tutulur; çevrimdışı oturum süresi kiracı ayarıyla sınırlıdır; yalnızca kayıtlı cihazlar çevrimdışı satış yapabilir.
- **Arayüz:** Kasa ekranında çevrimdışı göstergesi ve bekleyen işlem sayısı görünür.

## Ana veri modeli

Modelin omurgası iki defterdir: **stok hareketleri** (adet) ve **finans hareketleri** (para). Satış, alış, iade ve transfer gibi belgeler bu iki deftere satır üretir; bakiyeler hareketlerden hesaplanır.

| Varlık | Ana alanlar | İlişki |
| --- | --- | --- |
| Tenant | ad, plan, durum, ayarlar | Tüm varlıkların sahibi |
| User / Role | ad, e-posta, PIN, rol, yetkiler | Tenant'a bağlı |
| Device | ad, cihaz öneki, son senkron zamanı | Çevrimdışı satış yapan tablet |
| Location | ad, tip (mağaza/depo), adres | v1'de kiracı başına tek mağaza |
| Product | model kodu, ad, kategori, marka, sezon, KDV | N adet Variant |
| Variant | SKU, beden, renk, alış/satış fiyatı, ortalama maliyet | 0..N Barcode |
| Barcode | kod, tip | Variant'a bağlı (opsiyonel) |
| StockMovement | variant, location, tip, adet (±), birim maliyet, kaynak belge | Stok defteri |
| StockBalance | variant, location, eldeki, rezerve | Hareketlerden türetilir (önbellek) |
| Party | tip (müşteri/tedarikçi), unvan, VKN/TCKN, telefon, doğum tarihi, iletişim izni, limit, vade | Cari hesabın sahibi |
| LoyaltyAccount / PointTransaction | müşteri, bakiye; kazanım/harcama/iptal, son kullanma | Satış ve iadeden doğar |
| GiftVoucher | kod, tutar, kalan, son kullanma, durum | Satışta ödeme tipi |
| Sale / SaleLine | tarih, cihaz, kasiyer, müşteri, kanal, satırlar, indirim, toplam, istemci UUID | Payment, StockMovement, PointTransaction üretir |
| Payment | tip (nakit/kart/havale/cari/çek/puan/hediye çeki), tutar, finans hesabı, taksit | FinanceMovement üretir |
| Purchase / GoodsReceipt | tedarikçi, fatura no, satırlar, vade | StockMovement + cari borç |
| Cheque | yön (alınan/verilen), tür (çek/senet), banka, no, tutar, vade, durum, karşı taraf | Vadede FinanceMovement üretir |
| FinanceAccount | tip (kasa/banka/POS/kredi kartı), banka, IBAN, komisyon, valör | Para defterinin hesapları |
| FinanceMovement | hesap, tarih, tutar (±), karşı taraf, kaynak belge, valör tarihi | Para defteri |
| Shift | kasa, kasiyer, açılış/kapanış, beklenen/sayılan, fark | Vardiya mutabakatı |
| Channel / OnlineOrder | kanal, komisyon, sipariş no, durum, kargo | Stok rezervi + satış |
| Expense | kategori, tutar, hesap, belge | FinanceMovement üretir |
| AuditLog | kullanıcı, işlem, varlık, eski/yeni değer, zaman | Tüm kritik değişiklikler |

Tüm tablolarda `tenant_id`, `created_at`, `created_by` ve iyimser kilit için `version` alanı bulunur. Tutarlar `NUMERIC(18,2)` ve yalnızca TRY olarak tutulur; çoklu para birimi kapsam dışı.

## Yol haritası

Dört faz öneriyorum; her faz bir kapıyla (gate) kapanır ve tarihler kapsam netleşince eklenecek.

&#91;embedded content: yol haritası · 4 faz, 3 kapı\]

Faz 1 sonunda gerçek bir butikte pilot çalışmak, entegrasyonlara yatırım yapmadan önce kasa ve stok akışını doğrular; Faz 2'nin sırası pilottan gelen talebe göre belirlenir.

## Açık sorular

Birlikte karar vermemiz gereken konular; cevaplandıkça ilgili bölüme işleyelim.

**Kalan sorular**

&#32;-> manuel stok kontrolü.

&#32;-> şimdilik buna gerek yok.

&#32;-> tek mağazalı butik.&#32;

&#32;-> henüz karar vermedim.&#32;

&#32;evet

&#32;değil.&#32;

&#32;evet. İlerde müşteriler için mobil uygulama tasarlanabilir. Buna uygun bir yapı olsun.&#32;

&#32;anlamadım soruyu. Çok önemli değil barkod okutma ilerleyen fazlara alınabilir. manuel giriş yapılabilir.&#32;

&#32;onboardingte gerek yok ileride.&#32;

&#32;şu an gerekmiyor ilerde planlanabilir.&#32;

- [ ] **Fiyatlandırma modeli:** Aylık sabit, kullanıcı başı, tablet başı? Ücretsiz deneme süresi? (Henüz karar verilmedi.)
- [ ] **Sadakat kuralları:** Puan kazanım oranı, puanın son kullanma süresi, doğum günü indirimi tutarı ve geçerlilik süresi kiracıya mı bırakılsın?
- [ ] **Hediye çeki:** Basılı kart mı, dijital kod mu; kısmi kullanım olsun mu?
- [ ] **Alınan çek:** Müşteriden çek almak da yaygın mı, yoksa yalnızca tedarikçiye verilen çek mi?
- [ ] **Fiş basımı:** v1'de bilgi fişi tarayıcının yazdırma penceresinden mi basılsın, yoksa yalnızca SMS/WhatsApp ile mi gönderilsin?

**Alınan kararlar**

| Konu | Karar |
| --- | --- |
| Çevrimdışı satış | Kasa yerel veritabanına yazar, senkronizasyon job'ı merkeze aktarır; negatif stok manuel stok kontrolüyle düzeltilir |
| Resmi belge (ÖKC, e-Arşiv/e-Fatura) | Şimdilik gerek yok; sistem dışında kesilir |
| Hedef segment | Tek mağazalı butik |
| Çek/senet | v1'de var |
| Çoklu para birimi | Gerekmiyor; yalnızca TRY |
| Sadakat (puan, hediye çeki, doğum günü) | v1'de var; yapı ileride müşteri mobil uygulamasına uygun kurulur |
| Barkod ve donanım | Barkod okutma sonraki faz; v1'de ürün arama ve elle giriş |
| Veri taşıma | Onboarding'de yok, ileride |
| Muhasebe programına aktarım | Şu an yok, ileride planlanabilir |
