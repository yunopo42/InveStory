export type MailService = 'gmail' | 'outlook' | 'other';

export const serviceOptions: readonly { value: MailService; label: string }[] = [
  { value: 'gmail', label: 'Gmail' },
  { value: 'outlook', label: 'Outlook' },
  { value: 'other', label: 'Diğer' },
];

/** Bankaların ve mağazaların mail konularında geçen sözler. Kural yalnızca bunları gönderir. */
export const FILTER_WORDS = 'ekstre OR "hesap özeti" OR sipariş OR harcama';

/** Menü adları Google ve Microsoft'un Türkçe yardım sayfalarından alındı (Aralık 2026). */
export const forwardSteps: Record<MailService, readonly string[]> = {
  gmail: [
    "Bilgisayarında Gmail'i aç: Ayarlar › Tüm ayarları görüntüleyin › Yönlendirme ve POP/IMAP.",
    '"Yönlendirme adresi ekle"ye bas ve kopyaladığın adresi yapıştır.',
    'Gmail bu adrese bir onay maili yollar. Buraya dönüp "Şimdi bak"a dokun, çıkan onay sayfasını aç.',
    'Bütün maillerini yönlendirme, o seçenek kapalı kalsın.',
    'Üstteki arama kutusunun seçeneklerini aç, kelime alanına aşağıdaki sözleri yapıştır ve "Filtre oluştur"a bas.',
    '"Yönlendir"i seç, adresini göster ve filtreyi kaydet.',
  ],
  outlook: [
    "Bilgisayarında Outlook.com'u aç: Ayarlar › Posta › Kurallar › Yeni kural ekle.",
    'Koşul olarak konusunda ekstre, hesap özeti, sipariş ya da harcama geçen mailleri seç.',
    'Eylem olarak yönlendirmeyi seç ve kopyaladığın adresi yaz.',
    'Kaydet. Outlook onay istemez, sıradaki mail buraya düşer.',
  ],
  other: [
    'Mail servisinin ayarlarında "filtre" ya da "kural" bölümünü bul.',
    'Yalnızca bankandan ve alışveriş yaptığın yerlerden gelen mailleri bu adrese yönlendiren bir kural ekle.',
    'Kural kurmak istemezsen tek bir maili bu adrese kendin de iletebilirsin.',
  ],
};
