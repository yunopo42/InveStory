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

## Bina seviyeleri

Seviye harcanan ya da yatırılan tutara değil, alışkanlığa bağlıdır. Kazanılan seviye geri düşmez: kötü bir ay ya da düzeltilen bir kayıt binayı küçültmez.

| Bina | Ölçü | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Market, restoran, ev, ahır, atölye, eğlence evi | Bütçe içinde kapanan ay | bütçe konunca | 1 | 3 | 6 |
| Banka | Paranın karşıladığı aylık gider | 0,5 ay | 1 ay | 3 ay | 6 ay |
| Hazine | Geliri giderinden fazla olan ay | 1 | 3 | 6 | 12 |
| Çiftlik | Gelir yazılan ay | 1 | 3 | 6 | 12 |
| Ejderha ini | Farklı yatırım türü | 1 | 2 | 3 | 4 |
| Kale | Diğer on binanın ortalaması | | | | |

- "Bütçe içinde kapanan ay": o ay için bütçe konmuş ve aşılmamış, ay da bitmiş olmalı.
- Banka gideri son üç tamamlanmış ayın ortalamasından alır. Yatırım hesabındaki para acil durum parası sayılmaz.

## Bütçe durumu

| Durum | Ne zaman |
|---|---|
| `no-budget` | Bu ay için bütçe yok |
| `on-track` | Harcama bütçenin %80'inden az |
| `near-limit` | %80 ve üstü |
| `over-limit` | Bütçe aşıldı |

Durum yalnızca binanın ışığını ve bayrağını değiştirir, seviyesine dokunmaz. `other` harcamalarının binası yoktur.

## Ejderha

Yukarıdan aşağı ilk uyan seçilir. Harcamak tek başına ejderhayı üzmez.

| Ruh hâli | Ne zaman |
|---|---|
| `celebrating` | Son 7 günde bir hedef tamamlandı |
| `tired` | Hesapların toplamı eksi |
| `concerned` | Bir kategori kullanıcının koyduğu sınırı aştı |
| `excited` | Son 3 günde bir hedefe para ayrıldı |
| `happy` | Bu ay hedefe para ayrıldı ya da gelir giderden fazla |
| `calm` | Diğer her durum |

## Tasarruf aktarma

Tasarruf = bütçe − harcama. `transferSavings` bunu yatırıma ya da bütçesini aşmış bir kategoriye aktarır.

- Verenin bütçesi aktarılan tutar kadar azalır, alanın bütçesi artar.
- Yatırıma aktarmada `Investment` kaydını ekran oluşturur, motor yalnızca bütçeyi azaltır.

## Ay ve gün

Ay ve gün Türkiye saatine göre değişir. Bir kategorinin aynı ayda tek bütçesi olmalıdır.

Dışarıdan yalnızca `@/engine` import edilir.
