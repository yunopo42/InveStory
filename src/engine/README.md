# Motor

Sahibi: Sena

Harcama, bütçe ve yatırım kayıtlarından `VillageState` hesaplayan kurallar burada durur.
Kod saf TypeScript olmalı: React, depolama veya ağ çağrısı içermez, girdiyi parametre olarak alır.
Tipler `@/shared/types`, örnek veri `@/shared/mock` içindedir.

## Net birikim

Net birikim = gelirlerin toplamı − giderlerin toplamı (`Transaction.type` değeri `income` ve `expense` olanlar).

- Yatırım alımı gider sayılmaz. `Investment` olarak kaydedilir, onun için `expense` türünde bir `Transaction` oluşturulmaz.
- `Goal` yalnızca hedefi tutar. Birikim ayrı bir alanda saklanmaz, her zaman buradaki hesaptan gelir.

## Banka seviyesi

Bankanın seviyesi, net birikimin bütün `Goal.targetKurus` değerlerinin toplamına oranıyla belirlenir.
Hedef yoksa seviye 1'dir. Kazanılan seviye geri düşmez.
