# InveStory

InveStory, harcama ve yatırımlarını kişisel bir izometrik köye dönüştüren mobil uygulamadır. Köydeki beş bina (banka, yatırım, market, restoran, ulaşım) finansal durumuna göre 1 ile 5 arasında seviye alır.

Proje şu an iskelet aşamasında: sekmeler, ortak tipler, depolama ve örnek veri hazır, özellikler geliştiriliyor.

## Kurulum

Node.js 22.13+, 24.3+ veya 26 (23 ve 25 desteklenmiyor)

```bash
npm install
npm start
```

Terminaldeki QR kodu telefonunla okut ya da `a` (Android), `i` (iOS, yalnızca macOS) veya `w` (web) tuşuna bas.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm start` | Geliştirme sunucusunu açar |
| `npm test` | Testleri çalıştırır |
| `npm run lint` | ESLint kurallarını denetler |
| `npm run typecheck` | TypeScript hatalarını denetler |

Lint, tip denetimi ve testler her PR'da GitHub Actions ile de çalışır.

## Klasörler

| Klasör | İçerik | Sahibi |
|---|---|---|
| `src/app` | Expo Router rotaları | Ortak |
| `src/features/village` | Köy ekranı | Yunus Emre |
| `src/features/expenses` | Harcamalar | Onur |
| `src/features/investments` | Yatırımlar | Rana |
| `src/features/auth` | Giriş ve profil | Mehmet Ali |
| `src/engine` | Köyün durumunu hesaplayan kurallar | Sena |
| `src/shared` | Tipler, depolama, örnek veri, tema, ortak bileşenler | Ortak |
| `supabase` | Veritabanı | Mehmet Ali |
| `assets/buildings` | Bina görselleri ve seviye manifesti | Her binanın sahibi ayrı, bkz. [AGENTS.md](AGENTS.md) |

## Katkı

Branch, PR ve kod kuralları [AGENTS.md](AGENTS.md) dosyasındadır. Yapay zekâ araçları da aynı dosyayı okur.
