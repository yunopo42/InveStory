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
- [x] Aylık kategori bütçesi
- [x] Birikim hedefi ve hedefe para ekleme
- [x] Her ekrandan hızlı işlem
- [x] Döviz yatırımının değeri: miktar ve günlük kur (USD, EUR, GBP)
- [x] Gram altının değeri: gram ve saatlik gram fiyatı
- [ ] Tekrarlayan gelir ve gider
- [ ] Kullanıcının kendi kategorileri
- [ ] Özel dönemli bütçe
- [ ] Yatırımda alış ve satış kaydı: adet, birim fiyat, masraf, gerçekleşen kâr
- [ ] Birden fazla para birimi

## Aşama 3: 3D köy

- [x] Gerçek zamanlı izometrik köy, sürükleme ve yakınlaştırma
- [x] On bir bina, her birinin beş seviyesi
- [x] Binaya dokununca ayrıntı paneli
- [x] Ejderha ve ruh hâlleri
- [x] Gelir, gider, yatırım ve birikim olaylarının köyde canlanması
- [x] Hedeflerin köyde inşaat olarak yükselmesi
- [x] Bulutlu harita ve ileride açılacak beş ada
- [x] Köy canlılığı: martılar, tekneler, değirmen, baca dumanı, bulut gölgeleri
- [ ] İlk adanın paradaki karşılığı ve açılması
- [ ] Bina ve ejderha kostümleri

## Aşama 4: Oyunlaştırma

- [ ] Köy XP'si ve köy seviyesi
- [ ] Başarımlar
- [ ] Aylık görevler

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
- **Yapay zekâ asistanı.** Para tarafı oturmadan başlanmaz.
