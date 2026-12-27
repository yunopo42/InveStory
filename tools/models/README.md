# 3D modeller

Köydeki her şeyi (binalar, ada, ejderha, köylü, inşaatlar) bu klasördeki Python kodu Blender ile çizer. Modeller tamamen bize aittir, dışarıdan alınmış parça yoktur. Uygulamayı çalıştırmak için bu klasöre ihtiyaç yok; yalnızca modeli değiştireceksen kullan.

## Kurulum

Blender'ın Python paketi ayrı bir sanal ortama kurulur (yaklaşık 800 MB):

```bash
python -m venv .venv
.venv/Scripts/python -m pip install bpy numpy
```

Modeller `bpy` 5.3 ile üretildi.

## Kullanım

```bash
# Bir ya da birkaç model
.venv/Scripts/python tools/models/build.py assets/models market castle_lv5

# Hepsi (uygulamadaki 153 dosya ve yalnızca resmi kullanılan 7 dosya, uzun sürer)
.venv/Scripts/python tools/models/build.py GEÇİCİ
```

## Dosyalar

- `buildings.py`: büyüyen beş binanın seviyeleri, altı harcama binasının tam (`lv5`) ve bütçesiz (`new`) hâli
- `island_buildings.py`: Şifahane, Terzi, Posta Kulesi, Araba Adası ve Aile Adası'nın binaları
- `wear.py`: harcama binalarının 4-1 arası yıpranmış hâlleri. Hepsi tam hâlden çıkar, ayrıca çizilmez
- `scenery.py`: ada, köylü ve hedef inşaatları
- `drakes.py`: ejderhanın evreleri (yumurta, bebek, genç, güçlü). Köydeki ejderha gencin hafif hâlidir
- `hatch.py`: evreleri hareket ettirir ve karelerini çeker
- `dragon.py`: ejderhanın mağarası ve altın heykeli
- `avatars.py`: seçilebilen karakterler ve hareketleri
- `walkers.py`: aynı karakterlerin köyde yürüyen küçük modelleri, ellerinde taşıdıkları ve at
- `curves.py`: karakterlerin ve ejderhaların ortak parçaları, `portrait.py`: ikisinin de resmini çeken kamera
- `sky.py`: bulutlar, martı, tekne, kayık, değirmen, çevredeki adalar ve ekranlardaki uçan ada
- `treasure.py`: yatırım yığınları
- `parts.py`: pencere, çatı, fıçı, fener gibi ortak parçalar
- `kit.py`: malzemeler ve temel şekiller
- `bake.py`: ışığı ve gölgeyi köşe renklerine işler, `.glb` yazar
- `render/`: modellerin resimlerini çeker

Arsaların ve yolların yeri `src/features/village/world/layout.json` dosyasından okunur. Yer değiştirince `island` modelini, çevredeki adada değiştirince o adanın `isle_<id>` modelini yeniden üret.

Kalenin tepesi ejderhanın terasıdır. Yüksekliği (`buildings.py`, `TERRACE`) değişirse `src/features/village/world/places.ts` ve `render/index.html` içindeki sayılar da değişir.

## Yıpranma

`wear.py` parçaları `kit.tag` ile konan adlarından tanır: `tile`, `attic`, `cone`, `plaster`, `stone`, `shutter`, `cloth`, `tent`, `goods`, `plant`, `tree`, `fence`, `animal`. Harcama binasına yeni parça eklerken uygun adı ver, yoksa yalnızca rengi solar. Ne kadar kırılacağı dosyanın başındaki dörtlü listelerdedir.

## Parça adları

Uygulama bazı parçaları adından tanır, bu adları değiştirme:

- Bina: `body`, `glass` ve `lamp` (gece yanar), `flag` (bütçe durumunun rengini alır), `shadow`
- Ejderha: `body`, `head`, `tail`, `wing_l`, `wing_r`, `eyes_open`, `eyes_closed`
- Köylü: `body`, `head`, `hat`, `leg_l`, `leg_r`, taşıdığı yükler `gold`, `goods`, `wood`; aynı dosyada altın ve havai fişek için `coin`, `spark`
- Seçilen karakter (`character_<id>.glb`): `body`, `head`, `leg_l`, `leg_r`, `arm_l`, `arm_r`
- Karakterin taşıdıkları (`held.glb`): `basket`, `book`, `bowl`, `sack`, `ticket`, `horse`
- Bacalı bina: dumanın çıktığı nokta `smoke`
- Bulutlar: `cloud_a`, `cloud_b`, `cloud_c`
- Çevre (`life.glb`): `gull`, `gull_wing_l`, `gull_wing_r`, `boat`, `mill`, `puff`, `skiff` (adalar arası kayık), `cargo` (yükü)
- Ada: `body`, `lamp`, `sea`, `foam`; Ana Köy'de ayrıca `water`, bulut altındaki adalarda yalnızca `body`

## Ekranlardaki resimler

Cüzdan, Yatırımlar, Hedefler ve Profil ekranlarındaki binalar, köydeki modellerin aynı kamerayla çekilmiş resimleridir. Uygulama ikonu ve açılış resmi de böyle üretilir. Bir model değişince resmini de yenile:

```bash
# Bütün modeller geçici bir klasöre, resimleri ÇIKTI klasörüne yazılır
.venv/Scripts/python tools/models/build.py GEÇİCİ
node tools/models/render/render.mjs GEÇİCİ ÇIKTI places

# Yalnızca harcama binaları ve Posta Kulesi. Klasörde olmayan model atlanır, tek binayı yenilemek kolaydır
node tools/models/render/render.mjs GEÇİCİ ÇIKTI spending

# Yalnızca büyüyen binalar: kale, banka, hazine, mağara, çiftlik
node tools/models/render/render.mjs GEÇİCİ ÇIKTI growing
```

Resimleri görünmez bir Chrome çeker; başka yerdeyse yolunu `CHROME` ortam değişkeniyle ver. Kullanılan resimler `assets/images/places` içindedir ve `manifest.ts` üzerinden okunur. Yığınların ve uçan adanın modeli (`pile_*`, `base`) uygulamaya konmaz, yalnızca resmi kullanılır; `assets/models` içine kopyalama.

Köydeki ejderha değişince `dragon_*.webp` ile `investment_*.webp` resimleri de yenilenir. `dragon_flight.webp`, `render.mjs`'in `frames` klasörüne yazdığı 12 karenin yan yana hâlidir. Uygulama ikonu ve açılış resmi `icon` ile çekilir.

## Ejderha evreleri

Yatırımlar ekranındaki ejderha köydekinden büyük durduğu için ayrıntılı kurulur ve `.glb` dosyası olmadan doğrudan Blender'da çizilir. `hatch.py` her evrenin bir turunu 49 kare olarak tek resme yazar; kanat çırpma, göz kırpma, soluk ve kuyruk sallama oradadır.

```bash
# Hepsi ya da yalnızca adı yazılanlar: egg, hatchling, baby, young, strong
.venv/Scripts/python tools/models/hatch.py assets/images/dragons
.venv/Scripts/python tools/models/hatch.py assets/images/dragons baby
```

Kare sayısı, resmin kapladığı en (`span`) ya da zeminin yeri (`ground`) değişirse `assets/images/dragons/manifest.ts` de değişir. Hangi evrenin ne zaman göründüğü `src/features/investments/README.md` içindedir.

## Karakterler

`avatars.py` seçilebilen karakterleri çizer ve hareket ettirir. Her karakter bir fonksiyondur: parçalarını (gövde, baş, kollar, bacaklar) ve `pose(t)` ile bir turun `t` anındaki duruşunu verir. Parçalar köylüdeki gibi eklemlerinden döner. Ayrıntılı oldukları için `.glb` dosyaları yoktur; 32 kare tek resimde yan yana durur, uygulama bunları `src/shared/avatar` içinde sırayla gösterir.

```bash
# Hepsi ya da yalnızca adı yazılanlar
.venv/Scripts/python tools/models/avatars.py assets/images/avatars
.venv/Scripts/python tools/models/avatars.py assets/images/avatars city
```

Köyde yürüyen hâlleri `walkers.py` içinde ayrıca, daha sade çizilir:

```bash
.venv/Scripts/python tools/models/build.py assets/models character_city held
```

Yeni karakter için `AVATARS` ve `WALKERS` listelerine, `assets/images/avatars/manifest.ts` ile `assets/models/manifest.ts` dosyalarına ve `src/shared/types.ts` içindeki `AvatarId` türüne ekle. Kare sayısı ya da dizilişi değişirse manifestteki `avatarSheet` de değişir. Karakterlere gerçek marka ya da takım logosu koyma.
