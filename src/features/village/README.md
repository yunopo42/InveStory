# Köy

Sahibi: Yunus Emre

Köy ekranı `useFinance()` içindeki hazır `VillageState`'i çizer, para hesaplamaz.

## Dosyalar

- `village-screen.tsx`: Köy sekmesi. Harita, üstteki özet ve seçilen yerin kartı
- `village-header.tsx`: köyün adı, serbest para, ejderhanın sözü ve dönemin kalan günü
- `new-period-card.tsx`: yeni dönem başlayınca bir kez çıkan özet. İlk kurulum `@/shared/plan/plan-sheet` içindedir
- `tour-card.tsx`, `tour-steps.ts`: ilk açılıştaki tanıtım. Profil ekranı bunu `/?tour=1` ile yeniden başlatır
- `building-panel.tsx`, `goal-panel.tsx`, `region-panel.tsx`, `place-panel.tsx`: dokunulan yerin kartı
- `level-hint.ts`: seviyenin ne zaman değişeceği. Bina adları `@/shared/finance/building-info` içindedir
- `building-stats.ts`: karttaki sayılar
- `dragon-text.ts`: ejderhanın sözleri. Suçlayan ya da korkutan cümle yazılmaz
- `building-list.tsx`: 3D açılamayınca ya da liste düğmesine basınca görünen köy

## 3D sahne (`world`)

| Dosya | Görevi |
|---|---|
| `layout.json` | Arsalar, inşaat alanları, yollar, ırmak ve çevredeki bölgeler. `tools/models` da bunu okur |
| `village-map.tsx` | Dokunma, sürükleme, yakınlaşma |
| `camera.ts`, `camera-rig.ts` | Kamera matematiği ve hareketi |
| `regions.ts`, `cloud-plan.ts`, `cloud-sea.ts` | Çevredeki adalar, bulutların yeri ve dağılması |
| `surroundings.ts` | Martılar, tekneler, değirmen, baca dumanı, bulut gölgeleri |
| `places.ts`, `roads.ts` | Nereye dokunulduğu ve köylülerin izlediği yol |
| `village-world.ts` | Sahnenin kendisi: binalar, seçim çerçevesi, olayların canlandırılması |
| `villagers.ts`, `walk.ts` | Köylüler ve yolda yürüme hesabı |
| `resident.ts` | Kullanıcının seçtiği karakter: Ev'in önünde yaşar, gider girilince binaya uğrar |
| `dragon-actor.ts`, `flight.ts`, `effects.ts` | Ejderha, köyün üstündeki uçuş yolları, altın ve havai fişek |
| `materials.ts` | Gündüz ve gece renkleri, bayrak renkleri |
| `read-model.ts`, `models.ts` | `.glb` dosyalarını okuma |

- Bütçesi olmayan harcama binası hurda değil, küçük ve sağlam görünür (`newBuildingModels`).
- Zeminde +x sağ öne, +y sağ arkaya gider; three ekseninde karşılığı `(x, yükseklik, -y)`.
- Sahne React'ten bağımsızdır. Ekran yalnızca `setVillage`, `setGoals`, `setResident`, `select` ve `play` çağırır.
- Köyde yalnızca seçilen karakter yaşar; seçilmemişse köy karaktersiz çalışır. Binanın önünde durduğu yer `roads.ts` içindeki `frontOf` ile bulunur.
- Karakter ekranın kenarına yaklaşınca kamera onu izler, eve dönünce eski yerine gelir. Kullanıcı haritayı oynatırsa izleme bırakılır.
- Köyde her yapı türünden (gemi, kule, heykel) en fazla iki hedef görünür, önce devam edenler. Hepsi Hedefler sekmesindedir.
- Kullanıcı cihazda hareketi azaltmışsa köylüler, uçuş ve kamera süzülmesi kapanır; karakter yürümeden binanın önünde belirir.
- Köy ekranda değilken çizim durur.

## Yeni bölge açmak

Hangi adanın neye ayrılacağı `docs/GAME_DESIGN.md` içindedir.

Köyün çevresinde beş ada var: Karlı Zirve, Kristal Kayalıklar, Kadim Orman, Fener Adası, Kayıp Tapınak. Hepsi bulutların altında ve kapalıdır; dokunan kullanıcı bunu kartta okur. Bir güncellemeyle açmak için:

1. Bölgenin paradaki karşılığını belirle. Karşılığı olmayan süs yapı eklenmez.
2. `layout.json` içindeki `regions` listesinde bölgenin `open` değerini `true` yap. Üstündeki bulutlar ve kapalı etiketi kalkar.
3. Adanın görünüşünü değiştireceksen `tools/models/sky.py` içindeki çizimi güncelle ve `isle_<id>` modelini yeniden üret.
4. Adaya kurulacak binayı `BuildingType` ve motor kurallarıyla birlikte ekle, arsasını `layout.json` içine yaz.

Yeni bir ada eklemek için `regions` listesine satır ekle, `sky.py` içinde çiz ve modeli `assets/models/manifest.ts` dosyasına yaz. Bulutlar kendiliğinden yerleşir.
