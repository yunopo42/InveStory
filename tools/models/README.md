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

# Hepsi (uygulamadaki 80 dosya ve yalnızca resmi kullanılan 8 dosya, uzun sürer)
.venv/Scripts/python tools/models/build.py GEÇİCİ
```

## Dosyalar

- `buildings.py`: on bir binanın beş seviyesi
- `scenery.py`: ada, köylü ve hedef inşaatları
- `dragon.py`: ejderha, mağarası ve altın heykeli
- `titan.py`: ejderhanın 5. seviyedeki hâli (zirve ejderhası)
- `sky.py`: bulutlar, martı, tekne, değirmen, çevredeki adalar ve ekranlardaki uçan ada
- `treasure.py`: yatırım yığınları
- `parts.py`: pencere, çatı, fıçı, fener gibi ortak parçalar
- `kit.py`: malzemeler ve temel şekiller
- `bake.py`: ışığı ve gölgeyi köşe renklerine işler, `.glb` yazar
- `render/`: modellerin resimlerini çeker

Arsaların ve yolların yeri `src/features/village/world/layout.json` dosyasından okunur. Yer değiştirince `island` modelini yeniden üret.

## Parça adları

Uygulama bazı parçaları adından tanır, bu adları değiştirme:

- Bina: `body`, `glass` ve `lamp` (gece yanar), `flag` (bütçe durumunun rengini alır), `shadow`
- Ejderha: `body`, `head`, `tail`, `wing_l`, `wing_r`, `eyes_open`, `eyes_closed`; zirve ejderhasında ayrıca `jaw` (alt çene) ve `fire` (ağzındaki ateş), ikisi de başla birlikte döner
- Köylü: `body`, `head`, `hat`, `leg_l`, `leg_r`, taşıdığı yükler `gold`, `goods`, `wood`; aynı dosyada altın ve havai fişek için `coin`, `spark`
- Bacalı bina: dumanın çıktığı nokta `smoke`
- Bulutlar: `cloud_a`, `cloud_b`, `cloud_c`
- Çevre (`life.glb`): `gull`, `gull_wing_l`, `gull_wing_r`, `boat`, `mill`, `puff`
- Ada: `body`, `lamp`, `sea`, `foam`, `water`

## Ekranlardaki resimler

Cüzdan, Yatırımlar, Hedefler ve Profil ekranlarındaki binalar, köydeki modellerin aynı kamerayla çekilmiş resimleridir. Uygulama ikonu ve açılış resmi de böyle üretilir. Bir model değişince resmini de yenile:

```bash
# Bütün modeller geçici bir klasöre, resimleri ÇIKTI klasörüne yazılır
.venv/Scripts/python tools/models/build.py GEÇİCİ
node tools/models/render/render.mjs GEÇİCİ ÇIKTI places

# Yalnızca zirve ejderhası
.venv/Scripts/python tools/models/build.py GEÇİCİ titan
node tools/models/render/render.mjs GEÇİCİ ÇIKTI apex
```

Resimleri görünmez bir Chrome çeker; başka yerdeyse yolunu `CHROME` ortam değişkeniyle ver. Kullanılan resimler `assets/images/places` içindedir ve `manifest.ts` üzerinden okunur. Yığınların, uçan adanın ve zirve ejderhasının modeli (`pile_*`, `base`, `titan`) uygulamaya konmaz, yalnızca resmi kullanılır; `assets/models` içine kopyalama.
