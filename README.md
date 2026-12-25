# Dragon's Haven

Gelir, gider, yatırım ve birikimini ejderhanın koruduğu 3D bir köye dönüştüren kişisel finans uygulaması. Repo ve paket adı InveStory olarak kalır.

Kayıtlar şimdilik yalnızca cihazda durur; giriş sistemi ve bulut kaydı henüz yok. Kullanıcı Profil ekranından yedek alabilir ve geri yükleyebilir. Nelerin hazır olduğu [yol haritasında](docs/PRODUCT_ROADMAP.md) işaretlidir.

## Oyun fikri

- **Köy, paranın resmidir.** On bir binanın her birinin parada bir karşılığı var: banka hesapların, pazar market harcaman, çiftlik gelirin, dağdaki mağara yatırımların.
- **Binalar alışkanlıkla gelişir.** Seviye, harcanan ya da yatırılan tutara bağlı değildir. Bütçe içinde kapanan ay, düzenli gelir kaydı ve acil durum parası binaları büyütür.
- **Köy cezalandırmaz.** Kazanılan seviye geri düşmez, bina yıkılmaz. Bütçe aşılınca bayrağın rengi değişir ve ejderha bunu suçlamadan söyler.
- **Her para hareketi köyde görünür.** Gelirde köylüler çiftlikten bankaya yük taşır, giderde ilgili binaya altın gider, yatırımda keseler dağa çıkar.
- **Hedefler inşaattır.** Her birikim hedefi bir gemi, kule ya da heykel olarak yükselir. Tamamlanınca havai fişek patlar, ejderha köyün üstünde uçar.
- **Harita zamanla açılır.** Köyün çevresindeki beş ada bulutların altındadır. Her biri bir güncellemeyle açılabilir.

Seviye ve ruh hâli kuralları `src/engine/README.md` dosyasındadır.

## Belgeler

- [Yol haritası](docs/PRODUCT_ROADMAP.md): biten ve sıradaki işler
- [Teknik mimari](docs/TECHNICAL_ARCHITECTURE.md): katmanlar, veri akışı, para kuralları, 3D
- [Proje denetimi](docs/PROJECT_AUDIT.md): 3D köyden önceki durum ve alınan kararlar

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
| `src/features/village` | Köy ekranı ve 3D sahne | Yunus Emre |
| `src/features/wallet` | Cüzdan: hesaplar, gelir ve gider listesi | Ortak |
| `src/features/goals` | Hedefler ve bütçe | Ortak |
| `src/features/investments` | Yatırımlar | Rana |
| `src/features/auth` | Profil: köyün adı, binalar, yedek. Giriş henüz yok | Ortak |
| `src/engine` | Para özetleri ve köy kuralları | Sena |
| `src/shared` | Tipler, depolama, veri sağlayıcı, işlem formları, tema, ortak bileşenler | Ortak |
| `supabase` | Veritabanı | Ortak |
| `assets/models` | 3D modeller, `tools/models` üretir | Ortak |
| `assets/images/places` | Modellerin ekranlarda kullanılan resimleri | Ortak |
| `assets/buildings` | Eski 2D bina görselleri, uygulama artık kullanmıyor | Bkz. [AGENTS.md](AGENTS.md) |
| `tools/models` | 3D modelleri üreten Blender kodu | Ortak |

## Katkı

Branch, PR ve kod kuralları [AGENTS.md](AGENTS.md) dosyasındadır. Yapay zekâ araçları da aynı dosyayı okur.
