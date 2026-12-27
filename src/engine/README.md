# Motor

Sahibi: Sena

Para kayıtlarından özetleri ve `VillageState`'i hesaplayan kurallar burada durur.
Kod saf TypeScript olmalı: React, depolama, 3D veya ağ çağrısı içermez, girdiyi parametre olarak alır.
Tipler `@/shared/types`, örnek veri `@/shared/mock` içindedir. Bütün eşikler `constants.ts` dosyasındadır.

## Para

- **Hesap bakiyesi** = açılış + gelir − gider + iade ± transfer − o hesaptan ödenen yatırım + o hesaba giren satış.
- **Açılış günü** (`openingDate`): açılış tutarının sayıldığı gün. O günden eski kayıtlar tutarın içindedir, bakiyeyi yeniden değiştirmez; dönem özetine yine girer. Geçmiş bir günün bakiyesini `accountsAsOf` verir.
- Hesabı yazılmamış kayıtlar varsayılan hesaba (`account-default`) sayılır.
- **Transfer** gelir ya da gider değildir, toplam parayı değiştirmez.
- **Kredi kartı** (`card`) harcadıkça eksiye iner; eksi bakiye borçtur. Borcu ödemek ve nakit çekmek transferdir, gider sayılırsa aynı para iki kez düşer.
- **İade** (`refund`) gelir değildir, kategorinin harcamasını azaltır. Dönemin harcaması iadeyle sıfırın altına inmez.
- **Taksitte** tutar alışverişin tamamı değil, yalnızca o dönemin taksididir (`installment`).
- **Yatırım alımı** gider değildir. `accountId` varsa o hesaptan düşülür. Yoksa varlık eskiden alınmıştır, nakdi etkilemez.
- **Yatırım satışı** (`InvestmentSale`) gelir değildir; eline geçen para hesaba girer, kâr ya da zarar ayrı gösterilir.
- **Hedefe ayrılan para** harcanmış sayılmaz. Hesapta durur, "ayrılmış" görünür.
- **Net varlık** = bütün hesaplar + yatırımların bugünkü değeri. Değer artışı nakit ya da gelir sayılmaz.

## Her ay tekrarlananlar

`recurring.ts`. `Recurring` kaydı ayın gününü ve eklenen son ayı (`lastMonth`) tutar.

- `addDueRecurring` günü gelen her ay için bir `Transaction` ekler. Uygulama kapalıyken geçen aylar da eklenir.
- Hangi ayın eklendiği `lastMonth` ile bilinir: silinen ay geri gelmez, gün değişince aynı ay iki kez eklenmez. Kaydın kimliği aydan türer, iki cihaz aynı ayı eklese de kayıt tek kalır.
- 3 gün içinde elle yazılmış aynı kayıt varsa yenisi eklenmez, o kayıt düzene bağlanır.

## Yatırım satışı

`sales.ts`. `Investment` her zaman eldeki parçadır; satılan parça `sales` listesine geçer.

- `sellInvestment` ödenen tutarı ve miktarı satılan payla böler, ikisinin toplamı eskisi kadardır. `undoSale` parçayı geri koyar.
- Satılan parçanın alış ödemesi hesapta kalır, yoksa satınca eski para geri gelmiş görünürdü.
- Geçmiş dönem hesaplanırken sonradan satılan parça yeniden eldeki yatırım sayılır.

## Kartın görünmeyen harcaması

`cards.ts`. `cardGaps` borcundan fazla ödenmiş kartı ve 35 günden uzun süredir ekstresi okunmamış kartı bulur. Kullanıcı açığı tek kayıt (`placeholder`) olarak yazabilir; ekstreden o güne kadarki satırlar onaylandıkça `settlePlaceholders` kaydı o kadar küçültür.

## Dönem

Bütçe ve özetler, kullanıcının seçtiği günde başlayan döneme göre hesaplanır. Gün 15 ise dönem 15 Aralık – 14 Ocak'tır.

- Dönemin anahtarı (`PeriodKey`) başladığı aydır: 15 Aralık'ta başlayan dönem `2026-12`.
- O gün ayda yoksa dönem ayın son günü başlar.
- Kayıtlar yalnızca tarih taşır. Kullanıcı günü değiştirince bütün dönemler tarihlerden yeniden bulunur, kayıt kaybolmaz.
- Gün Türkiye saatine göre değişir.

## Adalar

`islands.ts`. Kayıt adasını taşımaz, yalnızca kategori taşır; ada kategoriden `islandOf` ile bulunur.

- Ana Köy ve Ejderha Adası her zaman açıktır. Araba ve Aile adaları kullanıcı isteyince açılır (`withIslandOpened`) ve kapanır (`withIslandClosed`).
- Açık kaldığı günler `IslandPeriod` olarak saklanır, bu yüzden geçmiş dönemler o günkü adalarla hesaplanır.
- Kapalı adanın binaları kalenin ortalamasına, çiftliğin ölçüsüne ve ejderhanın ruh hâline girmez.
- Kapalı adanın harcaması başka kategoriye yazılır (`categoryOnOpenIsland`): araba giderleri Ulaşım'a, okul Eğitim'e, diğerleri "Diğer"e.

## Bina seviyeleri

Seviye hiçbir yerde saklanmaz, her seferinde kayıtlardan hesaplanır. Yeni dönemde harcama binaları ve çiftlik bu yüzden kendiliğinden baştan başlar.

**Harcama binaları** her dönem 5. seviyede başlar, bütçe harcandıkça yıpranır.

| Harcanan bütçe | %50'den az | %50 | %75 | %90 | Bütçe aşıldı |
|---|---|---|---|---|---|
| Seviye | 5 | 4 | 3 | 2 | 1 |

- Ev, Mühür Evi ve Küçük Okul bütçe aşılana kadar 5. seviyede kalır; kira, sigorta ve okul ücreti topluca ödendiği için ara seviyeler yanıltırdı (`LUMP_SUM_CATEGORIES`).
- Bütçesi olmayan bina ölçülmez (`no-budget`): seviyesi 1 döner, ekranda küçük ama sağlam görünür, kalenin ortalamasına girmez.
- `other` harcamalarının binası yoktur. Posta Kulesi'nin (`post`) seviyesi yoktur, kaleye girmez.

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
| `near-limit` | %80 ve üstü. Topluca ödenen kategorilerde kullanılmaz |
| `over-limit` | Bütçe aşıldı |

## Yaklaşan ödeme

Kasko ve vergi gibi yılda bir iki kez gelen ödemeler (`payments.ts`).

- `paymentProgress` ödeme gününe kadar her dönem ne kadar ayrılacağını verir. Ayrılan para hesapta durur, hedefe ayrılan para gibi `Contribution` kaydıdır.
- Ödenince o iş için ayrılmış para dönemin bütçesine eklenir (`preparedFor`). Bina, hazırlıklı kısım hiç yokmuş gibi ölçülür (`measuredSpending`): 12.000 TL'lik hazırlıklı kasko binayı yıpratmaz.
- Ayrılmamış kısım normal harcama gibi bütçeden düşer.

## Ekstre eşleştirme

`matchLines` ekstrenin satırlarını kayıtlarla karşılaştırır: türü ve tutarı aynı, tarihi en fazla 3 gün farklı (`MATCH_DAYS`). Bir kayıt yalnızca bir satırla eşleşir.

| Sonuç | Ne zaman |
|---|---|
| `known` | Kaydın kendisi bulundu. Önce aynı gündekiler, sonra tek adayı kalanlar eşlenir |
| `ask` | Hangi kayıt olduğu belli değil, taksitli alışveriş tek kayıt olarak yazılmış olabilir ya da her ay eklenen kaydın tutarı en fazla %25 farklı |
| `missing` | Kayıtlarda yok, taslak olur |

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
