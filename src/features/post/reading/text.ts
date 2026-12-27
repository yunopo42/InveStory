/** Kart numarası, IBAN ve T.C. kimlik numarası okunur okunmaz gizlenir; hiçbir kayda geçmez. */
export function mask(text: string): string {
  return text
    .replace(/\bTR\s?\d{2}(?:[\s-]?[\dX*]{2,4}){4,7}\b/gi, '••••')
    .replace(/(?<![\d.,])(?:\d[\s-]?){2,6}[\dXx*•\s-]{2,12}[Xx*•][\dXx*•\s-]*\d{2,4}(?![\d.,])/g, '••••')
    .replace(/(?<![\d.,])\d{4}(?:[\s-]?\d{4}){2,3}(?:[\s-]?\d{1,3})?(?![\d.,])/g, '••••')
    .replace(/(?<![\d.,])[1-9]\d{10}(?![\d.,])/g, '••••');
}

/** Aynı içerik hep aynı kimliği alır; ekstrenin ikinci kez okunduğu buradan anlaşılır. */
export function contentId(prefix: string, text: string): string {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b) ^ (b >>> 13);
  }
  return `${prefix}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ccedil: 'ç', Ccedil: 'Ç', ouml: 'ö', Ouml: 'Ö',
  uuml: 'ü', Uuml: 'Ü', scedil: 'ş', Scedil: 'Ş', gbreve: 'ğ', Gbreve: 'Ğ', inodot: 'ı', imath: 'ı', Idot: 'İ',
  zwnj: '', shy: '',
};

const fromCode = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '');

/** Mailin ya da HTML dosyasının okunan yazısı: tablo satırı satır, hücreler sütun olur. */
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<\/t[dh]\s*>/gi, '   ')
    .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/h[1-6]|\/table)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (whole, decimal, hex, name) =>
      decimal ? fromCode(Number(decimal)) : hex ? fromCode(parseInt(hex, 16)) : (ENTITIES[name] ?? whole)
    )
    .replace(/[\u00a0\u200b\u200c\ufeff]/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join('\n');
}
