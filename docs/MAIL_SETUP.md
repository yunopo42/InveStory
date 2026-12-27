# Mailden otomatik alma

Kullanıcı Posta Kulesi'nde kendine özel bir mail adresi açar ve bankasından gelen ekstre ile alışveriş maillerini o adrese yönlendirir. Uygulama açıldığında yeni mailleri kendisi alır, telefonda okur ve eksik kayıtları onaya getirir. Onaylanmayan hiçbir şey bakiyeyi ya da köyü değiştirmez.

`.env` içinde `EXPO_PUBLIC_MAILBOX_URL` yoksa uygulama bu bölümü hiç göstermez, geri kalanı aynen çalışır.

## Nasıl çalışır

```
Banka maili → Gmail / Outlook kuralı → kişisel adres (Resend)
                                          │ "mail geldi" haberi
                                          ▼
                              Supabase fonksiyonu: mailin numarasını sıraya yazar
                                          ▲
          uygulama açılınca sorar ────────┘ içeriği alır, telefonda okur, sıradan siler
                                          ▼
                              taslaklar → kullanıcı onaylar → kayıt → köy
```

| Parça | Yeri |
|---|---|
| Sunucu mantığı ve testleri | `supabase/functions/_shared/mailbox.ts`, `mailbox.test.ts` |
| Supabase fonksiyonu | `supabase/functions/mailbox/index.ts` |
| Tablolar ve gece temizliği | `supabase/migrations/20261226200000_mailbox.sql` |
| Uygulama tarafı | `src/features/post/mail` |
| Hesap açmadan deneme | `tools/mail/local-server.ts` |

## Hesap açmadan dene

Gerçek mail gerekmez, bilgisayarda küçük bir deneme postası çalışır. Sunum için de yeterlidir.

1. Deneme postasını aç ve açık bırak:

   ```bash
   node tools/mail/local-server.ts
   ```

2. Ekrana yazdığı `EXPO_PUBLIC_MAILBOX_URL=…` satırını repo klasöründeki `.env` dosyasına koy. `.env` yoksa `.env.example` dosyasını bu adla kopyala.
3. Expo'yu durdurup `npm start` ile yeniden başlat. Adres uygulamaya başlarken yazıldığı için bu adım gerekir.
4. Uygulamada Posta Kulesi → **Adresimi aç**.
5. Bilgisayarda `http://localhost:8787` sayfasını aç (açıksa yenile), alıcıyı seç, ekstreyi ekle ve gönder. Deneme dosyası: `src/features/post/reading/ornek-ekstre.pdf`.
6. Uygulamada **Şimdi bak**'a dokun ya da uygulamayı kapatıp aç.

Telefon ve bilgisayar aynı ağda olmalıdır. Pencere kapanınca adresler ve mailler silinir. Bu sunucu yalnızca deneme içindir, internete açılmaz.

## Gerçek kurulum

Bir Supabase projesi ve bir Resend hesabı gerekir; ikisinin de ücretsiz planı deneme için yeter. **InveStory için yeni bir Supabase projesi aç, başka bir işin projesini kullanma.**

> Anahtarları sohbete, koda ya da `.env.example` dosyasına yazma. Yalnızca Supabase panelinde dururlar.

1. **Supabase projesi.** Panelden yeni proje aç. Proje numarası (`ref`) adres çubuğunda görünür: `supabase.com/dashboard/project/<ref>`.

2. **Tablolar ve fonksiyon.** Repo klasöründe sırayla:

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push --remote
   npx supabase functions deploy mailbox
   ```

   `db push` neyi değiştireceğini sorar; listede yalnızca `20261226200000_mailbox.sql` olmalıdır. Docker gerekmez.

3. **Resend adresi.** Resend panelinde Emails → Receiving → ⋯ → Receiving address. `<bir-ad>.resend.app` biçimindeki alan adını not al. Kendi alan adın da olur.

4. **Resend haberi.** Webhooks → yeni webhook:
   - Adres: `https://<ref>.supabase.co/functions/v1/mailbox/in`
   - Olay: yalnızca `email.received`

   Webhook'un imza anahtarı `whsec_` ile başlar.

5. **Gizli anahtarlar.** Supabase panelinde Edge Functions → Secrets:

   | Ad | Değer |
   |---|---|
   | `RESEND_API_KEY` | Resend'de oluşturduğun API anahtarı. İzni **Full access** olmalı, **Sending access** gelen maili okuyamaz |
   | `RESEND_WEBHOOK_SECRET` | 4. adımdaki `whsec_…` |
   | `MAIL_DOMAIN` | 3. adımdaki alan adı, `@` olmadan |

6. **Uygulama.** `.env` dosyasına yaz ve Expo'yu yeniden başlat:

   ```
   EXPO_PUBLIC_MAILBOX_URL=https://<ref>.supabase.co/functions/v1/mailbox
   ```

   Bu satır gizli değildir, uygulamanın içine yazılır.

7. **Dene.** Uygulamada adresini aç, kendi mailinden o adrese örnek ekstreyi ekleyip gönder. Gelmezse önce Resend'deki webhook kayıtlarına, sonra Supabase'deki fonksiyon kayıtlarına bak. `401` imza anahtarının, `500` eksik bir gizli anahtarın işaretidir.

## Güvenlik ve gizlilik

- Uygulama posta kutusuna girmez, parola istemez. Yalnızca yönlendirilen mailleri görür.
- Adres tahmin edilemez (20 rastgele karakter). Mailleri açan anahtar yalnızca telefondadır; sunucu onun özetini saklar, yedek dosyasına da yazılmaz. Telefon değişirse yeni adres açılır.
- Veritabanında mailin içeriği yoktur, yalnızca Resend'deki numarası vardır. Uygulama taslakları telefona yazmadan maili sıradan silmez, yazınca siler.
- Tablolara uygulama anahtarıyla erişilemez, yalnızca fonksiyon erişir.
- Alınmayan mailler 30 gün, kullanılmayan adresler 180 gün sonra silinir. Süre 30 gündür, çünkü ekstre ayda bir gelir; uygulamayı ayda bir açan kullanıcı onu kaçırmasın.
- **Resend maillerin bir kopyasını 30 gün saklar.** Uygulama bunu adres açılmadan önce yazar. Bu istenmezse aynı fonksiyon Cloudflare Email Routing ile de beslenebilir, ama kendi alan adımız gerekir ve kodu yazılmadı.
- Ekip dışından birinin maili alınmadan önce KVKK için uzman görüşü gerekir (bkz. [oyun tasarımı](GAME_DESIGN.md)).

## Neyi okur

- Ekte ya da yazının içinde gelen ekstre: PDF, Excel, CSV, metin.
- Bankanın "kartınızla harcama yapıldı" bildirimi.
- Sipariş, fatura ve iade mailleri.
- Kampanya, asgari ödeme ve borç hatırlatması kayıt açmaz.

Okuma telefonda, yapay zekâ olmadan yapılır.

## Bilinen sınırlar

- **Bütün bankalarla denenmedi.** Kendi örnek dosyamızla, elle yazılmış ekstre metinleriyle ve bir gerçek mailin yönlendirilmesiyle denendi. Ekipteki herkes kendi bankasınınkini denemeli; ekstreyi repoya koymadan.
- Tablolar ve fonksiyon InveStory'nin Supabase projesinde kurulu (26 Aralık 2026); dışarıdan tablolara erişilemediği orada denendi. Resend bağlı, yönlendirilen ilk gerçek mail aynı gün uygulamaya düştü.
- Parolalı PDF açılmaz. Uygulama bunu söyler ve parolasız kopya ister.
- Taranmış (resim hâlindeki) PDF okunmaz.
- Üç gün içinde aynı tutarda iki ayrı bildirim maili gelirse tek harcama sayılır. İkincisi ekstre gelince ortaya çıkar.
- Resend'in ücretsiz planı günde 100, ayda 3.000 maille sınırlıdır.
- Uygulama kapalıyken bakmaz. Açıldığında ve öne geldiğinde, en fazla dakikada bir bakar.

## Kaynaklar

- Resend: [mail alma](https://resend.com/docs/dashboard/receiving/introduction), [email.received](https://resend.com/docs/webhooks/emails/received), [imza denetimi](https://resend.com/docs/webhooks/verify-webhooks-requests), [mailin içeriği](https://resend.com/docs/api-reference/emails/retrieve-received-email), [ekler](https://resend.com/docs/api-reference/emails/list-received-email-attachments), [sınırlar](https://resend.com/docs/knowledge-base/account-quotas-and-limits.md)
- Supabase: [fonksiyonlar](https://supabase.com/docs/guides/functions/quickstart), [anahtarlar](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)
- Yönlendirme: [Gmail'de yönlendirme](https://support.google.com/mail/answer/10957?hl=tr), [Gmail'de filtre](https://support.google.com/mail/answer/6579?hl=tr), [Outlook kuralları](https://support.microsoft.com/tr-tr/office/outlook-com-ve-web-%C3%BCzerinde-outlook-ta-gelen-kutusu-kurallar%C4%B1n%C4%B1-kullanma-8400435c-f14e-4272-9004-1548bb1848f2)
