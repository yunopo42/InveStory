# Yatırımlar

Sahibi: Rana

Yatırımlar bir ejderhanın inindeki hazine olarak görünür.

## Kurallar

- Her yatırım türü ayrı bir yığındır. Yalnızca yatırımı olan türler inde görünür.
- Yığının boyunu o türün bugünkü toplam değeri belirler. Değer düşünce yığın küçülür, ama yatırım durdukça kaybolmaz.

| Bugünkü değer | 1.000 TL'den az | 1.000 TL | 5.000 TL | 10.000 TL | 25.000 TL |
|---|---|---|---|---|---|
| Boy | 1 | 2 | 3 | 4 | 5 |

- Ejderhanın seviyesi köydeki yatırım binasıyla aynıdır. Motor bunu ödenen toplam paraya göre hesaplar, bugünkü değer etkilemez.
- Yatırım silinince yığın küçülür, ejderhanın seviyesi de düşebilir.
- Yatırım yoksa in boştur ve ejderha uyur.

## Dosyalar

- `treasure.ts`: yığın boyları, toplamlar ve ejderha seviyesi
- `money.ts`, `date.ts`: TL ve tarih yazılarını kuruşa ve takvim gününe çevirir
- `form-values.ts`: formu denetler
- `use-investments.ts`: yatırımları `storage.investments` üzerinden okur, kaydeder, siler
- `investments-screen.tsx`: Yatırımlar sekmesi
- `treasure-lair.tsx`, `treasure-summary.tsx`, `investment-list.tsx`, `investment-form.tsx`: ekranın parçaları

## Çizimler

`images` klasöründedir. SVG olduğu için her boyda net görünür.

- Yığınlar 120x100, zemin alttan 5 birim yukarıda. Bütün boylar aynı çizimi kullanır.
- Ejderha 240x200, zemin alttan 6 birim yukarıda.
- iOS bazı yay (`A`) komutlarını bozuk çizebildiği için `path` içinde kullanılmaz.
