# Yol haritası

Ürün: **InveStory**. Bir ara Dragon's Haven adıyla geliştirildi; o adla alınmış yedekler de açılır.

Her adım çalışan bir uygulama bırakır. İşaretli maddeler kodda vardır ve tarayıcıda, telefon boyutunda denenmiştir. Android ve iOS cihazda henüz denenmedi.

## Aşama 1: Temel

- [x] Denetim, mimari ve yol haritası
- [x] Tasarım dili: renk, yazı tipi, ortak bileşenler
- [x] Hareketli açılış ve ilk tanıtım turu
- [x] Uygulamanın kendi ikonu ve açılış resmi
- [x] Beş sekme: Köy, Cüzdan, Yatırımlar, Hedefler, Profil
- [x] Bütün ekranların tek veri kaynağından okuması

## Aşama 2: Para

- [x] Gelir ve gider: ekleme, düzenleme, silme
- [x] Hesaplar ve hesaplar arası transfer
- [x] Kategori bütçesi, yenisi konana kadar sürer
- [x] Birikim hedefi ve hedefe para ekleme
- [x] Her ekrandan hızlı işlem
- [x] Döviz yatırımının değeri: miktar ve günlük kur (USD, EUR, GBP)
- [x] Gram altının değeri: gram ve saatlik gram fiyatı
- [x] Tekrarlayan gelir ve gider
- [ ] Kullanıcının kendi kategorileri
- [x] Kullanıcının seçtiği günde başlayan dönem
- [x] Banka ve yatırım hedefi
- [x] Kredi kartı hesabı, iade ve taksit
- [x] Yılda bir gelen büyük ödemeler: yaklaşan ödeme
- [ ] Taksitli alışverişi elle girme. Taksit bugün yalnızca ekstreden gelir
- [x] Geçmiş dönemler sayfası
- [x] Yatırım satışı: tamamı ya da bir kısmı, gerçekleşen kâr, geri alma
- [ ] Yatırımda birim fiyat ve masraf
- [ ] Birden fazla para birimi

## Aşama 3: 3D köy

- [x] Gerçek zamanlı izometrik köy, sürükleme ve yakınlaştırma
- [x] Yirmi bir binanın beş seviyesi ve seviyesiz Posta Kulesi
- [x] Bütçe harcandıkça yıpranan harcama binaları
- [x] Binaya dokununca ayrıntı paneli
- [x] Ejderha ve ruh hâlleri
- [x] Gelir, gider, yatırım ve birikim olaylarının köyde canlanması
- [x] Hedeflerin köyde inşaat olarak yükselmesi
- [x] Bulutlu harita, dört ada ve bulut altında bekleyen iki ada
- [x] Adalar arası kayık, ada şeridi ve hızlı kaydırma
- [x] Köy canlılığı: martılar, tekneler, değirmen, baca dumanı, bulut gölgeleri
- [x] Seçilebilen beş hareketli karakter
- [x] Ejderhanın arada köyün üstünde uçup yuvasına dönmesi
- [ ] Bina ve ejderha kostümleri

## Adalar, karakter ve kolay kayıt

Tasarımı ve gerekçeleri [oyun tasarımı](GAME_DESIGN.md) belgesindedir. Sahipler öneridir. Ekstre ve mail, giriş beklenmeden yapıldı: okuma telefonda, yapay zekâ olmadan çalışır.

| Adım | Sahibi | Önce bitmesi gereken |
|---|---|---|
| 1. Karakter | Yunus Emre, çizimler Rana | Yok |
| 2. Cümleyle kayıt | Ortak | Yok |
| 3. Ejderha Adası ve ada geçişi | Yunus Emre | Yok |
| 4. Yeni kategoriler ve Araba Adası | Sena, binalar Yunus Emre | 3 |
| 5. Giriş ve veritabanı | Yunus Emre | Yok |
| 6. Posta Kulesi ve fiş | Ortak | Kule için yok, fiş için 5 |
| 7. Ekstre | Sena, ekranı ortak | 4 |
| 8. Mail | Ortak | 7, Supabase ve Resend hesapları |
| 9. Aile Adası | Ekip | 4 ve içeriğinin kararı |

- [x] **1. Karakter.** Uygulama ilk açılışta karakteri sorar. Köyde yalnızca seçilen yaşar: Ev'in önünde durur, gider girilince o binaya uğrar.
- [x] **2. Cümleyle kayıt.** "Dün markette 250 lira" yazınca ya da klavyenin mikrofonuyla söyleyince form dolar. Emin olunmayan alan işaretlenir. Yapay zekâ ve internet gerekmez.
- [x] **3. Ejderha Adası ve ada geçişi.** Banka, Mağara ve Hazine Karlı Zirve'dedir. Ada şeridi ve hızlı kaydırma çalışır, ejderha yatırımdan sonra inine uçar.
- [x] **4. Yeni kategoriler ve Araba Adası.** Ana Köy'de sağlık ve giyim, Fener Adası'nda dört araba gideri. Kasko gibi büyük ödemeler için "yaklaşan ödeme".
- [x] **5. Giriş ve veritabanı.** [Mail ve şifreyle giriş, köyün hesapta saklanması](ACCOUNT_SETUP.md). Şifre sıfırlama henüz yok. Yapay zekâ anahtarı yalnızca sunucuda durabildiği için sonraki adımlar buna bağlıdır.
- [ ] **6. Posta Kulesi ve fiş.** Kule çalışıyor: onay bekleyen taslaklar ve topluca onay. Fiş fotoğrafından gider yapılmadı.
- [x] **7. Ekstre.** PDF, Excel, CSV ve yapıştırılan yazıdan okuma, kayıtlarla karşılaştırma, eksikleri taslak yapma. Kredi kartı hesabı, taksit ve iade kuralları. Gerçek banka ekstresiyle henüz denenmedi.
- [x] **8. Mail.** Kişisel adrese yönlendirilen ekstre ve alışveriş mailleri uygulama açılınca kendiliğinden alınır. Gerçek hesaplar [kuruldu](MAIL_SETUP.md), ilk gerçek mail 26 Aralık 2026'da geldi.
- [x] **9. Aile Adası.** Çocuk, okul, aileye destek ve hediye.

Ekip dışından birinin verisi alınmadan önce KVKK için uzman görüşü alınır.

## Aşama 4: Oyunlaştırma

- [ ] Köy XP'si ve köy seviyesi
- [ ] Başarımlar
- [ ] Dönemlik görevler

## Aşama 5: Finansal içgörü

- [ ] Açıklamalı finansal sağlık puanı
- [ ] Harcama ve birikim önerileri
- [ ] Portföy geçmişi

## Aşama 6: Yayın

- [x] Yedek alma, geri yükleme ve bütün kayıtları silme
- [x] Beklenmeyen hatada boş ekran yerine açıklama
- [x] Supabase ile giriş, veritabanı ve kullanıcı bazlı erişim kuralları
- [x] Web yayını (Vercel), telefon tarayıcısına uygun
- [ ] Şifre sıfırlama maili (alan adı ve SMTP gerekir)
- [ ] Çevrimdışı kayıt ve eşitleme
- [ ] Android denemesi
- [ ] iOS denemesi
- [ ] Güvenlik ve performans incelemesi

## Sonra eklenecekler

Aşaması henüz belli olmayan fikirler. Sırası gelince ilgili aşamaya taşınır.

- [ ] **Ay döngüsünü kişinin seçmesi.** Kullanıcı ayının hangi gün başlayacağını maaş gününe ya da kredi kartı ekstresine göre seçer: 15'inden 15'ine, 25'inden 25'ine gibi. Seçmezse normal takvim ayı geçerlidir.
  - Dönem başladığı ayın adını alır, tarihleri yanında yazar: "Ekim · 15 Ekim – 14 Kasım". Böylece takip yine ay ay yapılır.
  - Seçilen gün o ayda yoksa ayın son günü sayılır.
  - Bütçe, cüzdandaki aylık özet ve bina seviyeleri de bu döneme göre hesaplanmalıdır.
- [ ] **Tasarruf aktarma ekranı.** Bütçeden artan para yatırıma ya da bütçesini aşan kategoriye aktarılır. Hesabı motorda hazır (`transferSavings`), ekranı yok.
- [ ] **Yıl sonu özeti.** Geçmiş aylar cüzdanda tek tek görülebiliyor; yılın tamamını gösteren bir özet yok.

## Bilerek ertelenenler

- **Canlı piyasa fiyatı.** Döviz günlük kurla (Frankfurter), gram altın saatte bir alınan fiyatla (Truncgil Finans) hesaplanır; ikisi de anlık değildir. Çeyrek ve bilezik gibi altınlar, hisse, fon ve kripto için güvenilir ve lisanslı bir kaynak seçilene kadar değerleri kullanıcı girer, ekran bunun elle girildiğini yazar.
- **Yapay zekâ asistanı.** Para tarafı oturmadan sohbet eden ya da öneri veren bir asistana başlanmaz. Fiş ve ekstre okuma bundan ayrıdır: yapay zekâ yalnızca yazıyı kayda çevirir.
