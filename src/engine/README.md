# Motor

Sahibi: Sena

Harcama, bütçe ve yatırım kayıtlarından `VillageState` hesaplayan kurallar burada durur.
Kod saf TypeScript olmalı: React, depolama veya ağ çağrısı içermez, girdiyi parametre olarak alır.
Tipler `@/shared/types`, örnek veri `@/shared/mock` içindedir.

## Net birikim

Net birikim = gelirlerin toplamı − giderlerin toplamı (`Transaction.type` değeri `income` ve `expense` olanlar).

- Yatırım alımı gider sayılmaz. `Investment` olarak kaydedilir, onun için `expense` türünde bir `Transaction` oluşturulmaz.
- `Goal` yalnızca hedefi tutar. Birikim ayrı bir alanda saklanmaz, her zaman buradaki hesaptan gelir.

## Banka

Bankanın seviyesi, net birikimin bütün `Goal.targetKurus` değerlerinin toplamına oranıyla belirlenir.

| Oran | %25'ten az | %25 | %50 | %75 | %100 |
|---|---|---|---|---|---|
| Seviye | 1 | 2 | 3 | 4 | 5 |

- Hedef yoksa seviye 1'dir. Kazanılan seviye geri düşmez, hedefler sonradan büyüse ya da silinse bile.
- Net birikim eksideyse `neglected`, sıfır veya üstüyse `good` olur.
- Bankada görünen toplam para = net birikim − yatırılan para. Seviye hesabında yatırılan para düşülmez.

## Market, restoran, ulaşım

- Bu ay başlanan her 1.000 TL harcama bir kattır: 2.300 TL 3 kattır. En az 1, en fazla 5 kat olur, fazlası `extraFloors` ile verilir.
- Bütçe imar iznidir. Harcama bütçeyi aşınca `neglected` (gri bina), bütçeye eşit veya altındaysa `good` olur.
- Bütçe yoksa katlar yine çıkar, bina `good` kalır. `budgetKurus` `null` döner, ekran "bütçe belirle" uyarısı gösterir.
- Her ay 1. kattan başlar, "seviye düşmez" kuralı bu binalarda geçerli değildir. Ay, Türkiye saatine göre değişir.
- Bir kategorinin aynı ayda tek bütçesi olmalıdır.
- `other` harcamalarının binası yoktur.

## Tasarruf ve aktarma

Tasarruf = bütçe − harcama. Yatırıma ya da bütçesini aşmış bir kategoriye aktarılabilir.

- Verenin bütçesi aktarılan tutar kadar azalır. Alanın bütçesi artar, katı değişmez.
- Yatırıma aktarmada `Investment` kaydını ekran oluşturur, motor yalnızca bütçeyi azaltır.
- Aktarılmayan tasarruf harcanmadığı için bankadaki toplam parada kalır.

## Yatırım

Seviye, yatırılan toplam paraya (`costKurus`) göre belirlenir. Bugünkü değer etkilemez, bina hep `good` kalır.

| Yatırılan | Yok | İlk yatırım | 10.000 TL | 25.000 TL | 50.000 TL |
|---|---|---|---|---|---|
| Seviye | 1 | 2 | 3 | 4 | 5 |

Bu tutarlar geçicidir, Rana ve Sena kesinleştirecek. Yatırım kaydı silinirse seviye düşebilir.

## Kullanım

Dışarıdan yalnızca `@/engine` import edilir.

- `calculateVillage`: ana fonksiyon, yeni `VillageState` döner. Sonucu kaydetmez.
- `spendingSummary`, `bankSummary`: bina kartlarında gösterilecek tutarlar.
- `transferSavings`: aktarmadan sonraki bütçe listesini döner.

Bütün eşikler `constants.ts` içindedir.
