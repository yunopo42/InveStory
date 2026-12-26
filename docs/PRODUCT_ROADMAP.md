# Yol haritası

Ürün: **Dragon's Haven**. Repo, paket adı ve depolama anahtarları `InveStory` olarak kalır.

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
- [ ] Tekrarlayan gelir ve gider
- [ ] Kullanıcının kendi kategorileri
- [x] Kullanıcının seçtiği günde başlayan dönem
- [x] Banka ve yatırım hedefi
- [x] Geçmiş dönemler sayfası
- [ ] Yatırımda alış ve satış kaydı: adet, birim fiyat, masraf, gerçekleşen kâr
- [ ] Birden fazla para birimi

## Aşama 3: 3D köy

- [x] Gerçek zamanlı izometrik köy, sürükleme ve yakınlaştırma
- [x] On bir bina, her birinin beş seviyesi
- [x] Bütçe harcandıkça yıpranan harcama binaları
- [x] Binaya dokununca ayrıntı paneli
- [x] Ejderha ve ruh hâlleri
- [x] Gelir, gider, yatırım ve birikim olaylarının köyde canlanması
- [x] Hedeflerin köyde inşaat olarak yükselmesi
- [x] Bulutlu harita ve ileride açılacak beş ada
- [x] Köy canlılığı: martılar, tekneler, değirmen, baca dumanı, bulut gölgeleri
- [x] Seçilebilen beş hareketli karakter
- [x] Ejderhanın arada köyün üstünde uçup yuvasına dönmesi
- [ ] Bina ve ejderha kostümleri

## Sıradaki büyük adım: adalar, karakter ve kolay kayıt

Tasarımı ve gerekçeleri [oyun tasarımı](GAME_DESIGN.md) belgesindedir. Adımlar bu sırayla yapılır, her biri ayrı bir PR'dır ve tek başına çalışan bir uygulama bırakır. Sahipler öneridir.

| Adım | Sahibi | Önce bitmesi gereken |
|---|---|---|
| 1. Karakter | Yunus Emre, çizimler Rana | Yok |
| 2. Cümleyle kayıt | Ortak | Yok |
| 3. Ejderha Adası ve ada geçişi | Yunus Emre | Yok |
| 4. Yeni kategoriler ve Araba Adası | Sena, binalar Yunus Emre | 3 |
| 5. Giriş ve veritabanı | Henüz kimse almadı | Yok |
| 6. Posta Kulesi ve fiş | Ortak | 4, 5 |
| 7. Ekstre | Sena, ekranı ortak | 6 |
| 8. Mail | Ortak | 7 |
| 9. Aile Adası | Ekip | 4 ve içeriğinin kararı |

- [x] **1. Karakter.** Uygulama ilk açılışta karakteri sorar. Köyde yalnızca seçilen yaşar: Ev'in önünde durur, gider girilince o binaya uğrar.
- [x] **2. Cümleyle kayıt.** "Dün markette 250 lira" yazınca ya da klavyenin mikrofonuyla söyleyince form dolar. Emin olunmayan alan işaretlenir. Yapay zekâ ve internet gerekmez.
- [ ] **3. Ejderha Adası ve ada geçişi.** Banka, Mağara ve Hazine Karlı Zirve'ye taşınır. Ada şeridi ve hızlı kaydırma eklenir.
- [ ] **4. Yeni kategoriler ve Araba Adası.** Ana Köy'e sağlık ve giyim, Fener Adası'na dört araba gideri. Kasko gibi büyük ödemeler için "yaklaşan ödeme".
- [ ] **5. Giriş ve veritabanı.** Aşama 6'daki Supabase işi. Yapay zekâ anahtarı yalnızca sunucuda durabildiği için sonraki adımlar buna bağlıdır.
- [ ] **6. Posta Kulesi ve fiş.** Onay bekleyen taslaklar, fiş fotoğrafından gider.
- [ ] **7. Ekstre.** Dosyadan okuma, kayıtlarla karşılaştırma, eksikleri taslak yapma. Kredi kartı hesabı, taksit ve iade kuralları.
- [ ] **8. Mail.** Banka ve alışveriş maillerinin kişisel adrese yönlendirilmesi.
- [ ] **9. Aile Adası.**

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
- [ ] Supabase ile giriş, veritabanı ve kullanıcı bazlı erişim kuralları
- [ ] Çevrimdışı kayıt ve eşitleme
- [ ] Android denemesi
- [ ] iOS denemesi
- [ ] Güvenlik ve performans incelemesi

## Bilerek ertelenenler

- **Canlı piyasa fiyatı.** Döviz günlük kurla (Frankfurter), gram altın saatte bir alınan fiyatla (Truncgil Finans) hesaplanır; ikisi de anlık değildir. Çeyrek ve bilezik gibi altınlar, hisse, fon ve kripto için güvenilir ve lisanslı bir kaynak seçilene kadar değerleri kullanıcı girer, ekran bunun elle girildiğini yazar.
- **Yapay zekâ asistanı.** Para tarafı oturmadan sohbet eden ya da öneri veren bir asistana başlanmaz. Fiş ve ekstre okuma bundan ayrıdır: yapay zekâ yalnızca yazıyı kayda çevirir.
