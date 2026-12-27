# Giriş, hesapta saklama ve yayın

## Nasıl çalışır

- Hesapsız kullanımda kayıtlar yalnızca cihazda durur. Kullanıcı mail ve şifreyle hesap açarsa köyü hesabında da saklanır ve öteki cihazlarında açılır.
- Uygulama her zaman önce cihaza yazar, sonra hesaba gönderir. İnternet yokken de çalışır; bekleyenler bağlantı gelince gider.
- İki cihazda ayrı ayrı yapılan değişiklikler kayıt kayıt birleşir (`src/shared/storage/merge.ts`). Aynı kaydı ikisi de değiştirdiyse gönderen cihazdaki kalır. Bir cihazın değiştirdiği kaydı öteki sildiyse kayıt durur.
- Köy, `villages` tablosunda kullanıcı başına tek satırdır. Tablonun kuralı herkesin yalnızca kendi satırını okuyup yazmasına izin verir.

| Parça | Yer |
|---|---|
| Giriş, çıkış, eşitleme | `src/shared/account` |
| Köyün tek belgesi, denetimi ve birleştirmesi | `src/shared/storage/document.ts`, `backup.ts`, `merge.ts` |
| Tablo ve erişim kuralları | `supabase/migrations/20261227100000_villages.sql` |
| Giriş ve hesap ekranları | `src/features/auth` |

## Bilinen sınırlar

- **Şifre sıfırlama yok.** Supabase'in kendi maili yalnızca proje ekibine gider; herkese mail için alan adı ve SMTP gerekir.
- **Mail onayı kapalı.** Aynı nedenle; adresin gerçekten o kişiye ait olduğu denetlenmez.
- **Uçtan uca şifreleme yok.** Kayıtları başka kullanıcılar göremez ama projenin yöneticisi veritabanında görebilir.
- Google ile giriş yok.

## Kendi bilgisayarında açmak

`.env.example` dosyasını `.env` adıyla kopyala ve `EXPO_PUBLIC_SUPABASE_URL` ile `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` satırlarını doldur. Değerler Supabase panelinde Settings → API Keys altındadır. `secret` ile başlayan anahtar uygulamaya hiçbir zaman yazılmaz. Satırlar boşsa giriş görünmez, uygulama yalnızca cihazda çalışır.

## Yayın

Site Vercel'dedir: <https://investory-theta.vercel.app>. Proje `yemreee-ai` takımındaki `investory` projesidir; ayarları `vercel.json`, gönderilmeyen dosyalar `.vercelignore` içindedir. Ortam değerleri Vercel'in ayarlarında durur. GitHub'a bağlı değildir, birleştirme kendiliğinden yayına çıkmaz.

```bash
# Asıl adrese dokunmadan yükler; verdiği adreste denenir
npx vercel deploy --prod --skip-domain --scope yemreee-ai
# Denenen sürümü asıl adrese bağlar
npx vercel promote <adres> --scope yemreee-ai
```

Uygulamanın konuştuğu yeni bir sunucu eklenirse `vercel.json` içindeki `connect-src` listesine de yazılır; yazılmazsa tarayıcı isteği engeller.

Telefonda siteyi tarayıcıdan aç; "Ana ekrana ekle" ile uygulama gibi durur.
