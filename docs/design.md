Butik Yönetim Sistemi — UI/UX Design Specification
Doküman: design.mdÜrün: Butik Yönetim SistemiVersiyon: 1.0Tarih: 28 Kasım 2026Durum: Design DraftPlatform: Responsive Web Application / PWA

1. Product Design Vision
1.1. Ürün vizyonu
Butik Yönetim Sistemi, küçük ve orta ölçekli butik işletmelerinin günlük operasyonlarını tek bir platformdan yönetebilmesini sağlayan, kullanım kolaylığını merkeze alan bir SaaS ürünüdür.
Ürün; stok takibi, satış, kasa, finans, satın alma, müşteri ilişkileri ve raporlama süreçlerini bir araya getirir.
Tasarımın temel amacı, kullanıcıya bir ERP yazılımı kullandığı hissini vermek yerine işletmesini kolayca yönettiği hissini vermektir.
Kullanıcı teknik bilgiye sahip olmak zorunda kalmadan:
	•	Bugünkü satışlarını görebilmeli.
	•	Hangi ürünlerin stokta olduğunu anlayabilmeli.
	•	Yeni bir satış gerçekleştirebilmeli.
	•	Kasa ve banka bakiyelerini kontrol edebilmeli.
	•	Tedarikçilerine olan borçlarını takip edebilmeli.
	•	Müşterilerini ve sadakat programlarını yönetebilmeli.
	•	İşletmesinin performansını anlayabilmelidir.
1.2. Temel tasarım prensipleri
1. Simplicity First
Kullanıcıya aynı anda gereğinden fazla bilgi gösterilmemelidir.
Karmaşık işlemler anlaşılır adımlara bölünmeli, sık kullanılan aksiyonlar kolay erişilebilir olmalıdır.
2. Business-oriented Design
Arayüz, yazılımın teknik yapısına göre değil, butik işletmesinin çalışma biçimine göre tasarlanmalıdır.
Örneğin kullanıcı stok hareketi oluşturmak yerine ürün girişi yapmak istediğini düşünmelidir.
3. Action-oriented Interface
Her ekranın belirgin bir amacı ve öncelikli aksiyonu olmalıdır.
Örnek:
	•	Ürünler: Yeni ürün ekle.
	•	Satışlar: Yeni satış oluştur.
	•	Stok: Stok girişi yap.
	•	Finans: Ödeme kaydet.
	•	Müşteriler: Müşteri ekle.
4. Information Hierarchy
Önemli bilgiler görsel olarak önceliklendirilmelidir.
Tutarlar, stok miktarları, bekleyen ödemeler ve kritik uyarılar kolayca fark edilmelidir.
5. Consistency
Aynı işlev bütün modüllerde aynı şekilde davranmalıdır.
	•	Tablo filtreleri standart olmalı.
	•	Durum etiketleri aynı renkleri kullanmalı.
	•	Para formatları tutarlı olmalı.
	•	Form bileşenleri aynı davranışı göstermeli.
	•	Onay ve iptal işlemleri standart olmalı.
6. Progressive Disclosure
Kullanıcıya yalnızca ihtiyaç duyduğu bilgiler gösterilmelidir.
Gelişmiş finansal detaylar, maliyet bilgileri ve teknik stok hareketleri gerektiğinde açılabilmelidir.
7. Error Prevention
Özellikle finansal ve stok işlemlerinde kullanıcı hatalarını önlemek önceliklidir.
	•	Silme yerine iptal veya ters kayıt.
	•	Kritik işlemlerde onay.
	•	İşlem öncesinde etkilenecek tutar ve stok bilgisini gösterme.
	•	Kaydedilmemiş değişiklikler için uyarı.

2. Target Users & UX Personas
Tasarım, farklı teknik yetkinlik seviyelerine sahip kullanıcılar düşünülerek hazırlanmalıdır.
2.1. Butik sahibi
Profil: İşletmenin finansal ve operasyonel yönetiminden sorumlu kişi.
İhtiyaçları:
	•	Günlük ciroyu görmek.
	•	Net nakit durumunu anlamak.
	•	Stok değerini takip etmek.
	•	Kârlılığı ölçmek.
	•	Tedarikçi borçlarını kontrol etmek.
	•	Personel performansını değerlendirmek.
UX beklentisi:
Ana ekran mümkün olduğunca az etkileşimle işletmenin genel durumunu göstermelidir.
2.2. Mağaza müdürü
Profil: Mağazanın günlük operasyonlarını yöneten kişi.
İhtiyaçları:
	•	Ürün ve stok yönetimi.
	•	Alış ve mal kabul.
	•	İade ve değişim.
	•	Kasa açılış/kapanış.
	•	Personel satışlarını takip etmek.
UX beklentisi:
Operasyonel ekranlara hızlı erişim, kolay filtreleme ve hızlı işlem tamamlama.
2.3. Kasiyer / satış danışmanı
Profil: Mağazada müşteriyle doğrudan iletişim kuran personel.
İhtiyaçları:
	•	Hızlı ürün bulmak.
	•	Sepet oluşturmak.
	•	İndirim uygulamak.
	•	Ödeme almak.
	•	Müşteri kaydı oluşturmak.
	•	Kendi vardiyasını takip etmek.
UX beklentisi:
Minimum dikkat dağıtıcı unsur, büyük etkileşim alanları, hızlı satış akışı.
Kasiyer ekranında finansal maliyet, işletme kârlılığı ve yönetici ayarları gösterilmemelidir.
2.4. Muhasebe kullanıcısı
Profil: Finansal kayıtları ve cari hesapları takip eden kişi.
İhtiyaçları:
	•	Finans hareketlerini incelemek.
	•	Cari hesapları takip etmek.
	•	Ödeme ve tahsilat kayıtları oluşturmak.
	•	Çek/senet kayıtlarını yönetmek.
	•	Raporları dışa aktarmak.
UX beklentisi:
Veri yoğun ekranlar, gelişmiş filtreler ve Excel'e uygun tablolar.

3. Visual Design Direction
3.1. Genel tasarım dili
Ana yönelim: Modern Boutique SaaS
Arayüz aşağıdaki ürünlerin tasarım kalitesinden ilham almalıdır:
	•	Linear: Düzen, tipografi ve sade navigasyon.
	•	Stripe Dashboard: Finansal veri sunumu ve tablolar.
	•	Shopify Admin: Ticari operasyonların yönetimi.
	•	Vercel Dashboard: Minimal arayüz ve bileşen tutarlılığı.
	•	Attio: Modern veri yönetimi ve detay ekranları.
Bu ürünlerin doğrudan kopyalanması hedeflenmemektedir. Amaç, benzer kullanılabilirlik ve görsel kalite standartlarını yakalamaktır.
3.2. Renk paleti
Tasarımda açık renkli arayüz varsayılan olmalıdır.
Ana renkler:
Token
Renk
Kullanım
Primary
#2563EB
Ana aksiyonlar, aktif durumlar
Primary Hover
#1D4ED8
Hover
Primary Soft
#EFF6FF
Seçili alanlar
Background
#F8FAFC
Uygulama arka planı
Surface
#FFFFFF
Kartlar, tablolar
Surface Secondary
#F1F5F9
İkincil yüzeyler
Border
#E2E8F0
Kenarlıklar
Text Primary
#0F172A
Başlıklar ve önemli metinler
Text Secondary
#64748B
Açıklamalar
Text Muted
#94A3B8
Yardımcı bilgiler
Durum renkleri:
Durum
Renk
Kullanım
Success
#16A34A
Başarılı işlemler
Success Soft
#F0FDF4
Başarılı durum arka planı
Warning
#D97706
Uyarılar
Warning Soft
#FFFBEB
Bekleyen işlemler
Danger
#DC2626
Hata ve kritik işlemler
Danger Soft
#FEF2F2
Hata arka planı
Info
#0284C7
Bilgilendirme
Renk kullanımında dikkat edilecekler:
	•	Her şeyi mavi yapmak yerine yalnızca önemli aksiyonlarda primary kullanılmalıdır.
	•	Kırmızı sadece gerçekten riskli işlemler için kullanılmalıdır.
	•	Yeşil yalnızca olumlu durumları belirtmelidir.
	•	Finansal rakamların pozitif veya negatif olması sadece renkle anlatılmamalıdır; işaret ve açıklama da bulunmalıdır.
3.3. Tipografi
Önerilen font: Inter
Alternatif: Geist Sans.
Tipografi ölçeği:
Kullanım
Boyut
Weight
Page Heading
24 px
600
Section Heading
18 px
600
Card Heading
15 px
600
Body
14 px
400
Table Body
13 px
400
Label
12 px
500
Caption
11 px
400
KPI Value
28–32 px
600
Finansal tutarlarda ve stok miktarlarında tabular numerals kullanılmalıdır.
Türkçe karakterler eksiksiz desteklenmelidir.
3.4. Spacing System
8 px tabanlı spacing sistemi kullanılmalıdır.
Token
Değer
1
4 px
2
8 px
3
12 px
4
16 px
5
20 px
6
24 px
8
32 px
10
40 px
12
48 px
16
64 px
Kart iç boşluğu: 20–24 px.
Sayfa iç boşluğu: Desktop 32 px.
Tablo hücre yüksekliği: 48–56 px.
Form elemanı yüksekliği: 40–44 px.
POS etkileşim alanları: Minimum 48 px.
3.5. Radius
Bileşen
Radius
Button
8 px
Input
8 px
Card
12 px
Modal
16 px
Badge
6 px
Dropdown
10 px
Product Image
8 px
Aşırı yuvarlatılmış, oyuncak hissi veren tasarımlardan kaçınılmalıdır.
3.6. Shadows
Gölge kullanımı minimumda tutulmalıdır.
	•	Kartlar: Çok hafif shadow veya yalnızca border.
	•	Dropdown: Orta seviyede shadow.
	•	Modal: Belirgin shadow.
	•	Sidebar: Gölge kullanılmamalı.

4. Application Layout & Navigation
4.1. Genel uygulama iskeleti
Uygulama masaüstünde üç temel alandan oluşur:
	1	Sol navigasyon sidebar.
	2	Üst header.
	3	Ana içerik alanı.
Desktop layout:
	•	Sidebar: 248 px.
	•	Collapsed sidebar: 72 px.
	•	Header: 64 px.
	•	Content padding: 32 px.
	•	İçerik maksimum genişliği: Gerekirse 1600 px.
4.2. Sidebar
Sidebar sürekli görünür olmalıdır.
Üst alan:
	•	Logo.
	•	İşletme adı.
	•	Mağaza seçimi.
Navigasyon:
Genel
	•	Dashboard
Satış
	•	Satış Yap
	•	Satış Geçmişi
	•	İadeler
	•	Online Siparişler
Ürün Yönetimi
	•	Ürünler
	•	Kategoriler
	•	Stok Yönetimi
	•	Stok Hareketleri
	•	Stok Sayımı
Satın Alma
	•	Tedarikçiler
	•	Satın Alma
	•	Mal Kabul
	•	Alış Faturaları
Müşteriler
	•	Müşteriler
	•	Sadakat Programı
	•	Hediye Çekleri
Finans
	•	Finans Özeti
	•	Kasa
	•	Banka
	•	POS
	•	Cari Hesaplar
	•	Giderler
	•	Çek / Senet
Raporlar
	•	Satış Raporları
	•	Stok Raporları
	•	Kârlılık
	•	Finans Raporları
	•	Personel Performansı
Sistem
	•	Kullanıcılar ve Roller
	•	Mağaza Ayarları
	•	İşletme Ayarları
Sidebar alt bölümü:
	•	Yardım ve destek.
	•	Kullanıcı avatarı.
	•	Kullanıcı adı ve rol.
	•	Profil / oturum kapatma.
Sidebar'da aktif modül açıkça belirtilmelidir.
Yetkisiz modüller kullanıcıya hiç gösterilmemeli veya ürün kararına göre kilitli durumda sunulmalıdır.
4.3. Header
Header içeriği:
Sol:
	•	Breadcrumb.
	•	Sayfa başlığı gerektiğinde.
Sağ:
	•	Global arama.
	•	Hızlı işlem butonu.
	•	Bildirim merkezi.
	•	Yardım.
	•	Profil menüsü.
Global arama şu kayıtları arayabilmelidir:
	•	Ürün.
	•	SKU.
	•	Barkod.
	•	Müşteri.
	•	Tedarikçi.
	•	Satış numarası.
	•	Sipariş numarası.
Arama sonuçları kategori bazında gruplanmalıdır.
4.4. Hızlı işlem menüsü
Header üzerinde bir + Yeni İşlem aksiyonu bulunmalıdır.
Menü içeriği:
	•	Yeni satış.
	•	Yeni ürün.
	•	Stok girişi.
	•	Yeni müşteri.
	•	Yeni tedarikçi.
	•	Gider kaydı.
	•	Tahsilat.
	•	Ödeme.
Kullanıcının yetkisi olmayan işlemler gösterilmemelidir.
4.5. Responsive davranış
Desktop (1440 px ve üzeri)
	•	Tam sidebar.
	•	Geniş dashboard.
	•	Çok sütunlu KPI kartları.
	•	Gelişmiş tablolar.
Laptop (1024–1439 px)
	•	Sidebar daraltılabilir.
	•	KPI kartları yeniden düzenlenir.
	•	Tablo kolonları öncelik sırasına göre daraltılır.
Tablet (768–1023 px)
	•	Sidebar drawer şeklinde açılır.
	•	Dashboard tek veya iki kolonlu olur.
	•	POS özel tablet görünümünü kullanır.
	•	Formlar tek sütuna iner.
Mobile (767 px ve altı)
	•	Yönetim ekranları okunabilir ve kullanılabilir kalmalıdır.
	•	Sidebar hamburger menüye dönüşür.
	•	Tablolar gerektiğinde yatay kaydırma veya kart görünümü kullanır.
	•	POS mobilde kullanılabilir olsa da ana optimizasyon tablet içindir.

5. Design System Components
Bütün ekranlar ortak component kütüphanesini kullanmalıdır.
5.1. Buttons
Türler:
	•	Primary: Ana işlem.
	•	Secondary: İkincil işlem.
	•	Outline: Alternatif işlem.
	•	Ghost: Hafif işlem.
	•	Danger: Silme, iptal, kritik aksiyon.
	•	Icon Button: Sadece ikon.
Boyutlar:
	•	Small: 32 px.
	•	Medium: 40 px.
	•	Large: 48 px.
Buton durumları:
	•	Default.
	•	Hover.
	•	Focus.
	•	Active.
	•	Disabled.
	•	Loading.
Butonlarda aksiyon açıkça anlaşılmalıdır.
Örneğin Kaydet, Satışı Tamamla, Stok Girişi Yap gibi.
5.2. Inputs
Desteklenecek alanlar:
	•	Text.
	•	Number.
	•	Currency.
	•	Percentage.
	•	Date.
	•	Date Range.
	•	Phone.
	•	Email.
	•	Search.
	•	Textarea.
	•	Select.
	•	Multi-select.
	•	Checkbox.
	•	Radio.
	•	Switch.
Her input:
	•	Label.
	•	Placeholder.
	•	Helper text.
	•	Error message.
	•	Disabled state.
	•	Required indicator.
alanlarını desteklemelidir.
5.3. Data Tables
Uygulamanın en önemli bileşenlerinden biridir.
Standart tablo özellikleri:
	•	Sıralama.
	•	Kolon filtreleme.
	•	Global arama.
	•	Sayfalama.
	•	Sayfa başına kayıt sayısı.
	•	Kolon göster/gizle.
	•	Toplu seçim.
	•	Toplu aksiyonlar.
	•	Excel dışa aktarma.
	•	Boş durum.
	•	Yükleniyor durumu.
Tablolar gereksiz şekilde fazla çizgili olmamalıdır.
Satırlar arasında hafif ayırıcılar kullanılmalıdır.
Satır hover durumunda aksiyonlar görünür olabilir.
Örnek ürün tablosu:
Ürün
SKU
Kategori
Stok
Satış Fiyatı
Durum
Basic T-Shirt
TS-001-S
Üst Giyim
24
₺499
Aktif
Oversize Sweat
SW-002-M
Sweatshirt
8
₺899
Aktif
Denim Pantolon
DP-003-38
Pantolon
0
₺1.299
Kritik
5.4. Status Badges
Standart durumlar:
	•	Aktif.
	•	Pasif.
	•	Taslak.
	•	Bekliyor.
	•	Onay Bekliyor.
	•	Tamamlandı.
	•	İptal Edildi.
	•	İade Edildi.
	•	Kısmi Ödeme.
	•	Ödendi.
	•	Gecikmiş.
Aynı durum her modülde aynı renk ve ifadeyi kullanmalıdır.
5.5. Cards
Kartlar şu amaçlarla kullanılmalıdır:
	•	KPI.
	•	Özet bilgiler.
	•	Finans hesapları.
	•	Ürün önizlemesi.
	•	Müşteri özeti.
	•	Grafikler.
Kartlar dekoratif amaçla çoğaltılmamalıdır.
5.6. Drawers & Modals
Küçük işlemlerde drawer tercih edilmelidir.
Örnek:
	•	Yeni müşteri.
	•	Yeni tedarikçi.
	•	Hızlı gider kaydı.
	•	Ürün detay önizlemesi.
Çok adımlı veya kapsamlı işlemlerde tam sayfa form tercih edilmelidir.
Kritik işlemlerde modal kullanılır.
5.7. Toast Notifications
Örnekler:
	•	Ürün başarıyla eklendi.
	•	Satış tamamlandı.
	•	Stok hareketi oluşturuldu.
	•	İşlem başarısız oldu.
	•	Bağlantı kesildi.
	•	Senkronizasyon tamamlandı.
Toast mesajları kısa ve aksiyon odaklı olmalıdır.
5.8. Empty States
Boş ekranlar sadece boş bir tablo göstermemelidir.
Örnek:
Henüz ürün eklenmemiş.
İşletmenizin ürünlerini ekleyerek stok ve satış yönetimine başlayabilirsiniz.
İlk Ürünü Ekle
5.9. Confirmation Dialogs
Kritik işlemlerde:
	•	Yapılacak işlem.
	•	İşlemin etkisi.
	•	Geri alınabilir olup olmadığı.
	•	Gerekli yetki.
açıkça belirtilmelidir.

6. Dashboard
Dashboard, butik sahibinin uygulamaya girdiğinde karşılaştığı ana ekrandır.
Amaç: İşletmenin günlük durumunu tek bakışta anlamak.
6.1. Dashboard Header
Sol:
Günaydın, Furkan
Alt açıklama:
İşletmenizin bugünkü durumuna genel bakış.
Sağ:
	•	Tarih aralığı.
	•	Mağaza filtresi.
	•	Raporları görüntüle.
Varsayılan tarih: Bugün.
6.2. KPI Cards
İlk satırda dört temel KPI bulunmalıdır.
	1	Bugünkü satış.
	2	Satış adedi.
	3	Brüt kâr.
	4	Ortalama sepet tutarı.
Örnek:
KPI
Değer
Karşılaştırma
Bugünkü Satış
₺24.850
Önceki güne göre +%12
Satış Adedi
32
Önceki güne göre +%8
Brüt Kâr
₺8.450
Önceki güne göre +%6
Ortalama Sepet
₺776
Önceki güne göre +%3
Değerlerin yanında dönemsel değişim bulunmalıdır.
6.3. Sales Chart
Başlık: Satış Performansı
	•	Günlük / Haftalık / Aylık seçim.
	•	Ciro grafiği.
	•	Önceki dönem karşılaştırması.
	•	Hover ile detay.
Grafik sade çizgi grafik olmalıdır.
Gereksiz 3D ve görsel efekt kullanılmamalıdır.
6.4. Financial Summary
Başlık: Finansal Durum
Kartlar:
	•	Toplam kasa bakiyesi.
	•	Banka bakiyesi.
	•	Beklenen POS alacakları.
	•	Müşteri alacakları.
	•	Tedarikçi borçları.
Her hesap için detay ekranına yönlendirme bulunmalıdır.
6.5. Stock Overview
Başlık: Stok Durumu
	•	Toplam aktif ürün modeli.
	•	Toplam varyant.
	•	Kritik stoklu ürün.
	•	Stok değeri.
	•	Son 30 günde satılmayan ürünler.
Kritik stoklar ayrı listelenmelidir.
6.6. Recent Transactions
Son işlemler:
	•	Son satışlar.
	•	Son stok girişleri.
	•	Son ödemeler.
	•	Son tahsilatlar.
Her işlem:
	•	İşlem numarası.
	•	Tarih.
	•	Açıklama.
	•	Tutar.
	•	Durum.
alanlarını içermelidir.
6.7. Action Required
Yönetici için önemli uyarılar:
	•	Onay bekleyen indirim.
	•	Onay bekleyen iade.
	•	Kasa farkı.
	•	Kritik stok.
	•	Vadesi yaklaşan tedarikçi ödemesi.
	•	Senkronizasyon hatası.
Bu alan dashboard'un önemli bölümlerinden biridir.
6.8. Dashboard Layout
Önerilen sıralama:
	1	Karşılama ve filtreler.
	2	KPI kartları.
	3	Satış grafiği ve finansal durum.
	4	Stok özeti ve kritik stoklar.
	5	Son işlemler ve bekleyen aksiyonlar.
Dashboard farklı roller için özelleştirilebilir olmalıdır.
Kasiyer dashboard'u yerine doğrudan POS ekranı açılabilir.

7. Authentication & Onboarding
7.1. Login
Tasarım dili sade ve güven verici olmalıdır.
Sol alan:
	•	Ürün logosu.
	•	Kısa ürün açıklaması.
	•	Marka görseli veya minimal illüstrasyon.
Sağ alan:
	•	E-posta.
	•	Şifre.
	•	Şifremi unuttum.
	•	Giriş yap.
Gereksiz sosyal medya giriş seçenekleri kullanılmamalıdır.
7.2. Onboarding
İlk girişte butik sahibine kısa bir kurulum akışı gösterilmelidir.
Adım 1 — İşletme bilgileri
	•	İşletme adı.
	•	Telefon.
	•	Adres.
	•	Vergi bilgileri (opsiyonel).
Adım 2 — Mağaza tanımlama
	•	Mağaza adı.
	•	Adres.
	•	İletişim bilgileri.
v1 için en az bir mağaza zorunludur.
Adım 3 — İlk ürünler
	•	Ürün adı.
	•	Kategori.
	•	Marka.
	•	Satış fiyatı.
	•	Beden ve renk.
	•	Başlangıç stok miktarı.
Ürün ekleme daha sonra yapılabilir.
Adım 4 — Finans hesapları
	•	Mağaza kasası.
	•	Banka hesabı.
	•	POS cihazı.
Adım 5 — Personel daveti
	•	Ad.
	•	E-posta.
	•	Rol.
Bu adım atlanabilir.
7.3. Onboarding UX
	•	Her adımda ilerleme göstergesi bulunmalı.
	•	Kullanıcı önceki adıma dönebilmeli.
	•	Zorunlu olmayan bilgiler atlanabilmeli.
	•	Kurulum tamamlandığında dashboard'a yönlendirilmeli.
	•	Kurulum daha sonra tamamlanabilir olmalı.

8. Product Management
8.1. Product List
Ürün yönetiminin ana ekranıdır.
Header:
Ürünler
Açıklama:
Ürünlerinizi, varyantlarınızı ve fiyatlarınızı yönetin.
Primary action:
+ Yeni Ürün
İkincil aksiyonlar:
	•	Excel'e aktar.
	•	Toplu fiyat güncelle.
	•	Kategorileri yönet.
Filtreler:
	•	Kategori.
	•	Marka.
	•	Sezon.
	•	Durum.
	•	Stok durumu.
	•	Fiyat aralığı.
Tablo kolonları:
	•	Ürün görseli.
	•	Ürün adı.
	•	Model kodu.
	•	Kategori.
	•	Marka.
	•	Varyant sayısı.
	•	Toplam stok.
	•	Satış fiyatı.
	•	Durum.
	•	Aksiyon.
Ürün satırına tıklandığında detay ekranı açılmalıdır.
8.2. Product Creation
Yeni ürün ekleme çok adımlı bir form olarak tasarlanmalıdır.
Adım 1 — Temel bilgiler
	•	Ürün adı.
	•	Model kodu.
	•	Kategori.
	•	Marka.
	•	Sezon.
	•	Tedarikçi.
	•	Açıklama.
	•	Görseller.
Adım 2 — Varyantlar
Varyant eksenleri:
	•	Beden.
	•	Renk.
Beden seti seçimi:
	•	XS–XL.
	•	S–XXL.
	•	36–44.
	•	Standart.
	•	Özel set.
Renkler hazır renk paletinden seçilebilir veya özel renk eklenebilir.
Varyant matrisi:
Beden / Renk
Siyah
Beyaz
Bej
S
✓
✓
✓
M
✓
✓
✓
L
✓
✓
✓
XL
✓
✓
✓
Kullanıcı hangi varyantların oluşturulacağını seçebilmelidir.
Adım 3 — Fiyatlandırma
	•	Alış fiyatı.
	•	Mağaza satış fiyatı.
	•	Online satış fiyatı.
	•	KDV oranı.
KDV dahil fiyat girildiği açıkça belirtilmelidir.
Adım 4 — Stok
	•	Mağaza.
	•	Başlangıç stok miktarı.
	•	Minimum stok seviyesi.
Başlangıç stoğu kaydedilirken stok açılış hareketi oluşturulmalıdır.
Adım 5 — Barkod
Barkod alanı v1'de manuel girişle çalışabilmelidir.
İleride otomatik barkod üretimi ve barkod okuyucu desteği eklenecek şekilde tasarlanmalıdır.
Adım 6 — Önizleme
Oluşturulacak ürün ve varyantlar özetlenmelidir.
Ürünü Kaydet
8.3. Product Detail
Ürün detay sayfası sekmeli olmalıdır.
Üst alan:
	•	Ürün görseli.
	•	Ürün adı.
	•	Model kodu.
	•	Kategori.
	•	Durum.
	•	Düzenle.
Sekmeler:
	1	Genel Bakış.
	2	Varyantlar.
	3	Stok.
	4	Hareketler.
	5	Satış Performansı.
Genel Bakış
	•	Ürün bilgileri.
	•	Toplam stok.
	•	Toplam satış.
	•	Ortalama maliyet.
	•	Satış fiyatı.
	•	Son hareket.
Varyantlar
Varyant bazında:
	•	Beden.
	•	Renk.
	•	SKU.
	•	Barkod.
	•	Alış fiyatı.
	•	Satış fiyatı.
	•	Stok.
	•	Durum.
Stok
Lokasyon bazında varyant stokları gösterilmelidir.
Hareketler
Ürüne ait tüm stok giriş/çıkış işlemleri kronolojik listelenmelidir.
Satış Performansı
	•	Toplam satılan adet.
	•	Ciro.
	•	Brüt kâr.
	•	En çok satan beden.
	•	En çok satan renk.
8.4. Product Quick View
Tablo üzerinden ürün detayını açmadan hızlı inceleme yapılabilmelidir.
Drawer içeriği:
	•	Ürün görseli.
	•	Ad.
	•	Fiyat.
	•	Toplam stok.
	•	Varyantlar.
	•	Son hareketler.
	•	Detay sayfasına git.

9. Inventory Management
9.1. Stock Overview
Başlık: Stok Yönetimi
Üst KPI:
	•	Toplam stok adedi.
	•	Toplam stok değeri.
	•	Kritik stok.
	•	Stokta olmayan varyantlar.
Ana tablo:
Ürün
Varyant
SKU
Mevcut
Rezerve
Kullanılabilir
Basic T-Shirt
Siyah / M
TS-001-M
12
2
10
Basic T-Shirt
Beyaz / L
TS-001-L
4
0
4
Filtreler:
	•	Kategori.
	•	Ürün.
	•	Beden.
	•	Renk.
	•	Stok durumu.
9.2. Stock Movement
Stok hareketleri ayrı bir ekran olarak sunulmalıdır.
Hareket tipleri:
	•	Alış girişi.
	•	Satış çıkışı.
	•	Satış iadesi.
	•	Alış iadesi.
	•	Transfer.
	•	Sayım farkı.
	•	Fire / zayi.
	•	Online rezerv.
Tablo:
	•	Tarih.
	•	Hareket numarası.
	•	Ürün.
	•	Varyant.
	•	Hareket tipi.
	•	Miktar.
	•	Lokasyon.
	•	Kaynak belge.
	•	İşlemi yapan.
Giriş ve çıkışlar görsel olarak ayırt edilmelidir.
9.3. Stock Entry
Stok girişi ekranı:
	•	Tedarikçi.
	•	Giriş tarihi.
	•	Lokasyon.
	•	Ürün seçimi.
	•	Varyant seçimi.
	•	Adet.
	•	Birim maliyet.
	•	Açıklama.
Ürünler tabloya satır şeklinde eklenebilmelidir.
Toplam ürün adedi ve toplam maliyet otomatik hesaplanmalıdır.
9.4. Stock Count
Stok sayımı tablet kullanımına uygun tasarlanmalıdır.
Ekran:
	•	Sayım adı.
	•	Sayım türü.
	•	Kategori / raf filtresi.
	•	Başlangıç tarihi.
	•	Sayım personeli.
Sayım arayüzünde büyük miktar giriş alanları bulunmalıdır.
Örnek:
Ürün
Varyant
Sistem Stoğu
Sayılan
Fark
Basic T-Shirt
Siyah / M
12
10
-2
Basic T-Shirt
Beyaz / L
8
9
+1
Sayım tamamlandığında farklar özetlenmelidir.
Kullanıcı onayı olmadan stok hareketi oluşturulmamalıdır.
9.5. Critical Stock
Kritik stok ekranı:
	•	Minimum stok seviyesinin altındaki ürünler.
	•	Stokta olmayan varyantlar.
	•	Son X gündür satılmayan ürünler.
	•	Satış hızına göre yeniden sipariş önerileri.
Gelecekte önerilen sipariş miktarı hesaplanabilir.
9.6. Stock Adjustment
Stok düzeltme ayrı bir işlem olarak sunulmalıdır.
	•	Ürün.
	•	Varyant.
	•	Mevcut stok.
	•	Yeni miktar veya fark.
	•	Düzeltme nedeni.
	•	Açıklama.
Yetki gerekiyorsa onay akışı başlatılmalıdır.
Doğrudan stok bakiyesi değiştirilmemelidir.

10. POS — Point of Sale
POS, ürünün en kritik ekranıdır.
Bu ekran standart yönetim arayüzünden farklı tasarlanmalıdır.
Temel hedef: Satışın 30 saniyenin altında tamamlanması.
10.1. POS Design Principles
	•	Tablet öncelikli.
	•	Büyük butonlar.
	•	Minimum metin.
	•	Hızlı ürün arama.
	•	Sepet her zaman görünür.
	•	Ödeme işlemi kolay.
	•	Kullanıcı hatasına karşı korumalı.
POS ekranında klasik sidebar kullanılmamalıdır.
Üst bölümde yalnızca gerekli kontrol alanları bulunmalıdır.
10.2. POS Layout
Landscape tablet için iki ana kolon.
Sol kolon: %58–62.
Sağ kolon: %38–42.
Sol:
	•	Ürün arama.
	•	Kategori filtreleri.
	•	Ürün listesi.
	•	Ürün kartları.
Sağ:
	•	Sepet.
	•	Müşteri.
	•	İndirim.
	•	Ara toplam.
	•	Ödeme butonu.
Üst bar:
	•	Mağaza.
	•	Kasiyer.
	•	Aktif vardiya.
	•	Online/offline durumu.
	•	Bekleyen işlem sayısı.
	•	Ana panele dön.
10.3. Product Selection
Ürünler kart şeklinde gösterilebilir.
Kart içeriği:
	•	Ürün görseli.
	•	Ürün adı.
	•	Fiyat.
	•	Stok durumu.
Ürün seçildiğinde varyant seçimi açılmalıdır.
Örneğin:
Basic T-Shirt
Beden:
XS / S / M / L / XL
Renk:
Siyah / Beyaz / Bej
Seçilen varyant sepete eklenir.
Aynı varyant tekrar seçildiğinde adet artırılmalıdır.
Barkod okuyucu desteği ileriki fazda ekleneceğinden v1'de hızlı ürün arama ve manuel ürün seçimi birincil yöntem olmalıdır.
10.4. Shopping Cart
Sepet satırı:
	•	Ürün adı.
	•	Varyant.
	•	Adet.
	•	Birim fiyat.
	•	İndirim.
	•	Satır toplamı.
	•	Sil.
Adet artırma/azaltma butonları büyük olmalıdır.
Sepet altı:
	•	Ara toplam.
	•	İndirim.
	•	KDV bilgisi.
	•	Genel toplam.
10.5. Customer Selection
Müşteri seçimi zorunlu olmamalıdır.
Seçenekler:
	•	Misafir satış.
	•	Mevcut müşteri.
	•	Yeni müşteri.
Müşteri seçildiğinde:
	•	Ad soyad.
	•	Telefon.
	•	Sadakat puanı.
	•	Hediye çeki bakiyesi.
	•	Cari durumu (yetkiye bağlı).
gösterilebilir.
10.6. Discount
İndirim iki şekilde uygulanabilir:
	•	Ürün bazlı.
	•	Sepet bazlı.
İndirim türü:
	•	Yüzde.
	•	Sabit tutar.
Kullanıcı yetkisini aşan indirimlerde müdür onayı istenmelidir.
10.7. Payment Screen
Ödeme aşaması ayrı ve net bir arayüz olmalıdır.
Ödeme yöntemleri:
	•	Nakit.
	•	Kredi kartı.
	•	Havale / EFT.
	•	Hediye çeki.
	•	Veresiye.
Parçalı ödeme desteklenmelidir.
Örnek:
Toplam: ₺2.450
Ödeme Yöntemi
Tutar
Nakit
₺1.000
Kredi Kartı
₺1.000
Hediye Çeki
₺450
Ödeme toplamı satış tutarıyla eşleştiğinde satış tamamlanabilmelidir.
Nakit ödemede para üstü otomatik hesaplanmalıdır.
Kartlı ödemede POS cihazı seçimi yapılmalıdır.
10.8. Sale Completed
Satış tamamlandığında başarı ekranı gösterilmelidir.
İçerik:
	•	Satış numarası.
	•	Toplam tutar.
	•	Ödeme özeti.
	•	Müşteri.
	•	Satış tarihi.
Aksiyonlar:
	•	Yeni satış.
	•	Bilgi fişi yazdır.
	•	WhatsApp ile gönder.
	•	Satış detayına git.
Resmi satış belgesinin bu uygulama dışında oluşturulduğu açık olmalıdır.
10.9. Suspended Sales
Bekletilen sepetler ayrı bir listede tutulmalıdır.
	•	Sepet numarası.
	•	Müşteri.
	•	Toplam.
	•	Bekletilme zamanı.
	•	Kasiyer.
Kasiyer bekleyen satışı devam ettirebilmelidir.
10.10. Return & Exchange
İade ekranı:
	•	Satış numarası.
	•	Satış tarihi.
	•	Müşteri.
	•	Satış satırları.
	•	İade edilebilir miktar.
Kullanıcı iade edilecek satırları seçer.
İade nedeni girilir.
Geri ödeme yöntemi belirlenir.
Fişsiz iadelerde müdür onayı gerekir.
Değişim işlemi, iade ve yeni satışın tek bir işlem akışı içerisinde gerçekleştirilmesini sağlamalıdır.
10.11. Shift Management
Vardiya açılışı:
	•	Kasa seçimi.
	•	Açılış tutarı.
	•	Kasiyer.
Vardiya kapanışı:
	•	Beklenen nakit.
	•	Sayılan nakit.
	•	Nakit farkı.
	•	POS cihazı bazında kart toplamları.
	•	Diğer tahsilatlar.
	•	Açıklama.
Fark varsa yetkili onayı istenmelidir.
10.12. Offline POS
Bağlantı kesildiğinde POS kullanılabilir olmalıdır.
Arayüzde sürekli görünür bir bağlantı durumu bulunmalıdır.
Durumlar:
	•	Online.
	•	Offline.
	•	Senkronizasyon bekliyor.
	•	Senkronizasyon devam ediyor.
	•	Senkronizasyon hatası.
Bekleyen satış adedi gösterilmelidir.
Offline durumda desteklenmeyen işlemler açıkça belirtilmelidir.
Örneğin veresiye satış yapılamıyorsa ödeme ekranında bu seçenek devre dışı olmalı ve sebebi açıklanmalıdır.
İnternet geri geldiğinde otomatik senkronizasyon yapılmalıdır.
Kullanıcı senkronizasyon hatası olan işlemleri ayrı bir ekranda görebilmelidir.

11. Sales Management
11.1. Sales List
Başlık: Satışlar
KPI:
	•	Toplam satış.
	•	Toplam ciro.
	•	Ortalama sepet.
	•	İade tutarı.
Filtreler:
	•	Tarih.
	•	Personel.
	•	Müşteri.
	•	Ödeme yöntemi.
	•	Durum.
	•	Kanal.
Tablo:
	•	Satış numarası.
	•	Tarih.
	•	Müşteri.
	•	Personel.
	•	Ürün adedi.
	•	Toplam.
	•	Ödeme yöntemi.
	•	Durum.
11.2. Sale Detail
Üst:
	•	Satış numarası.
	•	Satış durumu.
	•	Tarih.
	•	Kasiyer.
Sekmeler:
	•	Genel Bakış.
	•	Ürünler.
	•	Ödemeler.
	•	İadeler.
	•	Audit geçmişi.
İşlem aksiyonları yetkiye göre gösterilmelidir.
İptal işlemleri onay gerektirmelidir.

12. Purchasing & Suppliers
12.1. Supplier List
Tablo:
	•	Tedarikçi adı.
	•	Telefon.
	•	Vergi numarası.
	•	Toplam borç.
	•	Vadesi gelen borç.
	•	Son alış tarihi.
	•	Durum.
12.2. Supplier Detail
Üst alan:
	•	Firma adı.
	•	İletişim bilgileri.
	•	Vergi bilgileri.
	•	IBAN.
KPI:
	•	Toplam borç.
	•	Vadesi gelen borç.
	•	Toplam alış.
	•	Son ödeme.
Sekmeler:
	1	Genel Bakış.
	2	Alışlar.
	3	Ödemeler.
	4	Cari Hareketler.
	5	Belgeler.
12.3. Purchase Order
Satın alma siparişi oluşturma:
	•	Tedarikçi.
	•	Beklenen teslim tarihi.
	•	Ürünler.
	•	Varyantlar.
	•	Adet.
	•	Alış fiyatı.
Durumlar:
	•	Taslak.
	•	Gönderildi.
	•	Kısmi geldi.
	•	Tamamlandı.
	•	İptal.
12.4. Goods Receipt
Mal kabul ekranı, beden ve renk matrisiyle çalışmalıdır.
Kabul edilen adetler kolay girilebilmelidir.
Eksik/fazla gelen ürünler görsel olarak işaretlenmelidir.
Mal kabul tamamlandığında stok giriş özeti gösterilmelidir.
12.5. Purchase Invoice
Fatura formu:
	•	Tedarikçi.
	•	Fatura numarası.
	•	Fatura tarihi.
	•	Vade tarihi.
	•	Ürün satırları.
	•	KDV.
	•	İskonto.
	•	Genel toplam.
	•	Belge eki.
Kaydedildiğinde tedarikçi cari borcu ve stok maliyeti güncellenir.
12.6. Supplier Payment
Ödeme ekranı:
	•	Tedarikçi.
	•	Ödeme tutarı.
	•	Ödeme tarihi.
	•	Ödeme hesabı.
	•	Açıklama.
	•	Varsa çek/senet bilgisi.

13. Customer Management & Loyalty
Bu modül yalnızca müşteri listesi olarak düşünülmemelidir.
İleride müşteri mobil uygulamasına dönüşebilecek bir müşteri deneyimi altyapısı oluşturulmalıdır.
13.1. Customer List
Tablo:
	•	Ad soyad.
	•	Telefon.
	•	Toplam alışveriş.
	•	Toplam harcama.
	•	Sadakat puanı.
	•	Son alışveriş.
	•	Müşteri durumu.
Filtreler:
	•	Yeni müşteriler.
	•	Sadık müşteriler.
	•	Uzun süredir alışveriş yapmayanlar.
	•	Puan bakiyesi olanlar.
	•	Hediye çeki bulunanlar.
13.2. Customer Detail
Üst alan:
	•	Profil fotoğrafı veya avatar.
	•	Ad soyad.
	•	Telefon.
	•	E-posta.
	•	Kayıt tarihi.
KPI:
	•	Toplam alışveriş.
	•	Toplam harcama.
	•	Ortalama sepet.
	•	Sadakat puanı.
Sekmeler:
	1	Genel Bakış.
	2	Alışveriş Geçmişi.
	3	Cari Hesap.
	4	Sadakat Puanları.
	5	Hediye Çekleri.
	6	İletişim ve İzinler.
Müşteri profilinde bütün ticari geçmiş anlaşılır bir zaman çizelgesinde görüntülenebilmelidir.
13.3. Loyalty Program
Sadakat programı yönetimi:
	•	Puan kazanım oranı.
	•	Puan kullanım oranı.
	•	Minimum kullanım puanı.
	•	Puan geçerlilik süresi.
	•	Kampanya kuralları.
Örnek:
Her 100 TL alışverişte 5 puan kazan.
100 puan = 10 TL indirim.
Kurallar işletme sahibi tarafından ayarlanabilir olmalıdır.
13.4. Loyalty Transaction History
Puan hareketleri ayrı bir defter olarak sunulmalıdır.
Hareket tipleri:
	•	Alışverişten kazanım.
	•	Kullanım.
	•	İade nedeniyle geri alma.
	•	Manuel puan ekleme.
	•	Manuel puan düşme.
	•	Süre dolumu.
Her işlem:
	•	Tarih.
	•	Müşteri.
	•	Hareket tipi.
	•	Puan.
	•	Kaynak işlem.
bilgilerini içermelidir.
13.5. Gift Cards
Hediye çeki yönetimi:
	•	Hediye çeki oluşturma.
	•	Tutar belirleme.
	•	Son kullanma tarihi.
	•	Kullanılabilir bakiye.
	•	Kullanım geçmişi.
	•	İptal.
Hediye çekleri benzersiz kodla tanımlanmalıdır.
Satış sırasında kod girilerek kullanılabilmelidir.
Hediye çeki ekranında toplam bakiye ve kullanım geçmişi görünmelidir.
13.6. Future Customer App Compatibility
Gelecekte müşteriler için mobil uygulama geliştirilmesine uygun bir deneyim altyapısı tasarlanmalıdır.
Gelecekteki özellikler:
	•	Müşteri hesabı.
	•	Sadakat puanı.
	•	Hediye çeki.
	•	Alışveriş geçmişi.
	•	Kişisel kampanyalar.
	•	Dijital üyelik kartı.
	•	Bildirimler.
v1'de mobil uygulama geliştirilmesi beklenmemektedir.
Ancak müşteri verisi ve sadakat hareketleri mobil uygulamanın ihtiyaç duyacağı şekilde ayrıştırılmalıdır.

14. Financial Management
Finans modülü, uygulamanın veri yoğun alanlarından biridir.
Kullanıcı paranın nerede olduğunu ve hangi işlemlerden geldiğini anlayabilmelidir.
14.1. Financial Overview
Üst KPI:
	•	Toplam kasa.
	•	Toplam banka.
	•	Beklenen POS alacağı.
	•	Müşteri alacağı.
	•	Tedarikçi borcu.
	•	Dönem gelir-gider farkı.
Finansal özet kartları birbirinden görsel olarak ayrılmalıdır.
14.2. Finance Accounts
Hesap türleri:
	•	Kasa.
	•	Banka.
	•	POS.
	•	İşletme kredi kartı.
Hesap kartı:
	•	Hesap adı.
	•	Hesap türü.
	•	Bakiye.
	•	Son hareket tarihi.
	•	Detaya git.
Örnek:
Mağaza Kasası
₺12.450,00
Son hareket: Bugün 17:42
14.3. Cash Management
Kasa ekranında:
	•	Mevcut bakiye.
	•	Açık vardiyalar.
	•	Günlük nakit girişleri.
	•	Günlük nakit çıkışları.
	•	Son hareketler.
Aksiyonlar:
	•	Tahsilat.
	•	Ödeme.
	•	Virman.
	•	Vardiya geçmişi.
14.4. Bank Management
Banka hesapları:
	•	Banka adı.
	•	IBAN.
	•	Hesap adı.
	•	Güncel bakiye.
İşlemler:
	•	Para girişi.
	•	Para çıkışı.
	•	Virman.
	•	Ekstre yükleme.
CSV / Excel ekstre yükleme ekranında kolon eşleştirme yapılabilmelidir.
14.5. POS Management
POS cihazları ayrı ayrı tanımlanmalıdır.
Kart:
	•	POS adı.
	•	Banka.
	•	Komisyon.
	•	Valör günü.
	•	Bağlı banka hesabı.
POS detayında:
	•	Brüt satış.
	•	Komisyon.
	•	Beklenen net ödeme.
	•	Valör tarihi.
	•	Gerçekleşen banka geçişi.
gösterilmelidir.
14.6. POS Reconciliation
Mutabakat ekranında:
POS
Brüt
Komisyon
Beklenen Net
Gerçekleşen
Garanti POS
₺10.000
₺200
₺9.800
₺9.800
Ziraat POS
₺5.000
₺100
₺4.900
Bekliyor
Beklenen ve gerçekleşen tutarlar arasındaki fark gösterilmelidir.
14.7. Current Accounts
Cari hesaplar iki grupta sunulmalıdır:
	•	Müşteri carileri.
	•	Tedarikçi carileri.
Cari detayında:
	•	Borç.
	•	Alacak.
	•	Bakiye.
	•	Vade.
	•	Son hareket.
bulunmalıdır.
14.8. Checks & Promissory Notes
Çek/senet takibi v1 kapsamındadır.
Liste ekranı:
	•	Belge numarası.
	•	Tür.
	•	Düzenleyen.
	•	Lehtar.
	•	Tutar.
	•	Vade tarihi.
	•	Durum.
Durumlar:
	•	Portföyde.
	•	Tahsil edildi.
	•	Bankaya verildi.
	•	Ödendi.
	•	Karşılıksız.
	•	İade edildi.
	•	İptal edildi.
Çek/senet detayında ilişkili cari hesap ve finans hareketleri gösterilmelidir.
14.9. Expenses
Gider listesi:
	•	Tarih.
	•	Kategori.
	•	Açıklama.
	•	Tutar.
	•	Ödeme hesabı.
	•	Belge.
	•	Durum.
Gider kategorileri:
	•	Kira.
	•	Elektrik.
	•	Su.
	•	İnternet.
	•	Personel.
	•	Kargo.
	•	Pazarlama.
	•	Diğer.
Gider oluşturma formunda tekrarlayan gider seçeneği bulunmalıdır.

15. Online Sales & Channels
15.1. Channel Management
Kanal listesi:
	•	Instagram / WhatsApp.
	•	Kendi web sitesi.
	•	Trendyol.
	•	Hepsiburada.
	•	Diğer.
Her kanal için:
	•	Kanal adı.
	•	Komisyon oranı.
	•	Kargo varsayımı.
	•	Tahsilat hesabı.
	•	Durum.
15.2. Online Orders
Sipariş listesi:
	•	Sipariş numarası.
	•	Kanal.
	•	Müşteri.
	•	Sipariş tarihi.
	•	Ürün adedi.
	•	Toplam tutar.
	•	Sipariş durumu.
Durumlar:
	•	Alındı.
	•	Hazırlanıyor.
	•	Kargoda.
	•	Teslim edildi.
	•	İade.
	•	İptal.
15.3. Online Order Detail
Detay ekranında:
	•	Sipariş bilgileri.
	•	Müşteri.
	•	Ürünler.
	•	Kargo bilgileri.
	•	Ödeme bilgileri.
	•	Stok rezervasyonu.
	•	Komisyon.
	•	Tahsilat durumu.
gösterilmelidir.
15.4. Channel Reconciliation
Kanal hakedişleri ayrı bir ekranda takip edilmelidir.
	•	Brüt sipariş.
	•	Komisyon.
	•	Kargo gideri.
	•	Kesintiler.
	•	Beklenen net tutar.
	•	Bankaya geçen tutar.

16. Reporting & Analytics
Rapor ekranları yalnızca grafiklerden oluşmamalıdır.
Her rapor, kullanıcının bir iş kararı vermesine yardımcı olmalıdır.
16.1. Report Layout
Standart yapı:
	•	Sayfa başlığı.
	•	Açıklama.
	•	Tarih filtresi.
	•	Mağaza filtresi.
	•	Kanal filtresi.
	•	KPI kartları.
	•	Grafikler.
	•	Detay tablosu.
	•	Excel / PDF dışa aktarım.
16.2. Sales Reports
Raporlar:
	•	Günlük satış.
	•	Haftalık satış.
	•	Aylık satış.
	•	Ödeme yöntemine göre satış.
	•	Personel bazında satış.
	•	Kanal bazında satış.
Grafikler:
	•	Zaman bazlı ciro.
	•	Ödeme yöntemi dağılımı.
	•	Personel performansı.
16.3. Product Performance
	•	En çok satan ürünler.
	•	En az satan ürünler.
	•	En çok satan bedenler.
	•	En çok satan renkler.
	•	Ürün bazında brüt kâr.
	•	Ürün satış hızı.
16.4. Profitability Reports
Brüt kâr:
Satış tutarı - ortalama maliyet - ilgili komisyonlar.
Raporda hesaplama yöntemi açıkça belirtilmelidir.
16.5. Stock Reports
	•	Anlık stok.
	•	Stok değeri.
	•	Kritik stok.
	•	Ölü stok.
	•	Satış hızı.
	•	Stok devir oranı.
16.6. Financial Reports
	•	Kasa bakiyeleri.
	•	Banka bakiyeleri.
	•	POS alacakları.
	•	Cari yaşlandırma.
	•	Gelir-gider.
	•	Vadesi gelen ödemeler.
16.7. Employee Performance
	•	Personel bazında satış.
	•	Toplam ciro.
	•	Satış adedi.
	•	Ortalama sepet.
	•	İndirim oranı.
	•	İade oranı.
	•	Prim hesaplamasına esas satışlar.
16.8. Export
Dışa aktarım:
	•	Excel.
	•	PDF.
PDF çıktıları profesyonel ve yazdırılabilir olmalıdır.
Her raporun üst kısmında işletme adı, rapor tarihi ve filtre bilgileri bulunmalıdır.

17. Notifications & Approvals
17.1. Notification Center
Bildirim türleri:
	•	Onay bekleyen işlem.
	•	Kritik stok.
	•	Vadesi gelen ödeme.
	•	Kasa farkı.
	•	Senkronizasyon hatası.
	•	Yeni online sipariş.
Bildirimler okunmuş/okunmamış olarak ayrılmalıdır.
17.2. Approval Center
Tüm onay gerektiren işlemler tek merkezden yönetilmelidir.
İşlem türleri:
	•	Limit üstü indirim.
	•	Fişsiz iade.
	•	Stok düzeltme.
	•	Kasa farkı kapatma.
	•	Satış iptali.
Onay kartı:
	•	İşlemi yapan.
	•	İşlem türü.
	•	Tarih.
	•	İşlem tutarı.
	•	İşlem açıklaması.
	•	Onayla.
	•	Reddet.
Onay ve ret işlemlerinde açıklama alanı desteklenmelidir.

18. User & Role Management
18.1. User List
	•	Ad soyad.
	•	E-posta.
	•	Rol.
	•	Atanan mağaza.
	•	Durum.
	•	Son giriş.
18.2. User Detail
	•	Kullanıcı bilgileri.
	•	Rol.
	•	Yetkiler.
	•	PIN yönetimi.
	•	İşlem geçmişi.
18.3. Role Management
Standart roller:
	•	Butik sahibi.
	•	Mağaza müdürü.
	•	Kasiyer.
	•	Muhasebe.
Yetkiler modül bazında düzenlenebilmelidir.
Örnek:
Yetki
Sahip
Müdür
Kasiyer
Muhasebe
Satış
✓
✓
✓
-
İade
✓
✓
Sınırlı
-
Ürün yönetimi
✓
✓
-
-
Maliyet görüntüleme
✓
✓
-
✓
Finans
✓
Sınırlı
-
✓
Raporlar
✓
✓
Sınırlı
✓
Kullanıcı yönetimi
✓
-
-
-
Yetki tablosu görsel olarak sade ve kolay anlaşılır olmalıdır.

19. Settings
Ayarlar modülü kategorilere ayrılmalıdır.
19.1. Business Settings
	•	İşletme adı.
	•	Logo.
	•	Adres.
	•	Telefon.
	•	Vergi bilgileri.
	•	Para birimi.
v1 para birimi TRY olarak sabitlenmelidir.
19.2. Store Settings
	•	Mağaza adı.
	•	Adres.
	•	İletişim.
	•	Varsayılan kasa.
	•	Minimum stok ayarları.
19.3. Product Settings
	•	Kategoriler.
	•	Markalar.
	•	Beden setleri.
	•	Renkler.
	•	KDV oranları.
	•	Fiyat listeleri.
19.4. Sales Settings
	•	İndirim limitleri.
	•	İade politikası.
	•	Varsayılan ödeme yöntemleri.
	•	Bilgi fişi şablonu.
19.5. Finance Settings
	•	Banka hesapları.
	•	Kasa hesapları.
	•	POS cihazları.
	•	Komisyon oranları.
	•	Valör günleri.
	•	Gider kategorileri.
19.6. Loyalty Settings
	•	Puan kazanım oranı.
	•	Puan kullanım oranı.
	•	Geçerlilik süresi.
	•	Kampanya kuralları.
19.7. Security Settings
	•	Şifre politikası.
	•	İki faktörlü doğrulama.
	•	Oturum süresi.
	•	PIN ayarları.
	•	Kayıtlı cihazlar.

20. Audit Log
Denetim kayıtları ayrı bir modülde sunulmalıdır.
Filtreler:
	•	Kullanıcı.
	•	İşlem türü.
	•	Modül.
	•	Tarih.
	•	İlgili kayıt.
Tablo:
	•	Tarih.
	•	Kullanıcı.
	•	İşlem.
	•	Varlık.
	•	Eski değer.
	•	Yeni değer.
	•	Mağaza.
Detay görüntülemede değişiklikler karşılaştırmalı gösterilmelidir.
Özellikle finans ve stok hareketlerinde işlem geçmişine erişim kolay olmalıdır.

21. Loading, Empty, Error & Edge States
Her ekran için sadece başarılı durum değil, alternatif durumlar da tasarlanmalıdır.
21.1. Loading
	•	Skeleton kartlar.
	•	Skeleton tablo satırları.
	•	Form yükleniyor durumu.
	•	İşlem butonunda loading.
Uzun süren işlemlerde ilerleme bilgisi verilmelidir.
21.2. Empty State
Örnekler:
	•	Henüz satış bulunmuyor.
	•	Henüz ürün eklenmemiş.
	•	Bu tarih aralığında hareket yok.
	•	Henüz müşteri bulunmuyor.
	•	Bekleyen onay bulunmuyor.
Her empty state mümkünse bir sonraki aksiyonu önermelidir.
21.3. Error State
Hata mesajları kullanıcı dostu olmalıdır.
Teknik exception veya SQL hata mesajı gösterilmemelidir.
Örnek:
"İşlem şu anda tamamlanamadı. Lütfen tekrar deneyin."
Kritik durumlarda destek referans numarası gösterilebilir.
21.4. Offline State
Offline olduğunda:
	•	Üst bar bağlantı durumu değişmeli.
	•	Kullanıcıya hangi işlemlerin yapılabileceği belirtilmeli.
	•	Bekleyen işlem sayısı gösterilmeli.
	•	Senkronizasyon başarısızsa ayrıntı sunulmalı.
21.5. Permission State
Kullanıcının yetkisi olmayan bir sayfaya erişmesi halinde:
"Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor."
Ana sayfaya dön aksiyonu bulunmalıdır.

22. Accessibility & Usability
WCAG 2.2 AA hedeflenmelidir.
Temel gereksinimler:
	•	Yeterli renk kontrastı.
	•	Klavye ile navigasyon.
	•	Görünür focus state.
	•	Form label'ları.
	•	Ekran okuyucu desteği.
	•	Anlamlı ikon açıklamaları.
	•	Sadece renge dayalı durum gösteriminden kaçınma.
POS ekranında:
	•	Büyük dokunma alanları.
	•	Yüksek kontrast.
	•	Kolay okunabilir fiyatlar.
	•	Klavye ve dokunmatik uyumu.
öncelikli olmalıdır.

23. Turkish Localization
Uygulama ilk olarak Türkiye pazarı için hazırlanacaktır.
Bütün ekranlar Türkçe olmalıdır.
Standart formatlar:
Para:
₺1.250,00
Tarih:
28.11.2026
Saat:
14:35
Telefon:
05XX XXX XX XX
Ondalık:
Türkçe sayı formatı kullanılmalıdır.
KDV:
KDV dahil / KDV hariç bilgisi açıkça belirtilmelidir.
Kullanıcıya gösterilen terimler mümkün olduğunca günlük ticari dilde olmalıdır.
Örneğin:
	•	Finance Movement yerine Para Hareketi.
	•	Inventory yerine Stok.
	•	Purchase Order yerine Satın Alma Siparişi.
	•	Reconciliation yerine Mutabakat.

24. Responsive Design Requirements
Ekran
Öncelik
Tasarım
1440 px+
Yönetim
Tam dashboard ve tablolar
1280 px
Yönetim
Daraltılabilir sidebar
1024 px
Yönetim
Kompakt tablolar
768 px
POS / Tablet
Büyük dokunma alanları
390 px
Mobil
Responsive yönetim ekranları
Önemli not:
POS ekranı landscape tablet kullanımında optimize edilmelidir.
Yönetim ekranları desktop öncelikli tasarlanmalıdır.

25. Figma Deliverables
Designer aşağıdaki çıktıları hazırlamalıdır.
25.1. Figma Structure
Önerilen sayfa organizasyonu:
	1	Cover & Overview
	2	Foundations
	3	Design System
	4	Authentication & Onboarding
	5	Dashboard
	6	Product Management
	7	Inventory
	8	POS
	9	Sales
	10	Purchasing
	11	Customers & Loyalty
	12	Finance
	13	Online Sales
	14	Reports
	15	Notifications & Approvals
	16	User & Role Management
	17	Settings
	18	Responsive Views
	19	Prototypes
25.2. Design System Deliverables
	•	Color tokens.
	•	Typography.
	•	Spacing.
	•	Shadows.
	•	Radius.
	•	Buttons.
	•	Inputs.
	•	Selects.
	•	Tables.
	•	Cards.
	•	Modals.
	•	Drawers.
	•	Dropdowns.
	•	Badges.
	•	Tabs.
	•	Pagination.
	•	Date pickers.
	•	Charts.
	•	Toasts.
	•	Empty states.
	•	Skeletons.
Bileşenler Figma Components ve Variants kullanılarak oluşturulmalıdır.
25.3. Required Screens
Öncelikli tasarlanması gereken ekranlar:
P0 — Core Experience
	1	Login.
	2	Onboarding.
	3	Dashboard.
	4	Ürün listesi.
	5	Ürün oluşturma.
	6	Ürün detay.
	7	Stok yönetimi.
	8	Stok girişi.
	9	POS satış ekranı.
	10	Ödeme ekranı.
	11	Satış tamamlandı.
	12	Satış geçmişi.
	13	İade ekranı.
	14	Kasa açılış/kapanış.
	15	Finans özeti.
P1 — Business Operations
	16	Tedarikçi listesi.
	17	Tedarikçi detay.
	18	Satın alma.
	19	Mal kabul.
	20	Alış faturası.
	21	Müşteri listesi.
	22	Müşteri detay.
	23	Sadakat programı.
	24	Hediye çekleri.
	25	Cari hesaplar.
	26	Giderler.
	27	Banka hesapları.
	28	POS mutabakatı.
P2 — Advanced Management
	29	Çek/senet.
	30	Online siparişler.
	31	Kanal yönetimi.
	32	Raporlar.
	33	Kullanıcı yönetimi.
	34	Rol yönetimi.
	35	Onay merkezi.
	36	Audit log.
	37	Ayarlar.
P0 ekranları tamamlanmadan P1 ve P2 ekranlarının yüksek detaylı tasarımına geçilmemelidir.
25.4. Prototype Requirements
Aşağıdaki akışlar interaktif prototip olarak hazırlanmalıdır:
Flow 1 — İlk kurulum
Login → Onboarding → İşletme → Mağaza → Ürün → Dashboard.
Flow 2 — Ürün oluşturma
Ürünler → Yeni Ürün → Varyant → Fiyat → Stok → Kaydet.
Flow 3 — Satış
POS → Ürün Seçimi → Sepet → Müşteri → Ödeme → Tamamlandı.
Flow 4 — İade
Satış Geçmişi → Satış Detayı → İade → Geri Ödeme → Tamamlandı.
Flow 5 — Mal kabul
Satın Alma → Mal Kabul → Ürünler → Miktar → Stok Girişi.
Flow 6 — Gider
Finans → Giderler → Yeni Gider → Hesap Seçimi → Kaydet.
Flow 7 — Sadakat
Müşteriler → Müşteri Detayı → Puan Hareketleri → Puan Kullanımı.

26. Design Quality Checklist
Tasarım teslim edilmeden önce aşağıdaki maddeler kontrol edilmelidir.
Visual Quality
	•	Bütün sayfalarda tutarlı renk sistemi.
	•	Tutarlı tipografi.
	•	Tutarlı spacing.
	•	Gereksiz gölge ve gradient kullanılmaması.
	•	Kart yoğunluğunun dengeli olması.
	•	Görsel hiyerarşinin net olması.
UX Quality
	•	Her sayfanın belirgin bir amacı olması.
	•	Önemli aksiyonların kolay bulunması.
	•	Formların anlaşılır olması.
	•	Hata mesajlarının açıklayıcı olması.
	•	Empty state tasarımlarının bulunması.
	•	Loading state tasarımlarının bulunması.
	•	Kritik işlemlerde onay akışlarının bulunması.
POS Quality
	•	Landscape tablet optimizasyonu.
	•	Büyük dokunma alanları.
	•	Sepetin sürekli görünür olması.
	•	Hızlı ürün seçimi.
	•	Parçalı ödeme desteği.
	•	Para üstü hesaplama.
	•	Offline durum göstergesi.
Responsive Quality
	•	Desktop.
	•	Laptop.
	•	Tablet.
	•	Mobile.
Accessibility
	•	WCAG 2.2 AA hedefi.
	•	Klavye navigasyonu.
	•	Kontrast.
	•	Focus state.
	•	Ekran okuyucu uyumu.

27. Scope & Design Decisions
Tasarım sürecinde aşağıdaki kararlar esas alınmalıdır.
Konu
v1 Kararı
Hedef segment
Tek mağazalı butik
Platform
Responsive Web / PWA
Yönetim
Desktop öncelikli
POS
Tablet öncelikli
Ürün varyantı
Beden + renk
Barkod
Manuel ürün girişi öncelikli, otomatik destek ileride
Resmi satış belgesi
v1 dışında
Finans para birimi
TRY
Çoklu para birimi
v1 dışında
Offline POS
Desteklenecek
Online satış
Manuel / CSV
Pazaryeri entegrasyonu
Faz 2
Veri migrasyonu
İleriki faz
Sadakat programı
v1 kapsamında
Hediye çeki
v1 kapsamında
Çek / senet
v1 kapsamında
Müşteri mobil uygulaması
Gelecek faz
Muhasebe entegrasyonu
Gelecek faz

28. Final Design Direction
Bu ürünün tasarımında temel hedef, küçük bir butik işletmesinin ihtiyaç duyduğu tüm yönetim araçlarını tek bir yerde toplarken kullanım kolaylığını kaybetmemektir.
Arayüz:
	•	Modern olmalı ama gösterişli olmamalı.
	•	Profesyonel olmalı ama kurumsal ERP kadar karmaşık görünmemeli.
	•	Bilgi yoğun olmalı ama kullanıcıyı yormamalı.
	•	Finansal açıdan güven vermeli.
	•	Satış sırasında mümkün olduğunca hızlı çalışmalı.
	•	İleride yeni modüller eklendiğinde tasarım bütünlüğünü korumalı.
Tasarımın başarı kriteri:
Bir butik sahibi, herhangi bir eğitim almadan ürününü ekleyebilmeli, stokunu görebilmeli, satışını gerçekleştirebilmeli, parasını takip edebilmeli ve işletmesinin genel durumunu anlayabilmelidir.
Bir kasiyer ise POS ekranını ilk kullanımında kolayca öğrenebilmeli ve müşterinin satış işlemini minimum adımla tamamlayabilmelidir.
Design Principle: Simple enough for daily use. Powerful enough to run a business.
