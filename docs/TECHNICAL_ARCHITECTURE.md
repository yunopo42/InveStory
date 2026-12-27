# Teknik mimari

## Katmanlar

```
src/app          rotalar, mantık içermez
src/features     ekranlar: village, wallet, investments, goals, history, auth, post
src/shared       tipler, depolama, veri sağlayıcı, işlem formları, kurulum, tema, ortak bileşenler
src/engine       para ve köy kuralları, saf TypeScript
supabase         mail alan fonksiyon ve tabloları
```

- `engine` yalnızca `shared/types` dosyasını bilir. React, depolama ve 3D bilmez.
- `features` klasörleri birbirinden import etmez.
- 3D sahne para hesaplamaz. Hazır `VillageState` alır ve çizer.

## Veri akışı

```
Form → FinanceProvider → storage → engine → VillageState → 3D sahne
                      └→ köy olayı ──────────────────────→ animasyon
```

1. Form, kaydı `useFinance()` üzerinden verir.
2. Sağlayıcı kaydı depolamaya yazar, listeleri yeniler ve `calculateVillage` çalıştırır.
3. Aynı anda köy olayı kuyruğuna bir olay düşer. Köy ekranda değilse olay bekler, açılınca oynar.

## Ekstre ve mail

```
Dosya ya da yapıştırılan yazı ─┐
                               ├→ okuma (telefonda) → engine/matching → taslak → onay → kayıt
Mail → Resend → Supabase ──────┘
```

- Okuma `src/features/post/reading` içindedir. PDF ve Excel dahil her şey telefonda, yapay zekâ olmadan okunur; dosyanın aslı saklanmaz.
- Taslak (`Draft`) para değildir. Yalnızca onaylanınca `replace` ile kayda dönüşür; bütün listeler tek seferde yazılır. Listeler mevcut kayıtlardan hesaplanıyorsa `replace((kayıtlar) => ...)` biçimi kullanılır; yoksa aynı anda gelen mail ile onay birbirinin yazdığını siler.
- Ekstrenin kimliği içeriğinden üretilir, aynı ekstre ikinci kez gelirse tanınır.
- Mail fonksiyonu mailin içeriğini saklamaz, yalnızca Resend'deki numarasını sıraya yazar. Uygulama taslakları telefona yazmadan maili sıradan silmez, bu yüzden bağlantı kopunca kayıt kaybolmaz.
- Kurulum, güvenlik ve sınırlar [MAIL_SETUP.md](MAIL_SETUP.md) dosyasındadır.

## Dönem

Kayıtlar tarih taşır, dönem taşımaz. Dönem, seviye ve geçmiş raporları her seferinde kayıtlardan hesaplanır; hiçbiri saklanmaz. Dönemin başlangıç günü değişince ya da eski bir kayıt düzeltilince geçmiş de kendiliğinden düzelir.

Saklanan dört şey vardır: başlangıç günü (tercih), bütçeler, banka ile yatırım hedefleri (`targets`) ve adaların açık kaldığı günler (`islands`).

## Para kuralları

- Tutar her zaman tam sayı kuruştur.
- Transfer gelir ya da gider değildir, toplam parayı değiştirmez.
- Yatırım alımı gider değildir. Bir hesaptan ödendiyse o hesaptan düşülür; hesap seçilmediyse (eskiden alınmış varlık) nakdi etkilemez.
- Yatırımın değer değişimi para girişi değildir, yalnızca net varlığı değiştirir.
- Hedefe ya da yaklaşan ödemeye ayrılan para harcanmış sayılmaz, hesapta durur ama "ayrılmış" görünür.
- İade gelir değildir, kategorinin harcamasını azaltır. Kart borcunu ödemek transferdir.

Kuralların ve bina seviyelerinin tamamı `src/engine/README.md` dosyasındadır.

## 3D

| Konu | Seçim |
|---|---|
| Çizim | `three` ve `@react-three/fiber`, telefonda `expo-gl` |
| Modeller | `tools/models` içindeki Python kodu Blender ile üretir, `assets/models/*.glb` olarak kaydeder |
| Renk ve gölge | Köşe renklerine pişirilir. Doku dosyası yoktur, her bina tek çizim çağrısıdır |
| Kamera | Ortografik izometrik. Sürükleme, yakınlaştırma ve binaya odaklanma |
| Hareket | Para hareketleri olayla başlar. Köylüler ve ejderhanın küçük hareketleri yalnızca köy ekrandayken çalışır, hareket azaltılmışsa kapanır |
| Dokunma | Önce isim etiketine, sonra modelin gerçek yüzeyine bakılır |
| Harita | Kapalı adalar bulutla örtülüdür ve binaları belleğe alınmaz. Üç bulut modeli çoğaltılarak çizilir |
| Diğer ekranlar | 3D sahne açmaz, modellerin önceden çekilmiş resimlerini kullanır. Telefonda aynı anda tek 3D sahne çalışır |

WebGL yoksa köy, aynı bilgileri veren bir bina listesi olarak görünür.

## Depolama

Kayıtlar önce cihaza yazılır: AsyncStorage, `investory:<liste adı>` anahtarlarıyla. Ekranlar bunu bilmez. Kullanıcı hesap açtıysa `src/shared/account` köyün tamamını tek belge olarak Supabase'deki `villages` satırına gönderir ve öteki cihazların değişikliğiyle kayıt kayıt birleştirir. Ayrıntısı [ayrı belgededir](ACCOUNT_SETUP.md).

- Satır düzeyinde erişim kuralı vardır, kullanıcı yalnızca kendi köyünü okur ve yazar.
- Belge yedekle aynı biçimdedir ve aynı denetimden geçer. Daha yeni bir sürümün yazdığı köyün üstüne yazılmaz.
- Şema değişikliği yalnızca `supabase/migrations` ile yapılır.

## Açılış

`IntroProvider` köy yüklenirken bulut perdesini gösterir. Köy hazır olunca bulutlar ayrılır ve kamera köye iner. Dokununca beklemeden geçilir; köy 9 saniyede hazır olmazsa perde yine kalkar.

## Yedek

`src/shared/storage/backup.ts` bütün kayıtları tek bir JSON dosyasına yazar. Dosya geri yüklenirken her alan denetlenir; tek bir kayıt bile bozuksa dosyanın tamamı reddedilir ve cihazdaki kayıtlara dokunulmaz. Dosya şifreli değildir, kullanıcı güvendiği bir yerde saklamalıdır. Dönem kuralından önce alınmış yedekler de açılır, eksik seçimleri kurulum ekranı sorar.

## Kararların bedeli

- **Elle yazılmış modeller:** özgün ve lisans sorunu yok, ama yeni bina eklemek Blender kodu yazmayı gerektirir.
- **Pişirilmiş gölge:** telefonda hızlı, ama güneş yönü değişemez.
- **Tek veri sağlayıcı:** kod sade, ama bütün kayıtlar belleğe alınır. On binlerce kayıtta sayfalama gerekir.
