# Supabase

Sahibi: Ortak

Veritabanı şeması, erişim kuralları ve sunucu fonksiyonları burada durur. Bugün yalnızca mailden otomatik alma vardır; giriş ve kayıtların buluta taşınması henüz yok.

| Yer | İçerik |
|---|---|
| `migrations` | Tablolar. Şema yalnızca buradan değişir |
| `functions/mailbox` | Mail fonksiyonunun Supabase'e bağlanan ince kısmı |
| `functions/_shared` | Fonksiyonun mantığı ve testleri. Pakete bağlı değildir, `npm test` ile denenir |

- Kurulum ve hesap açmadan deneme: [docs/MAIL_SETUP.md](../docs/MAIL_SETUP.md).
- Gizli anahtarlar Supabase panelindeki Secrets bölümünde durur, repoya yazılmaz.
- Kayıtlar buluta taşınınca bağlantı `src/shared/storage/types.ts` içindeki `Storage` arayüzünü karşılamalı.
