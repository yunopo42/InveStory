# Köy

Sahibi: Yunus Emre

Köy ekranı `useFinance()` içindeki hazır `VillageState`'i çizer, para hesaplamaz.

## Dosyalar

- `village-screen.tsx`: Köy sekmesi. Harita, üstteki özet ve seçilen yerin kartı
- `village-header.tsx`: köyün adı, serbest para, ejderhanın sözü ve dönemin kalan günü
- `new-period-card.tsx`: yeni dönem başlayınca bir kez çıkan özet. İlk kurulum `@/shared/plan/plan-sheet` içindedir
- `tour-card.tsx`, `tour-steps.ts`: ilk açılıştaki tanıtım. Profil ekranı bunu `/?tour=1` ile yeniden başlatır
- `building-panel.tsx`, `goal-panel.tsx`, `region-panel.tsx`, `place-panel.tsx`: dokunulan yerin kartı
- `island-strip.tsx`: alttaki ada adları. Kaydırınca ya da dokununca kamera o adaya geçer
- `island-sheet.tsx`, `island-moves.ts`, `island-text.ts`: adayı açma formu, açılınca taşınabilecek kayıtlar ve metinler
- `car-hint-card.tsx`: üç yakıt kaydından sonra bir kez çıkan Araba Adası önerisi
- `level-hint.ts`: seviyenin ne zaman değişeceği. Bina adları `@/shared/finance/building-info` içindedir
- `building-stats.ts`: karttaki sayılar
- `dragon-text.ts`, `resident-text.ts`: ejderhanın ve karakterin sözleri. Suçlayan ya da korkutan cümle yazılmaz
- `building-list.tsx`: 3D açılamayınca ya da liste düğmesine basınca görünen köy

## 3D sahne (`world`)

| Dosya | Görevi |
|---|---|
| `layout.json` | Arsalar, inşaat alanları, yollar, iskeleler, ırmak ve çevredeki adalar. `tools/models` da bunu okur |
| `isles.ts` | Bina kurulan adaların arsaları, yolları ve Ana Köy'e kayık yolu |
| `village-map.tsx` | Dokunma, sürükleme, yakınlaşma |
| `camera.ts`, `camera-rig.ts` | Kamera matematiği ve hareketi |
| `regions.ts`, `cloud-plan.ts`, `cloud-sea.ts` | Çevredeki adalar, bulutların yeri ve dağılması |
| `surroundings.ts` | Martılar, tekneler, değirmen, baca dumanı, bulut gölgeleri |
| `places.ts`, `roads.ts` | Nereye dokunulduğu ve köylülerin izlediği yol |
| `village-world.ts` | Sahnenin kendisi: binalar, seçim çerçevesi, olayların canlandırılması |
| `villagers.ts`, `walk.ts` | Köylüler ve yolda yürüme hesabı |
| `boat.ts` | Adalar arasındaki kürekli kayık. Karakteri ve köylülerin yükünü taşır |
| `resident.ts` | Kullanıcının seçtiği karakter: Ev'in önünde yaşar, gider girilince binaya uğrar; bina başka adadaysa kayıkla geçer. Dokununca tepki verir, yola dokununca oraya yürür |
| `speech-bubble.tsx` | Karakterin konuşma balonu |
| `dragon-actor.ts`, `flight.ts`, `effects.ts` | Ejderha, köyün üstündeki uçuş yolları, altın ve havai fişek |
| `materials.ts` | Gündüz ve gece renkleri, bayrak renkleri |
| `read-model.ts`, `models.ts` | `.glb` dosyalarını okuma |

- Bütçesi olmayan harcama binası hurda değil, küçük ve sağlam görünür (`newBuildingModels`).
- Zeminde +x sağ öne, +y sağ arkaya gider; three ekseninde karşılığı `(x, yükseklik, -y)`.
- Sahne React'ten bağımsızdır. Ekran yalnızca `setVillage`, `setGoals`, `setResident`, `select` ve `play` çağırır.
- Köyde yalnızca seçilen karakter yaşar; seçilmemişse köy karaktersiz çalışır. Binanın önünde durduğu yer `roads.ts` içindeki `frontOf` ile bulunur.
- Dokunulan yerde sırayla etikete, karaktere, binaya ve yola bakılır (`village-map.tsx`). Açık kart varken boş yere dokunmak kartı kapatır, karakteri yürütmez.
- Karakter yalnızca yoldan ve iskeleden yürür. Yarıda çevrilirse `wayOut` onu önce yola, kayıktaysa karaya çıkarır.
- Karakter ekranın kenarına yaklaşınca kamera onu izler, eve dönünce eski yerine gelir. Kullanıcı haritayı oynatırsa izleme bırakılır.
- Köyde her yapı türünden (gemi, kule, heykel) en fazla iki hedef görünür, önce devam edenler. Hepsi Hedefler sekmesindedir.
- Ejderha Kale'nin terasında nöbet tutar, yatırımdan sonra Ejderha Adası'ndaki inine uçup döner. Terasın yüksekliği `places.ts` ve `tools/models/buildings.py` içinde aynı olmalıdır.
- Kapalı adanın binaları yüklenmez. Ada açılınca bulutlar dağılır, modeller o zaman gelir.
- Yana hızlı kaydırmak sıradaki adaya geçirir, yavaş sürüklemek haritayı gezdirir (`camera-rig.ts`).
- Kullanıcı cihazda hareketi azaltmışsa köylüler, uçuş ve kamera süzülmesi kapanır; karakter yürümeden binanın önünde belirir.
- Köy ekranda değilken çizim durur.

## Yeni ada açmak

Hangi adanın neye ayrılacağı `docs/GAME_DESIGN.md` içindedir. Köyün çevresinde beş ada var:

| `layout.json` | Haritadaki adı | Durumu |
|---|---|---|
| `peak` | Ejderha Adası | Her zaman açık |
| `lighthouse` | Araba Adası | Kullanıcı açar |
| `forest` | Aile Adası | Kullanıcı açar |
| `crystals`, `ruins` | Kristal Kayalıklar, Kayıp Tapınak | Bulut altında, içi boş |

Bulut altındaki bir adayı kullanıma açmak için:

1. Adanın paradaki karşılığını belirle. Karşılığı olmayan süs yapı eklenmez.
2. `src/shared/types.ts` içine ada ve kategorileri, `src/engine/islands.ts` içine binalarını ekle.
3. `layout.json` içinde bölgeye `island`, `plots`, `roads`, `pier` ve `boat` alanlarını yaz. Üç dört bina için yarıçap 5,2 olmalı. Yerler adanın ortasına göredir.
4. Binaları `tools/models/island_buildings.py` içinde çiz, adayı `sky.py` içinde güncelle. Modelleri ve resimlerini üret, iki `manifest.ts` dosyasına ekle.
5. Adını ve metinlerini `@/shared/finance/building-info`, `level-hint.ts` ve `island-text.ts` içine yaz.
6. Yedek denetimini (`src/shared/storage/backup.ts`) yeni kategoriler için güncelle.
