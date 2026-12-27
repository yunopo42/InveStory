# Oyun tasarımı: adalar, karakter ve kolay kayıt

**Durum: kabul edildi, çoğu yapıldı.** Karakter, cümleyle kayıt, dört ada, yeni kategoriler, yaklaşan ödeme, Posta Kulesi, ekstre ve mail çalışıyor. Fiş fotoğrafı ve yapay zekâ ile okuma henüz yok. Mail için gereken hesapların kurulumu [ayrı belgededir](MAIL_SETUP.md). Bugün çalışan kurallar `src/engine/README.md` içindedir. Yapım sırası [yol haritasındadır](PRODUCT_ROADMAP.md).

## Oyun tek cümlede

Karakterin köyde senin gününü yaşar: sen harcadıkça o binaya uğrar ve bina yıpranır, sen biriktirdikçe Ejderha Adası büyür, hayatına yeni bir şey girince haritada yeni bir ada açılır.

Üç rol birbirine karışmaz:

| Kim | Ne anlatır |
|---|---|
| Karakter | Seni. Ne yaptığını gösterir, para hakkında konuşmaz |
| Ejderha | Danışmanını. Durumu yorumlar, suçlamaz |
| Binalar | Parayı. Seviyeleri yalnızca kayıtlardan hesaplanır |

## Adalar

| Ada | Haritadaki yeri | Ne zaman açık | Binalar |
|---|---|---|---|
| Ana Köy | Orta | Her zaman | Kale, Ev, Pazar, Han, Ahır, Atölye, Şenlik Çadırı, Çiftlik, **Şifahane**, **Terzi**, **Posta Kulesi** |
| Ejderha Adası | Karlı Zirve | Her zaman | Banka, Ejderha Mağarası, Hazine |
| Araba Adası | Fener Adası | Kullanıcı "araba aldım" deyince | **Yakıt Kuyusu**, **Tamirhane**, **Mühür Evi**, **Köprü Kapısı** |
| Aile Adası | Kadim Orman | Kullanıcı açınca | **Oyun Evi**, **Küçük Okul**, **Büyükler Evi**, **Hediye Dükkânı** |

Kalın yazılanlar yeni binadır. Kristal Kayalıklar ve Kayıp Tapınak sonraki fikirler için bulut altında kalır.

### Ana Köy'de ne kalır

Kural: herkesin her dönem yaptığı harcama Ana Köy'dedir. Yalnızca bazılarının hayatında olan harcama kendi adasındadır.

Banka, Hazine ve Mağara taşınınca üç arsa boşalır. Yerlerine gelenlerin üçünün de paradaki karşılığı vardır:

- **Şifahane:** sağlık harcaması (eczane, muayene).
- **Terzi:** giyim ve internet alışverişi.
- **Posta Kulesi:** onay bekleyen kayıtlar. Harcama binası değildir, seviyesi yoktur.

Sağlık ve giyim bugün "Diğer"e düşüyor. Mail ve ekstre okunmaya başlayınca "Diğer" hızla şişer, bu yüzden iki kategori ondan önce eklenmelidir.

### Araba Adası

| Bina | Harcama |
|---|---|
| Yakıt Kuyusu | Benzin, dizel, LPG, elektrik |
| Tamirhane | Bakım, lastik, muayene, yıkama |
| Mühür Evi | Sigorta, kasko, vergi |
| Köprü Kapısı | Otopark, köprü ve otoyol |

- Ada açıkken Ahır yalnızca toplu taşıma, taksi ve bileti gösterir. Ada kapalıyken araba giderleri de Ulaşım'da kalır.
- Ada açılınca eski kayıtlar kendiliğinden taşınmaz. Kullanıcı isterse taşır.
- Uygulama aynı dönemde üç yakıt kaydı görürse adayı bir kez önerir, kendisi açmaz.

### Aile Adası

| Bina | Harcama |
|---|---|
| Oyun Evi | Çocuk: mama, oyuncak |
| Küçük Okul | Kreş ve okul ücreti |
| Büyükler Evi | Aileye verilen destek, harçlık |
| Hediye Dükkânı | Hediye ve özel günler |

Ada kapalıyken okul giderleri Eğitim'e, diğerleri "Diğer"e yazılır.

### Ada kuralları

- Ada seviye ya da para ile açılmaz, hayattaki değişiklikle açılır. Kilitli ödül değildir.
- Açılırken bulutlar dağılır, karakter kayıkla geçer ve yalnızca o adanın bütçeleri sorulur.
- "Arabamı sattım" denince ada yeniden bulut altına girer. Kayıtlar silinmez, geçmiş dönemlerde görünür.
- Kalenin ortalamasına yalnızca açık adaların bütçesi olan binaları girer.

### Yılda bir gelen büyük ödemeler

Kasko ve vergi yılda bir iki kez gelir. Dönemlik bütçeyle ölçülürse o dönem bina haksız yere yıkılır. Çözüm **yaklaşan ödeme**:

1. Kullanıcı tutarı ve tarihi yazar: "Kasko, 12.000 TL, 6 dönem sonra".
2. Uygulama her dönem ne kadar ayırması gerektiğini söyler: 2.000 TL. Para, bugünkü hedefe para ayırma gibi hesapta durur.
3. Ödeme günü, bu iş için ayrılmış para o dönemin bütçesine eklenir. Hazırlıklı ödeme binayı yıpratmaz.

### Adalar arasında geçiş

Harita bugünkü gibi kalır. Tek parmakla sürüklemek zaten haritayı gezdirdiği için kaydırma iki yerde çalışır:

- **Ada şeridi:** ekranın altında açık adaların adları. Şerit kaydırılınca ya da ada adına dokununca kamera o adaya uçar. Klavye ve ekran okuyucu da bunu kullanır.
- **Hızlı kaydırma:** bir adaya odaklanmışken yana hızlı kaydırmak sonraki adaya geçirir. Yavaş sürüklemek haritayı gezdirir.

Sıra: Ana Köy, Ejderha Adası, sonra açılış sırasıyla diğerleri. Kapalı adalar yalnızca haritada görünür.

## Karakter

- Uygulama ilk açılışta karakteri sorar, köy seçilen karakterle açılır. Köyde aynı anda yalnızca o yaşar. Sağ üstteki düğmeden istendiği zaman değişir. Seçim yalnızca görünüştür, hiçbir hesabı etkilemez.
- **Ev'de yaşar.** Ev binası zaten kira ve faturanın karşılığı olduğu için ayrı bir süs ev yapılmaz. Karakter evin önünde durur, arada el sallar; gece evin ışığı yanar.
- Karakter ejderhanın yerine geçmez. Ejderha bugün mağaranın dağında duruyor; mağara taşınınca köyü korumaya devam etsin diye nöbet yeri Kale'nin kulesi olur. İni Ejderha Adası'ndadır, yatırım yapılınca oraya uçar.
- Ejderha arada yuvasından kalkıp köyün üstünde bir tur atar. Ne sıklıkta uçtuğu ruh hâline bağlıdır; yorgunken uçmaz.

| Kayıt | Karakter ne yapar |
|---|---|
| Market | Pazar'a gider, elinde sepetle eve döner |
| Restoran | Han'da oturup yemek yer |
| Eğlence | Şenlik Çadırı'nda gösteri izler |
| Eğitim | Atölye'de kitap okur |
| Ulaşım | Ahır'a yürür, eve at sırtında döner |
| Sağlık, giyim | Şifahane'ye ya da Terzi'ye uğrar |
| Ev | Evde kalır, el sallar |
| Araba, aile | Kayıkla o adaya geçer |
| Gelir | Çiftlikten Banka'ya kese taşır. Banka taşınınca iskeleye bırakır, kayık Ejderha Adası'na gider |

- **Dokununca** kameraya döner, zıplar, döner ya da el sallar ve bir cümle söyler. Cümleler kayıtlardan gelir: onay bekleyenler, dönemin en çok harcananı, serbest para, dönemin kalan günü.
- **Yola ya da iskeleye dokununca** oraya yürür ve orada kalır. Başka açık adadaysa kayıkla geçer. Yeni bir harcama girilince o binaya uğrar, sonra evine döner. Dokunulan yer yol değilse yerinden kıpırdamaz.
- Kısa sürede çok kayıt girilirse en fazla üç uğrama oynar.
- Ekstreden gelen eski kayıtlar tek tek oynamaz. Posta Kulesi'nden tek bir kutlama çıkar.
- Harcama hiçbir zaman karakteri üzgün ya da cezalı göstermez.
- Hareket azaltılmışsa karakter yürümeden binanın önünde belirir.

### Karakterlerin çizimi

Beş karakteri Rana çizdi: Buz Patencisi, Mucit, Doğa Gezgini, Coşkulu Taraftar, Şehir Gezgini. İki hâlleri vardır:

- **Seçim ekranı ve düğme:** `tools/models/avatars.py` ile üretilen hareketli resimler, `assets/images/avatars` içinde.
- **Köy:** `tools/models/walkers.py` ile üretilen küçük modeller, `assets/models/character_<id>.glb`. Elinde taşıdıkları ve bindiği at `held.glb` içindedir.

Yeni karakter eklenirken ikisi de çizilir.

## Kolay kayıt

Bütün yollar aynı kapıdan geçer:

```
Cümle ya da ses ─┐
Fiş fotoğrafı ───┼→ taslak → kullanıcı onaylar → kayıt → köy
Ekstre dosyası ──┤
Mail ────────────┘
```

- **Taslak para değildir.** Onaylanana kadar bakiyeyi, bütçeyi ve binaları değiştirmez.
- Cümle ve fiş, doldurulmuş gider formunu hemen açar. Mail ve ekstre taslakları Posta Kulesi'nde toplanır, tek dokunuşla topluca onaylanır.
- Emin olunmayan alan işaretlenir. Okunamayan tutar tahmin edilmez, boş bırakılır.
- Elle giriş her zaman çalışır. İnternet ya da yapay zekâ olmasa da uygulama eksiksiz kullanılır.

### Cümle ve ses

"Dün markette 250 lira harcadım" cümlesinden tutar, gün ve kategori çıkar.

- İlk sürüm yapay zekâ kullanmaz: cümleyi telefondaki küçük bir kural seti okur. Ücretsizdir, internetsiz çalışır, veri dışarı çıkmaz.
- Ses için önce telefon klavyesindeki mikrofon tuşu yeter; izin ve yeni paket gerekmez.
- Uygulamanın kendi mikrofon düğmesi `expo-speech-recognition` gibi bir paket ister. Bu paket Expo Go'da çalışmaz, uygulamanın kendi derlemesi gerekir.
- Claude'un belgelerinde yalnızca yazı, görsel ve PDF girişi bulduk. Ses bu yüzden önce yazıya çevrilir.

### Fiş

Fotoğraf sunucuya gider; Claude işyerini, tarihi, toplamı ve kategori tahminini döndürür. Fotoğraf saklanmaz.

### Ekstre

Ekstrenin görevi yalnızca eksikleri tamamlamaktır. Köy her gün eldeki kayıtlarla çalışır, ekstreyi beklemez.

1. Kullanıcı ekstre dosyasını seçer ya da mail ile gelir.
2. Satırlar telefonda, yapay zekâ olmadan okunur. Toplamları ekstrede yazan toplamı tutmuyorsa "eksik okunmuş olabilir" denir.
3. Her satır mevcut kayıtlarla karşılaştırılır: tutar aynı, tarih en fazla 3 gün farklı. Bir kayıt yalnızca bir satırla eşleşir.

| Sonuç | Ne olur |
|---|---|
| Tek eşleşme | "Zaten kayıtlı", taslak açılmaz |
| Birden fazla aday, ya da taksitli alışveriş tek kayıt olarak yazılmış | Kullanıcıya sorulur |
| Eşleşme yok | Eksik harcama, taslak olur |

Eski bir döneme eklenen kayıt o dönemin geçmişini düzeltir. Bunun için yeni kod gerekmez, geçmiş zaten kayıtlardan hesaplanıyor.

Gider olmayan satırlar:

| Satır | Nasıl sayılır |
|---|---|
| Kart borcu ödemesi | Transfer. Gider sayılırsa aynı para iki kez düşer |
| İade | Kategorinin harcamasını azaltır, gelir sayılmaz |
| Taksit | Her dönem yalnızca o dönemin taksidi gider olur |
| Nakit çekme | Nakit hesabına transfer |

Bunlar için hesap türlerine **kredi kartı** eklendi: harcadıkça eksiye iner, borcu ödeyince sıfıra döner. Kart hesabı yoksa ilk onayda, ekstredeki önceki borçla açılır.

Parolalı PDF okunamaz. Bankanın ekstresi parolalıysa kullanıcı parolasız kopyasını ya da satırların yazısını verir. Uygulama parola istemez ve saklamaz. Ekipteki herkes kendi bankasının ekstresiyle bunu denemelidir.

### Mail

| Yol | Artısı | Eksisi |
|---|---|---|
| **Yönlendirme adresi (öneri)** | Posta kutusuna erişim istemez. Gmail, Outlook ve diğerlerinde çalışır | Kullanıcı bir kez yönlendirme kuralı kurar |
| Gmail ile bağlanma | Kurulumu tek düğme | Gmail okuma izni Google'da "kısıtlı". Yayın için Google onayı, mailler sunucudan geçerse her yıl güvenlik denetimi de gerekir |

Yönlendirme adresinde kullanıcı, uygulamanın verdiği kişisel adrese yalnızca banka ve alışveriş maillerini gönderen bir kural kurar. Uygulama diğer mailleri hiç görmez. Yapılan yol budur; kurulumu [ayrı belgede](MAIL_SETUP.md).

Gmail bağlantısı onay almadan yalnızca elle eklenen deneme kullanıcılarıyla çalışır ve izin 7 günde bir yenilenir. Ekip içi deneme için yeterlidir, ürün için değildir.

Alışveriş maili ile ekstredeki aynı harcama yukarıdaki eşleştirmeyle tek kayıt olur.

### Yapay zekâ nasıl kullanılır

- **Önce kural, sonra yapay zekâ.** Kullanıcı bir işyerini onaylayınca kategorisi hatırlanır. Sonraki sefer yapay zekâya sorulmaz; kullanım arttıkça maliyet düşer.
- **Anahtar yalnızca sunucuda durur.** Repo herkese açıktır ve uygulamanın içine konan anahtar okunabilir. İstekler Supabase üzerindeki bir fonksiyondan geçer, bu yüzden önce giriş ve veritabanı gerekir.
- **Kullanıcı başına günlük sınır** vardır, tek kişi faturayı şişiremez.
- **Mail ve fişteki yazı komut değildir.** Model yalnızca belirli alanları döndürebilir, kayıt ekleyemez ve silemez. Son söz kullanıcınındır.

Yaklaşık maliyet, ABD doları sentiyle. Belgelerdeki fiyat ve sınırlardan hesaplandı, gerçek fişle ölçülmedi:

| İş | Claude Opus 5.6 | Claude Haiku 5.5 |
|---|---|---|
| Bir fiş | 2-4 sent | 0,1 sent civarı |
| 4 sayfalık ekstre | 15 sent civarı | 1 sentten az |

Öneri: Opus 5.6 ile başlanır, aynı 30 gerçek fiş ve 3 ekstre Haiku 5.5 ile de okutulur. Doğruluk yeterliyse ucuz olana geçilir.

### Gizlilik

- Göndermeden önce kart numarası, IBAN, T.C. kimlik numarası ve ad silinir. Bu mümkün olmayan fiş fotoğrafında kullanıcı uyarılır.
- Mail ve ekstrenin aslı işlendikten sonra silinir, yalnızca onaylanan kayıt kalır.
- Yapay zekâya veri göndermek varsayılan olarak kapalıdır. Kullanıcı neyin nereye gittiğini okuyup açar.
- Opus 5.6 istekleri 30 gün saklar. Bu, kullanıcıya gösterilen metinde yazmalıdır.
- **Ekip dışından birinin verisi alınmadan önce KVKK için uzman görüşü gerekir.** Veri yurt dışına çıkar; düzenli aktarımda yalnızca açık rıza yetmez, Kurul'a bildirilen standart sözleşme gibi bir güvence gerekir.

## Kodda nerede

| Alan | İçerik |
|---|---|
| `src/shared/types.ts` | Kategoriler, `IslandPeriod` (ada, açıldığı ve kapandığı gün), kart hesabı, taksit, iade, taslak, ekstre |
| `src/engine` | Kategorinin adası, açık adalara göre kale, yaklaşan ödeme, iade, ekstre eşleştirme |
| `src/shared/storage` | `islands`, `payments`, `drafts`, `statements`, `merchantRules` listeleri ve yedek denetimi. Eski yedekler açılır |
| `src/features/village` | Ada şeridi, adayı açma ve kapatma, iskele ve kayık |
| `src/features/post` | Posta Kulesi: ekstre okuma, mail, taslaklar, topluca onay |
| `src/features/goals` | Yaklaşan ödeme |
| `tools/models/island_buildings.py` | Yeni binalar |
| `supabase` | Mail alma ve köyün hesapta saklanması |

- Kayıt adasını taşımaz, yalnızca kategori taşır. Ada kategoriden bulunur; tek doğru kaynak kalır.
- Bina kurulan adaların yarıçapı 5,2 birimdir, bulut altında kalanlarınki 3,2-3,3. Üç dört bina bu yüzden sığar.
- Her yeni harcama binası altı model demektir. Bütün modeller bugün 19 MB'tır. Kapalı adanın modelleri belleğe alınmaz.

## Verilen kararlar

Yunus Emre 26 Aralık 2026'da önerilerin hepsini kabul etti. Ekipte itirazı olan, o adım başlamadan söyler.

| Konu | Karar |
|---|---|
| Ana Köy'e sağlık ve giyim eklensin mi | Evet, "Diğer" şişmesin |
| Hazine de Ejderha Adası'na gitsin mi | Evet, seviyesi banka ve mağaradan hesaplanıyor |
| Ejderha köyde nerede dursun | Kale'nin kulesinde. İni Ejderha Adası'nda |
| Aile Adası'nda neler olsun | Çocuk, kreş ve okul, aileye destek, özel günler |
| Taksitli alışveriş nasıl sayılsın | Her dönem o dönemin taksidi kadar |
| Mail nasıl bağlansın | Yönlendirme adresi. Gmail bağlantısı yalnızca ekip denemesi için |
| Karakter başka nerede görünsün | Önce yalnızca köyde |

## Kaynaklar

- Claude: [görsel okuma](https://platform.claude.com/docs/en/build-with-claude/vision), [PDF okuma ve sınırları](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- Google: [kısıtlı izinler](https://support.google.com/cloud/answer/13464325), [onay ve yıllık denetim](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [deneme modunda 7 günlük izin](https://developers.google.com/identity/protocols/oauth2), [Gmail'de süzerek yönlendirme](https://support.google.com/mail/answer/10957)
- Mail alma hizmeti: [Resend](https://resend.com/docs/dashboard/receiving/introduction)
- KVKK: [yurt dışına aktarım](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim)
- Konuşma tanıma paketi: [expo-speech-recognition](https://github.com/jamsch/expo-speech-recognition)
