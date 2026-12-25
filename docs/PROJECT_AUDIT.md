# Proje denetimi

Tarih: 25 Aralık 2026. Denetlenen durum: `main` (3002439) ile onaylı 4, 5 ve 6 numaralı PR'lar.

## Teknolojiler

| Alan | Bugünkü durum |
|---|---|
| Ön yüz | Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6, Expo Router |
| Hedefler | iOS, Android, web (tek kod) |
| Backend | Yok |
| Veritabanı | Yok. Kayıtlar cihazda, AsyncStorage içinde durur |
| Giriş | Yok. `src/features/auth` ve `supabase` klasörleri Mehmet Ali'yi bekliyor |
| 3D | Yok. Köy, 2D PNG görsellerin izometrik dizilişidir |
| Durum yönetimi | Her ekran kendi verisini sekme açılınca okur |
| Kalite | Jest, ESLint, tip denetimi ve her PR'da GitHub Actions |

## Ekranlar

| Ekran | Durum | Karar |
|---|---|---|
| Köy | Beş binayı çizer, ama motora bağlı değil: hep örnek köyü gösterir | Yenilenecek |
| Harcamalar | Yer tutucu | Cüzdan sekmesi olacak |
| Yatırımlar | Çalışıyor: ekleme, düzenleme, silme, ejderhanın ini | Korunacak |
| Profil | Yer tutucu | Giriş sistemiyle birlikte yapılacak |
| Bütçe ve hedefler | Yok | Hedefler sekmesi olacak |

## Korunan parçalar

- **Kuruş kuralı.** Tutarlar tam sayı kuruştur, ondalık sayı hatası oluşmaz.
- **Depolama arayüzü** (`@/shared/storage`). Supabase'e geçince ekranlar değişmez.
- **Motorun ayrı durması.** `src/engine` React bilmeyen saf TypeScript'tir, 3D'den bağımsız test edilir.
- **Yatırımlar ekranı.** Tutar ve tarih okuma, form denetimi ve silme onayı iyi yazılmış ve testli. Ortak parçaları `src/shared` altına taşınır.
- **Klasör sahipliği ve CI.**

## Bulunan sorunlar

1. **Köy gerçek veriyi göstermiyor.** Motor yazılmış, ekrana bağlanmamış.
2. **Gelir ve harcama girilemiyor.** Bu yüzden motorun girdisi hep boş.
3. **Bina seviyesi harcamayla artıyor.** Market 1.000 TL harcamada bir kat çıkıyor. Yeni ürün yönü bunun tersini istiyor: seviye sağlıklı davranışla artmalı.
4. **Yatırım seviyesi yatırılan tutarla artıyor.** Kullanıcıyı gücünün üstünde yatırıma itebilir.
5. **Hesap ve transfer kavramı yok.** Kendi hesapları arasında para taşıyan kullanıcı bunu gelir ya da gider yazmak zorunda.
6. **Eski yatırımı eklemek nakdi eksiye düşürüyor.** Uygulamadan önce alınmış altın da bugünkü paradan düşülüyor.
7. **Hedefte biriken tutar tutulmuyor.** Yalnızca hedef tutar var.
8. **Ortak parçalar özellik klasöründe.** Buton, form alanı, TL ve tarih yazımı Rana'nın klasöründe, diğer ekranlar kullanamıyor.
9. **Tasarım dili yok.** Renkler Expo şablonundan, ekranlar birbirine benzemiyor. Köydeki ejderha turkuaz, inindeki yeşil.
10. **Kullanılmayan paketler var.** `@shopify/react-native-skia`, `expo-device`, `expo-glass-effect`, `expo-web-browser` ve `@expo/ui` hiçbir yerde kullanılmıyor. Şablondan geldiler, ayrı bir PR'da kaldırılabilir.

## Teknoloji kararları

**Gerçek zamanlı 3D: evet, mevcut projenin içinde.** `three` ve `@react-three/fiber` React 19.3'ü destekliyor. `expo-gl` Expo Go'da hazır geliyor, yeni bir derleme gerekmiyor. Bedeli: uygulama paketi büyür, WebGL çalışmayan cihaz için ayrı bir görünüm gerekir.

**FastAPI: şimdilik hayır.** Bugünkü hiçbir özellik kendi sunucumuzu gerektirmiyor. Supabase giriş, PostgreSQL ve kullanıcı bazlı erişim kuralını tek başına verir. Piyasa verisi ya da zamanlanmış iş gelince yeniden değerlendirilir.

**Baştan yazma: hayır.** Sorunların hiçbiri bunu gerektirmiyor.
