# Yatırımlar

Sahibi: Rana

Yatırımlar bir ejderhanın inindeki hazine olarak görünür.

## Kurallar

- Her yatırım türü ayrı bir yığındır. Yalnızca yatırımı olan türler inde görünür.
- Yığının boyunu o türün bugünkü toplam değeri belirler. Değer düşünce yığın küçülür, ama yatırım durdukça kaybolmaz.

| Bugünkü değer | 1.000 TL'den az | 1.000 TL | 5.000 TL | 10.000 TL | 25.000 TL |
|---|---|---|---|---|---|
| Boy | 1 | 2 | 3 | 4 | 5 |

- Ejderha Mağarası'nın seviyesi yatırım hedefine göre artar (`src/engine/README.md`). Ölçü yatırılan tutardır, bugünkü değer etkilemez.
- Bu ekrandaki ejderha yatırdıkça büyür. Ölçü bütün yatırımların toplam yatırılan tutarıdır, hedefe ya da bugünkü değere bağlı değildir.

| Yatırılan toplam | Yok | İlk yatırım | 10.000 TL | 25.000 TL | 50.000 TL |
|---|---|---|---|---|---|
| Ejderha | Kapalı yumurta | Yumurtadan çıkan yavru | Bebek | Genç | Güçlü |

- Köydeki ejderha her zaman genç ejderdir.
- Yatırım silinince yığın küçülür, hedefe alınan yol kısalır, toplam sınırın altına inerse ejderha önceki evresine döner.

## Bugünkü değer

- Fon, hisse, kripto ve diğer türlerde değeri kullanıcı girer.
- Gram altında kullanıcı gramı yazar. Değer = gram × gram alış fiyatı (bozdurunca ele geçen), kuruşa yuvarlanır.
- "Diğer altın" çeyrek ve bilezik gibi altınlardır, değeri kullanıcı girer. Gramı yazılmamış eski altın kayıtları da böyle açılır; kaç gram oldukları bilinemediği için çevrilmez.
- Dövizde kullanıcı para birimini (USD, EUR, GBP) ve miktarı yazar. Değer = miktar × günlük kur, kuruşa yuvarlanır.
- "Diğer" para biriminin kuru çekilmez, değeri kullanıcı girer. Para birimi yazılmamış eski kayıtlar da böyle açılır.
- Kur [Frankfurter](https://frankfurter.dev)'dan günde en fazla bir kez alınır ve tarihiyle cihazda saklanır. Kur günlüktür, ekranda "canlı" yazılmaz; kaynağı ve günü yazılır.
- Gram fiyatı Truncgil Finans'tan en fazla saatte bir alınır, tarih ve saatiyle saklanır. Saat Türkiye saatidir, cihaza göre çevrilmez. Kaynak, dosyasını yenilerken kısa süre yarım cevap verebilir; o zaman eski fiyat kalır, uygulama açıksa 15 saniyede bir yeniden istenir.
- İki kaynak birbirinden bağımsızdır, biri çekilemezse öteki çalışır.
- İnternet yoksa son saklanan fiyat, o da yoksa kayıttaki değer kullanılır. Alınamayan kur ya da fiyat, uygulama yeniden öne gelince tekrar istenir.
- Fiyatlar `FinanceProvider` içinde uygulanır. Bu ekran, köy ve özetler bu yüzden aynı değeri gösterir.

Fiyatı çeken ve saklayan kod `src/shared/finance/exchange-rates.ts` ve `gold-price.ts`, hesap aynı klasördeki `market-value.ts` dosyasındadır.

## Dosyalar

- `treasure.ts`: yığın boyları, ejderhanın evresi ve toplamlar
- `form-values.ts`: formu denetler
- `kind-info.ts`: türlerin adı
- `treasure-stage.ts`: adanın üstünde hangi yığının nerede ve ne boyda durduğu
- `investments-screen.tsx`: Yatırımlar sekmesi
- `treasure-summary.tsx`, `investment-list.tsx`, `investment-form.tsx`: ekranın parçaları

## Çizimler

Ekran, köydekilerle aynı olsun diye 3D modellerin resimlerini kullanır (`@/assets/images/places/manifest`). Ejderhanın evreleri `@/assets/images/dragons/manifest` içindedir. Rana'nın `images` klasöründeki SVG çizimleri ve onları gösteren `treasure-lair.tsx` şu an kullanılmıyor; Rana karar verene kadar yerinde duruyor. Çizim kuralları:

- Yığınlar 120x100, zemin alttan 5 birim yukarıda. Bütün boylar aynı çizimi kullanır.
- Ejderha 240x200, zemin alttan 6 birim yukarıda.
- iOS bazı yay (`A`) komutlarını bozuk çizebildiği için `path` içinde kullanılmaz.
