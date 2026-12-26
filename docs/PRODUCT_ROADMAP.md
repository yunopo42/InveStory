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
- [ ] İlk adanın paradaki karşılığı ve açılması
- [ ] Bina ve ejderha kostümleri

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
- **Yapay zekâ asistanı.** Para tarafı oturmadan başlanmaz.
