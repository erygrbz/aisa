# AISA web sitesi ve yönetim paneli

Node.js + MySQL ile yazılmış web sitesi ve yönetim paneli. Site İngilizcedir. Yönetim panelinin dili Türkçe ve İngilizce arasında değiştirilebilir. Sitedeki her yazı, görsel, liste ve iletişim bilgisi panelden düzenlenebilir.

---

## 1. Gereksinimler

| | |
|---|---|
| Node.js | **22.12 veya üstü**. cPanel → *Setup Node.js App* ekranında 22.x seçin. |
| Veritabanı | MySQL 5.7+ veya MariaDB 10.3+ |
| Disk | Uygulama yaklaşık 30 MB yer tutar. Yüklenen görseller ve videolar bunun üzerine eklenir. |

---

## 2. cPanel'e kurulum (adım adım)

### 2.1 Veritabanını oluşturun
1. cPanel → **MySQL® Databases** ekranına girin.
2. Yeni bir veritabanı oluşturun (ör. `kullanici_aisa`).
3. Yeni bir kullanıcı oluşturun ve güçlü bir şifre verin.
4. **Add User To Database** ile kullanıcıyı veritabanına ekleyin ve **ALL PRIVILEGES** verin.

Tabloları elle oluşturmanıza gerek yok. Uygulama ilk açılışta tabloları kurar ve örnek içeriği yükler.

### 2.2 Dosyaları yükleyin
1. cPanel → **File Manager**'ı açın.
2. Ana dizinde (`/home/kullanici/`) **`public_html` dışında** bir klasör oluşturun, ör. `aisa-app`.
   > Önemli: Klasör `public_html` içinde olmamalı. Gelen CV'ler `private_uploads` klasöründe saklanır ve dışarıdan erişilmemeleri gerekir.
3. `aisa-app.zip` dosyasını bu klasöre yükleyin ve **Extract** ile açın.

### 2.3 `.env` dosyasını hazırlayın
1. `.env.example` dosyasını kopyalayın ve kopyanın adını **`.env`** yapın.
2. Dosyayı açıp aşağıdaki alanları doldurun:

```
DB_HOST=localhost
DB_NAME=kullanici_aisa
DB_USER=kullanici_aisa
DB_PASS=veritabanı-şifresi
SESSION_SECRET=en-az-32-karakterlik-rastgele-bir-metin
SETUP_KEY=ilk-kurulumda-isteyecegimiz-anahtar
SITE_URL=https://www.aisa.k12.tr
```

### 2.4 Node.js uygulamasını oluşturun
1. cPanel → **Setup Node.js App** → **Create Application** adımına gidin.
2. Ayarları şöyle yapın:
   - **Node.js version:** 22.x
   - **Application mode:** Production
   - **Application root:** `aisa-app`
   - **Application URL:** alan adınız, ör. `aisa.k12.tr`
   - **Application startup file:** `app.js`
3. **Create** düğmesine basın.
4. Açılan sayfada **Run NPM Install** düğmesine basın. Bu, gerekli paketleri kurar ve 1–2 dakika sürer.
5. **Restart** düğmesine basın.

### 2.5 İlk yöneticiyi oluşturun
1. Tarayıcıda `https://alanadiniz/admin` adresini açın.
2. **İlk kurulum** ekranı gelir. `.env` dosyasındaki `SETUP_KEY` değerini, adınızı, e-postanızı ve bir şifre (en az 8 karakter) girin.
3. Bu ekran yalnızca bir kez görünür. Diğer kullanıcıları sonradan **Kullanıcılar** bölümünden eklersiniz.

Terminal erişiminiz varsa yönetici hesabını komutla da oluşturabilirsiniz:
```
npm run create-admin -- eposta@okul.k12.tr "GüçlüŞifre123" "Ad Soyad"
```
Aynı komut, unutulan bir yönetici şifresini sıfırlamak için de kullanılabilir.

### 2.6 HTTPS
cPanel → **SSL/TLS Status** ekranından AutoSSL'in açık olduğundan emin olun. Oturum çerezleri HTTPS'te otomatik olarak güvenli moda geçer.

---

## 3. Yönetim paneli

Panele `https://alanadiniz/admin` adresinden girilir. Sağ üstteki **TR / EN** düğmesi panelin dilini değiştirir.

| Bölüm | Ne yapılır |
|---|---|
| **Panel** | Yeni başvurular, mesajlar, yaklaşan etkinlikler ve hızlı bağlantılar burada görünür. |
| **Gelen kutusu** | Online başvurular, iletişim mesajları, CV'li iş başvuruları ve bülten aboneleri buraya düşer. Her kaydın durumu değiştirilebilir, iç not eklenebilir, CV indirilebilir ve liste Excel/CSV olarak alınabilir. |
| **Sayfalar** | Ana sayfa, Okulumuz, Akademik, Haberler, Etkinlikler, Başvuru, Veliler, Galeri, İletişim ve Kariyer sayfalarının tüm yazıları, görselleri ve listeleri. |
| **Kademeler** | Dört kademenin adı, rengi, harfi, sayfa içeriğinin tamamı, mega menü bağlantıları ve başvuru formundaki sınıf listesi. |
| **Ana sayfa slider** | Slaytları ekleyin, sıralayın ve görsel ya da video bağlayın. |
| **Haberler** | Zengin metin editörüyle haber yazılır. Taslak olarak saklanabilir, manşete alınabilir ve fotoğraf galerisi eklenebilir. |
| **Duyuru panosu** | Ana sayfadaki veli duyuruları. Tarihi geçen duyurular otomatik olarak gizlenir. |
| **Etkinlik takvimi** | Etkinlikler. Takvim beslemesi `/events.ics` adresinde otomatik oluşur, veliler Google ya da Apple takvimine abone olabilir. |
| **Veli videoları** | Ana sayfadaki "In their own words" kartları. YouTube linki (normal veya Shorts) yapıştırmak yeterli: kapak otomatik YouTube'dan gelir, video sayfa içinde açılır. Vimeo veya mp4 de olur. 1–4 kart varsa oklar gizlenir ve kartlar tam genişlikte dizilir. (v1.14 kurulurken, hiç dokunulmamış 4.–6. örnek kartlar otomatik silinir.) |
| **İş ilanları** | Kariyer sayfasındaki ilanlar. |
| **Fotoğraf albümleri** | Albüm başına birden çok görsel tek seferde yüklenebilir. |
| **Yasal sayfalar** | KVKK aydınlatma metni ve çerez politikası. |
| **Medya** | Yüklenen tüm görsel, PDF ve videolar. |
| **Ayarlar** | Logo, iletişim bilgileri, sosyal medya, üst menü, footer ve e-posta bildirimleri (SMTP). |
| **Kullanıcılar** | Yönetici ve editör hesapları. Editörler kullanıcıları ve e-posta ayarlarını göremez. |

### Başlık yazma kuralı
Tasarımdaki italik vurgu için kelimeyi yıldız içine alın:
`Every letter, *a level*` → Every letter, *a level*.
Başlıkta yeni satıra geçmek için **Enter** tuşuna basın.

### Görseller
Bir görsel yüklenmediğinde sitede tasarımın renkli yer tutucusu görünür. Görsel yüklendiğinde yer tutucunun yerini alır. Önerilen boyut uzun kenarda 1600–2400 px'tir, biçim olarak JPG veya WEBP kullanın.

### E-posta bildirimleri
**Ayarlar → E-posta bildirimleri** ekranında okulun e-posta hesabının SMTP bilgilerini girin ve her form için alıcı adreslerini yazın. **Test e-postası gönder** düğmesiyle ayarları deneyin. SMTP girilmese de gelen kayıtlar panele düşer.

---

## 4. Yeni modüller (v1.8 – v1.12)

### 4.1 Yapay zeka asistanı
- **Panel → Yapay zeka ayarları:** Claude (console.anthropic.com → API Keys) ve/veya ChatGPT (platform.openai.com → API Keys) anahtarlarını girin, kaydedin. **Genel bakış → Bağlantı & test** sekmesinde "Bağlantıyı test et" ✓ OK göstermeli. Test model adında hata verirse sağlayıcının güncel model adını model alanına yazın.
- Asistan ziyaretçi hangi dilde yazarsa o dilde cevap verir. Bilmediği soruları **Tüm mesajlar → Öğretilecek** listesinde toplar; "Öğret" ile doğru bilgiyi yazarsınız.
- **WhatsApp canlı görüşme:** ayarlara WhatsApp numarasını yazınca asistanın içinde "WhatsApp'tan canlı devam et" butonu çıkar. Kaç kişinin tıkladığı Genel bakış'taki WhatsApp kartında görünür.
- Token fiyatlarını girerseniz panel tahmini maliyeti gösterir.

### 4.2 CRM (başvurular)
- **Mail sunucusu (SMTP)** ayarını doldurun — yoksa hiçbir mail gitmez.
- **CRM ve mail ayarları:** bilgi maili alacak kişileri, "site adresi"ni (`https://alanadiniz`) ve veliye giden mailin metinlerini girin.
- Başvurular aşamalarla takip edilir, notlar eklenir, Excel olarak indirilir.

### 4.3 Kullanıcılar ve yetkiler
- **Yönetici** her şeyi görür. **Kullanıcı** yalnızca profilinde işaretlenen bölümleri görür (CRM, Excel indirme, gelen kutusu, iş başvuruları/CV, yapay zeka, her sayfa, her içerik türü, medya, ayarlar). "Kabul ofisi" ve "İçerik editörü" hazır seçimleri vardır. Değişiklik anında geçerli olur.

### 4.4 Landing sayfaları (reklamlar için)
- **Panel → Landing page → Landing sayfaları.** Hazır gelen üç sayfa: `/invitetr`, `/inviteru`, `/inviteuk` (kampüs ziyareti davetiyesi). Siteden link verilmez, arama motorlarına kapalıdır.
- Yeni dil için: sayfanın yanındaki **Kopyala** → sağdaki **Adres (URL)**'yi değiştirin (ör. `invitede`) → **Sayfanın dili**ni seçin → metinleri çevirin → **Yayında** yapıp kaydedin.
- Gelen ziyaret talepleri **CRM → Başvurular**'a "Landing" kaynağıyla düşer; bilgi maili ekibe gider. Listede "Tüm kaynaklar" filtresiyle ayırabilirsiniz.
- Sayfada **Reklam linki oluşturucu** vardır; reklamlarda bu linki kullanırsanız hangi reklamın talep getirdiği CRM'de görünür. "Reklam takibi" sekmesine Meta Pixel ve Google etiketi girilebilir.

## 5. Bakım

- **Yedek:** cPanel → **Backup** ekranından veritabanının ve `aisa-app/uploads` ile `aisa-app/private_uploads` klasörlerinin düzenli yedeğini alın.
- **Güncelleme:** Güncelleme zip'ini `app.js`'in bulunduğu klasöre açın (üzerine yazın) ve **Restart**'a basın. `package.json`'daki paketler değişmediyse **Run NPM Install** gerekmez (v1.2 – v1.12 arasında paket değişmedi). Veritabanı değişiklikleri açılışta otomatik yapılır.
- **Hata kaydı:** Setup Node.js App ekranında uygulamanın log dosyası görünür. Ayrıca `aisa-app/stderr.log` dosyasına bakabilirsiniz.

## 6. Klasör yapısı

```
app.js               başlangıç dosyası
schema/index.js      paneldeki tüm alanların tanımı (yeni alan buraya eklenir)
seed/                ilk kurulumdaki örnek içerik
routes/              site, form ve panel rotaları
views/               sayfa şablonları (EJS)
public/              CSS, JS, yazı tipleri, logo
uploads/             panelden yüklenen dosyalar (site üzerinden erişilir)
private_uploads/     gelen CV'ler (yalnızca panelden indirilebilir)
lib/ai.js            yapay zeka (Claude / ChatGPT, öğretilen bilgiler, kayıtlar)
lib/crm.js           CRM aşamaları ve iki mail tasarımı
lib/perms.js         kullanıcı yetkileri
lib/xlsx.js          Excel (.xlsx) dışa aktarma (ek paket gerektirmez)
views/landing.ejs    reklam landing sayfası (public/css/landing.css, public/js/landing.js, seed/landings.js)
```
