const PLAIN: Record<string, string> = {
  İ: 'i', I: 'i', ı: 'i', Ş: 's', ş: 's', Ğ: 'g', ğ: 'g', Ü: 'u', ü: 'u', Ö: 'o', ö: 'o', Ç: 'c', ç: 'c',
  Â: 'a', â: 'a', Î: 'i', î: 'i', Û: 'u', û: 'u', '−': '-', '–': '-',
};

/** Küçük ve sade harfler. Uzunluk değişmez, bu yüzden bulunan yer asıl yazıda da aynıdır. */
export function fold(text: string): string {
  return Array.from(text, (char) => PLAIN[char] ?? (char.toLowerCase().length === char.length ? char.toLowerCase() : char)).join(
    ''
  );
}
