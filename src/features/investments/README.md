# Yatırımlar

Sahibi: Rana

Yatırımlar bir ejderhanın inindeki hazine olarak görünür.

## Kurallar

- Her yatırım türü ayrı bir yığındır. Yalnızca yatırımı olan türler inde görünür.
- Yığının boyunu o türün bugünkü toplam değeri belirler. Değer düşünce yığın küçülür, ama yatırım durdukça kaybolmaz.

| Bugünkü değer | 1.000 TL'den az | 1.000 TL | 5.000 TL | 10.000 TL | 25.000 TL |
|---|---|---|---|---|---|
| Boy | 1 | 2 | 3 | 4 | 5 |

- Ejderhanın seviyesi köydeki yatırım binasıyla aynıdır. Motor bunu kaç farklı yatırım türü olduğuna göre verir; yatırılan tutar ve bugünkü değer etkilemez.
- Yatırım silinince yığın küçülür, kazanılan seviye geri düşmez.
- Yatırım yoksa in boştur ve ejderha uyur.

## Dosyalar

- `treasure.ts`: yığın boyları ve toplamlar
- `form-values.ts`: formu denetler
- `kind-info.ts`: türlerin adı
- `treasure-stage.ts`: adanın üstünde hangi yığının nerede ve ne boyda durduğu
- `investments-screen.tsx`: Yatırımlar sekmesi
- `treasure-summary.tsx`, `investment-list.tsx`, `investment-form.tsx`: ekranın parçaları

## Çizimler

Ekran, köydekilerle aynı olsun diye 3D modellerin resimlerini kullanır (`@/assets/images/places/manifest`). Rana'nın `images` klasöründeki SVG çizimleri ve onları gösteren `treasure-lair.tsx` şu an kullanılmıyor; Rana karar verene kadar yerinde duruyor. Çizim kuralları:

- Yığınlar 120x100, zemin alttan 5 birim yukarıda. Bütün boylar aynı çizimi kullanır.
- Ejderha 240x200, zemin alttan 6 birim yukarıda.
- iOS bazı yay (`A`) komutlarını bozuk çizebildiği için `path` içinde kullanılmaz.
