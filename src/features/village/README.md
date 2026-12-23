# Köy

Sahibi: Yunus Emre

- `layout.ts`: binaların ve karoların izometrik konumu
- `village-map.tsx`: verilen `VillageState`'i çizer
- `building-detail.tsx`, `building-info.ts`: seçilen binanın ayrıntı kartı ve metinleri
- `load-village.ts`: köyü `storage.village` üzerinden okur, kayıt yoksa `mockVillage` döner
- `use-village.ts`: sekme her açıldığında köyü yeniden yükler
- `village-screen.tsx`: Köy sekmesi

## Bina görseli ölçüleri

Görselin zemine oturması için her bina dosyası şu ölçülere uymalı:

- 512x512 piksel, saydam arka planlı PNG
- Zemin karosu 420 piksel geniş, 210 piksel yüksek bir eşkenar dörtgen
- Zemin karosunun merkezi soldan 256, üstten 365 pikselde
