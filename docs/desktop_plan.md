# Masaüstü (çevrimdışı, kapalı sistem) sürüm — inceleme

Tarih: 13.12.2026. Durum: Aşama 1 kodu `masaustu-surum` dalında, Mac'te denendi; Windows'ta henüz denenmedi.

## Sonuç

Yapılabilir ve veritabanını ya da iş kurallarını yeniden yazmak gerekmez. Backend bugün de gömülü PostgreSQL'i
kalıcı bir veri klasörüyle başlatıyor. Aynı uygulama, işletmenin bilgisayarına Java ve veritabanıyla birlikte
tek bir Windows kurulum dosyası olarak verilebilir.

```
ButikKurulum.exe
 ├─ küçültülmüş Java çalışma ortamı (jlink/jpackage)
 ├─ Spring Boot uygulaması + React arayüzü (jar içinde)
 └─ PostgreSQL 18 Windows ikilileri
Çalışınca:  http://127.0.0.1:<port>  → uygulama penceresi
Veri:       C:\ProgramData\Butik\  (veritabanı, anahtar, yedekler)
```

## Seçenekler

| Seçenek | İş | Değerlendirme |
| --- | --- | --- |
| **A. jpackage + Edge "uygulama modu" penceresi** | Küçük | **Öneri.** Mevcut yığın aynen kalır, ek dil/araç yok |
| B. Electron veya Tauri kabuğu + Java süreci | Orta | Daha "gerçek" masaüstü hissi (sessiz yazdırma, tepsi simgesi). Gerekirse A'nın üstüne sonradan eklenir |
| C. SQLite'a geçiş / yeniden yazım | Çok büyük | Önerilmez: RLS, JSONB ve PostgreSQL'e özel SQL kaybolur, iki kod tabanı oluşur |

## Gereken değişiklikler

### Çalışması için şart

1. **Arayüzü jar'a koymak.** Bugün arayüzü Cloudflare sunuyor. `frontend/dist` jar'ın statik klasörüne kopyalanmalı,
   `/products` gibi adresler `index.html`'e yönlenmeli.
2. **İnternet bağımlılığı: fontlar.** `frontend/index.html` Inter ve Material Symbols'u Google'dan çekiyor.
   İnternetsiz açılışta simgeler yerine "print", "chat" gibi yazılar görünür. Fontlar projeye gömülmeli.
3. **Windows PostgreSQL ikilileri.** `pom.xml`'de yalnızca macOS ve Linux var;
   `embedded-postgres-binaries-windows-amd64` eklenmeli.
4. **`desktop` profili.** Demo verisi kapalı (bugün varsayılan **açık**), giriş ekranındaki demo hesap kutusu gizli,
   veri klasörü `ProgramData` altında, sunucu yalnızca `127.0.0.1`'i dinler.
5. **Başlatıcı.** Tek kopya çalışsın, boş port bulsun (bugün 8080 ve 54329 sabit), hazır olunca pencereyi açsın,
   düzgün kapansın.
6. **Paketleme.** `jpackage` başka işletim sistemi için derleyemez: GitHub Actions'a bir Windows işi eklenir.
   `.exe` kurulum dosyası için WiX gerekir.

### Güvenlik

- JWT anahtarı her kurulumda rastgele üretilmeli (bugünkü geliştirme anahtarı herkeste aynı olur).
- Veritabanı şifreleri kodda sabit (`postgres`, `butik_app`) ve gömülü PostgreSQL büyük olasılıkla yerel
  bağlantılarda şifre sormuyor (doğrulanmalı). Kurulumda rastgele şifre ve `scram-sha-256` ayarlanmalı.
- Bilgisayarda yönetici olan biri veriye her durumda erişebilir; disk şifreleme (BitLocker) önerilir.

### Yedekleme (en büyük ürün riski)

Veri tek bilgisayarda durur: disk bozulursa işletmenin tüm kayıtları gider. v1'de şunlar olmalı:

- Her gün ve her kapanışta otomatik yedek, son N yedeğin saklanması, USB/ikinci diske kopya.
- Arayüzden "Yedek al" ve "Yedekten dön".
- Pakette yalnızca `initdb`, `pg_ctl`, `postgres` var; `pg_dump` **yok**. Ya PostgreSQL'in resmi Windows
  paketinden `pg_dump`/`pg_restore` eklenir ya da veritabanı durdurulup klasör kopyalanır. Öneri: `pg_dump`.

### Sürüm yükseltme

Dağıtım aşağıdaki "Güncelleme" akışıyla yapılır. Şema Flyway ile açılışta kendiliğinden güncellenir;
güncellemeden önce otomatik yedek alınmalı. PostgreSQL ana sürümü (18) sabit tutulmalı, yükseltmesi ayrı iştir.

## Windows'ta denenmesi gerekenler

- Kullanıcı adında Türkçe karakter (`C:\Users\Şükrü`): `initdb` sorun çıkarabilir; `ProgramData` bunun için.
- Türkçe Windows'ta büyük/küçük harf: `SaleService.java:338` aramada `toLowerCase()` yerel ayara bağlı
  ("I" → "ı"). `Locale` açıkça verilmeli ya da JVM yerel ayarı sabitlenmeli.
- `current_date` ve `LocalDate.now()` bilgisayarın saat dilimini kullanıyor; saati yanlış bir bilgisayarda valör
  ve rapor tarihleri kayar.
- Antivirüs ve SmartScreen: imzasız kurulum dosyası uyarı verir. Kod imzalama sertifikası alınmalı.
- Elektrik kesintisi sonrası yeniden açılış.
- Fiş yazdırma (`window.print()`) termal yazıcıda.
- "WhatsApp ile gönder" internet ister; çevrimdışıyken gizlenmeli.
- Kurulum boyutu: bugünkü jar 219 MB (üç platformun PostgreSQL'i içinde). Yalnız Windows ikilisiyle küçülür.

## Kararlar

| Konu | Karar (13.12.2026) |
| --- | --- |
| Cihaz sayısı | İlk sürümde tek bilgisayar |
| İnternet | Uygulama internetsiz tam çalışır. Veri bağlantı varken buluta aktarılır ve web'de salt okunur görünür; web'den işlem yapılmaz |
| Lisans | Kopyalamaya karşı lisans koruması olacak |
| Güncelleme | İnternetten yayınlanacak ve yüklenebilecek |

## Bulut aktarımı (karar: veri bulutta da görünecek)

Yön tek: **dükkândaki PC yazar, bulut yalnız gösterir.** Bağlantı yokken PC çalışmaya devam eder, bağlanınca biriken
değişiklikler gönderilir. Web'de son aktarılan veri, "son güncelleme: …" bilgisiyle görünür. Web'den işlem yapılamaz.

- **Değişiklik yakalama:** yerel veritabanında tetikleyiciyle bir giden kutusu (outbox) tablosu. Uygulama kodu
  değişmeden her ekleme ve güncelleme yakalanır.
- **Gönderim:** arka plan işi satırları sırayla ve işlem bütünlüğünü bozmadan HTTPS ile yollar; bulut UUID'ye göre
  "ekle ya da güncelle" yapar, aynı paket iki kez gelse de sonuç değişmez.
- **Şemaya uygunluk:** kimlikler UUID, kodda `DELETE` yok, defterler yalnız ekleniyor; bu aktarımı kolaylaştırır.
  `stock_balances` ve `doc_sequences` bileşik anahtarlı, ayrıca ele alınmalı. Buluttaki uygulama rolü defterlerde
  güncelleme yapamaz; aktarım yalnız ekleme yapmalı.
- **Sürüm farkı:** bulut her zaman yeni şemada olur ve eski masaüstü sürümünün paketlerini kabul etmelidir.
- **Kimlik:** işletme kimliği ve cihaz anahtarı lisans aktivasyonunda verilir. E-posta bulutta benzersiz olduğundan
  aktivasyonda kontrol edilir. Kasa PIN'leri gönderilmez.
- **Salt okunur:** masaüstü işletmelerine bulutta yazma istekleri sunucu tarafında reddedilir.
- **Kişisel veri:** veri buluta çıktığı için KVKK aydınlatma ve sözleşme metni gerekir.

**Önkoşul:** bugünkü bulut kurulumu kalıcı değil. Container'daki gömülü PostgreSQL uyuyunca sıfırlanıyor. Aktarımdan
önce buluta kalıcı, yedekli bir PostgreSQL bağlanmalı (`frontend/wrangler.jsonc` → `BACKEND_URL` veya
`SPRING_DATASOURCE_URL`).

## Lisans

- Kurulum bir makine kimliği üretir; sunucumuz özel anahtarla **imzalı bir lisans dosyası** verir, uygulama gömülü
  açık anahtarla çevrimdışı doğrular.
- İnterneti olmayan işletme için aktivasyon dosya/kodla (telefondan) yapılabilir.
- Lisans bitse bile veri okunabilir ve yedeklenebilir kalmalı.
- Java kodu geri derlenebilir: bu koruma sıradan kopyalamayı engeller, kararlı bir saldırganı değil.
- Açık: tek seferlik mi, süreli abonelik mi? Abonelikte çevrimdışı tolerans süresi ve saat geri alma kontrolü gerekir.

## Güncelleme

- Uygulama internet varken imzalı sürüm bildirimini kontrol eder (ör. Cloudflare R2), kullanıcı onaylayınca indirir.
- İmza doğrulanır → otomatik yedek → kurulum → Flyway şema güncellemesi. Başarısızsa eski sürüm ve yedek geri gelir.
- Satış sırasında güncelleme yapılmaz. İnternetsiz işletme aynı kurulum dosyasını USB ile kurabilir.

Lisans ve güncelleme için küçük bir merkez servis gerekir (işletme, lisans, sürüm kayıtları).

## Aşama 1'de yapılanlar

Arayüz ve fontlar jar'a gömüldü, `desktop` açılışı (rastgele anahtar ve şifreler, `scram-sha-256`, yalnız
`127.0.0.1`, tek kopya, sahipsiz kalan PostgreSQL'i kapatma, tepsi simgesi), Windows paketleme işi.

İncelemede sonradan görülen: gömülü PostgreSQL kütüphanesi varsayılan olarak `fsync`'i kapatıyor; masaüstünde
açıldı, yoksa elektrik kesintisinde veritabanı bozulabilirdi.

Windows derlemesinde görülen: PostgreSQL, yolunda Türkçe karakter olan klasörden çalışmıyor (`initdb`: "invalid
binary"). Veri `C:\ProgramData\Butik` altında olduğu için kullanıcı adından etkilenmez.

Bilinen sınırlar: veri klasörü kurulumu ilk açan Windows kullanıcısına aittir (ikinci kullanıcı hesabından
açılmayabilir); yedekleme henüz yok (Aşama 2).

## Aşamalar

| Aşama | İçerik | Biter demek |
| --- | --- | --- |
| 1. Deneme | Gömülü arayüz, fontlar, Windows ikilisi, `desktop` profili, CI'da jpackage | İnterneti kapalı bir Windows'ta kurulup satış yapılıyor |
| 2. Kullanılabilir | Başlatıcı, rastgele anahtar/şifreler, yedekle/geri dön, güncelleme | Yeniden başlatma, güncelleme ve yedekten dönüş veri kaybetmiyor |
| 3. Dağıtım | Kod imzalama, lisans servisi, internetten güncelleme, kurulum kılavuzu, pilot işletme | Pilot dükkânda bir hafta sorunsuz |
| 4. Bulut | Kalıcı bulut veritabanı, aktarım, salt okunur web | Günlerce çevrimdışı kalan dükkân bağlanınca web rakamları PC ile birebir aynı |

Aşama 1'in asıl amacı Windows risklerini erken görmektir; süre tahmini ondan sonra daha sağlıklı yapılır.
