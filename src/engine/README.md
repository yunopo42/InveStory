# Motor

Sahibi: Sena

Para kayıtlarından özetleri ve `VillageState`'i hesaplayan kurallar burada durur.
Kod saf TypeScript olmalı: React, depolama, 3D veya ağ çağrısı içermez, girdiyi parametre olarak alır.
Tipler `@/shared/types`, örnek veri `@/shared/mock` içindedir. Bütün eşikler `constants.ts` dosyasındadır.

## Para

- **Hesap bakiyesi** = açılış + gelir − gider ± transfer − o hesaptan ödenen yatırım.
- Hesabı yazılmamış kayıtlar varsayılan hesaba (`account-default`) sayılır.
- **Transfer** gelir ya da gider değildir, toplam parayı değiştirmez.
- **Yatırım alımı** gider değildir. `accountId` varsa o hesaptan düşülür. Yoksa varlık eskiden alınmıştır, nakdi etkilemez.
- **Hedefe ayrılan para** harcanmış sayılmaz. Hesapta durur, "ayrılmış" görünür.
- **Net varlık** = bütün hesaplar + yatırımların bugünkü değeri. Değer artışı nakit ya da gelir sayılmaz.

## Dönem

Bütçe ve özetler, kullanıcının seçtiği günde başlayan döneme göre hesaplanır. Gün 15 ise dönem 15 Aralık – 14 Ocak'tır.

- Dönemin anahtarı (`PeriodKey`) başladığı aydır: 15 Aralık'ta başlayan dönem `2026-12`.
- O gün ayda yoksa dönem ayın son günü başlar.
- Kayıtlar yalnızca tarih taşır. Kullanıcı günü değiştirince bütün dönemler tarihlerden yeniden bulunur, kayıt kaybolmaz.
- Gün Türkiye saatine göre değişir.

## Bina seviyeleri

Seviye hiçbir yerde saklanmaz, her seferinde kayıtlardan hesaplanır. Yeni dönemde harcama binaları ve çiftlik bu yüzden kendiliğinden baştan başlar.

**Harcama binaları** her dönem 5. seviyede başlar, bütçe harcandıkça yıpranır.

| Harcanan bütçe | %50'den az | %50 | %75 | %90 | Bütçe aşıldı |
|---|---|---|---|---|---|
| Seviye | 5 | 4 | 3 | 2 | 1 |

- Ev, bütçe aşılana kadar 5. seviyede kalır; kira ve fatura topluca ödendiği için ara seviyeler yanıltırdı.
- Bütçesi olmayan bina ölçülmez (`no-budget`): seviyesi 1 döner, ekranda küçük ama sağlam görünür, kalenin ortalamasına girmez.
- `other` harcamalarının binası yoktur.

**Banka ve Ejderha Mağarası** 1. seviyede başlar, kullanıcının koyduğu hedefe yaklaştıkça büyür. Dönem değişince sıfırlanmaz.

| Hedefe alınan yol | %25'ten az | %25 | %50 | %75 | %100 |
|---|---|---|---|---|---|
| Seviye | 1 | 2 | 3 | 4 | 5 |

- Yol, hedef konduğu andaki paradan ölçülür (`fromKurus`). Sonradan harcanan para bankayı geriletebilir.
- Banka, yatırım hesabı dışındaki hesapların toplamıdır. Mağara, yatırımlara ödenen tutar ve yatırım hesabında bekleyen nakittir. Yatırımın bugünkü değeri seviyeyi etkilemez.
- Hedef dolunca bina bir yıldız kazanır ve yeni hedef ister. Para olduğu gibi kalır, seviye yeni hedefe göre 1'den başlar.

**Diğer binalar** banka ile aynı yüzdeleri kullanır:

| Bina | Ölçü |
|---|---|
| Hazine | Banka ve mağaranın yüzdelerinin ortalaması |
| Çiftlik | Dönemin gelirinin, dönemin bütçesini (bütçe yoksa giderini) karşılama oranı |
| Kale | Ölçülebilen diğer binaların seviye ortalaması |

## Bütçe

- Bütçe yenisi konana kadar sonraki dönemlerde de geçerlidir. Değişiklik geçmiş dönemleri etkilemez. `ended` işaretli kayıt bütçeyi o dönemden sonra kapatır.
- Bir kategorinin aynı dönemde tek bütçesi olur. Yazmak için `withBudget` kullanılır.

| Durum | Ne zaman |
|---|---|
| `no-budget` | Geçerli bütçe yok |
| `on-track` | Harcama bütçenin %80'inden az |
| `near-limit` | %80 ve üstü. Evde kullanılmaz |
| `over-limit` | Bütçe aşıldı |

## Geçmiş dönemler

`periodReport` bir dönemin raporunu, `pastPeriods` gösterilebilecek dönemleri verir. Rapor saklanmaz: köy, dönemin son gününe kadar olan kayıtlarla yeniden hesaplanır. Eski bir kayıt düzeltilince geçmiş de düzelir. Yatırımın o günkü piyasa değeri bilinmediği için yatırılan tutar gösterilir.

## Ejderha

Yukarıdan aşağı ilk uyan seçilir. Harcamak tek başına ejderhayı üzmez.

| Ruh hâli | Ne zaman |
|---|---|
| `celebrating` | Son 7 günde bir hedef tamamlandı |
| `tired` | Hesapların toplamı eksi |
| `concerned` | Bir kategori kullanıcının koyduğu sınırı aştı |
| `excited` | Son 3 günde bir hedefe para ayrıldı |
| `happy` | Bu dönem hedefe para ayrıldı ya da gelir giderden fazla |
| `calm` | Diğer her durum |

## Tasarruf aktarma

Tasarruf = bütçe − harcama. `transferSavings` bunu yatırıma ya da bütçesini aşmış bir kategoriye aktarır.

- Verenin bütçesi aktarılan tutar kadar azalır, alanın bütçesi artar.
- Yatırıma aktarmada `Investment` kaydını ekran oluşturur, motor yalnızca bütçeyi azaltır.

Dışarıdan yalnızca `@/engine` import edilir.
