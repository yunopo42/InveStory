import type { DateString } from '@/shared/types';

import { excelRows } from './excel';
import { LockedPdf } from './pdf-objects';
import { pdfLines } from './pdf-text';
import { readStatementRows, readStatementText, type StatementReading } from './read-statement';
import { contentId, htmlToText } from './text';

export type FileReading =
  | { ok: true; reading: StatementReading; contentId: string }
  /** Kullanıcıya gösterilecek açıklama. */
  | { ok: false; error: string };

/** Ekstreler birkaç yüz kilobayttır; yanlışlıkla seçilen film telefonu kilitlemesin. */
export const MAX_FILE_BYTES = 12 * 1024 * 1024;

const PASTE = 'Ekstredeki satırları kopyalayıp "Yazıyı yapıştır" ile de verebilirsin.';
const NOTHING = `Burada tarihli ve tutarlı bir satır bulamadım. ${PASTE}`;

/** Dosyanın türünü adından değil içeriğinden anlar: bazı bankalar HTML'i .xls diye verir. */
export function readStatementFile(bytes: Uint8Array, today: DateString): FileReading {
  if (bytes.length === 0) return { ok: false, error: 'Dosya boş.' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'Bu dosya ekstre olmak için çok büyük.' };
  const starts = (...head: number[]) => head.every((value, index) => bytes[index] === value);

  try {
    if (starts(0x25, 0x50, 0x44, 0x46)) {
      const lines = pdfLines(bytes);
      if (lines.length === 0) {
        return { ok: false, error: `Bu PDF bir fotoğraf, içinde okunacak yazı yok. ${PASTE}` };
      }
      return found(lines.join('\n'), today);
    }
    if (starts(0x50, 0x4b, 0x03, 0x04)) {
      const rows = excelRows(bytes);
      const text = rows.map((row) => row.join('   ')).join('\n');
      const reading = readStatementRows(rows, today) ?? readStatementText(text, today);
      return result(reading, text);
    }
  } catch (error) {
    if (error instanceof LockedPdf) {
      return {
        ok: false,
        error: `Bu PDF parolalı. Parolanı istemem; bankandan parolasız kopyasını al. ${PASTE}`,
      };
    }
    return { ok: false, error: `Dosyayı açamadım. ${PASTE}` };
  }
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) {
    return { ok: false, error: 'Bu eski Excel biçimini okuyamıyorum. Dosyayı .xlsx ya da CSV olarak kaydet.' };
  }
  if (starts(0xff, 0xd8) || starts(0x89, 0x50)) {
    return { ok: false, error: `Fotoğraftan henüz okuyamıyorum. ${PASTE}` };
  }
  const text = decodeText(bytes);
  return found(/<(html|table|body|div|!doctype)\b/i.test(text) ? htmlToText(text) : text, today);
}

/** Yapıştırılan yazı. */
export function readPastedText(text: string, today: DateString): FileReading {
  return found(text, today);
}

const found = (text: string, today: DateString) => result(readStatementText(text, today), text);

function result(reading: StatementReading, text: string): FileReading {
  if (reading.lines.length === 0) return { ok: false, error: NOTHING };
  return { ok: true, reading, contentId: contentId('st', text.replace(/\s+/g, ' ').trim()) };
}

/** Windows'un Türkçe tablosunun 128-159 arası ve Türkçe harfleri; kalanı Unicode ile aynıdır. */
const WIN_TURKISH: Record<number, string> = {
  0x80: '€', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—',
  0xd0: 'Ğ', 0xdd: 'İ', 0xde: 'Ş', 0xf0: 'ğ', 0xfd: 'ı', 0xfe: 'ş',
};

/** UTF-8 ya da UTF-16 değilse bankaların CSV'de kullandığı Windows Türkçe tablosuyla okur. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    let text = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) text += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
    return text;
  }
  const utf8 = decodeUtf8(bytes);
  if (utf8 !== null) return utf8.replace(/^\ufeff/, '');
  return Array.from(bytes, (byte) => WIN_TURKISH[byte] ?? String.fromCharCode(byte)).join('');
}

function decodeUtf8(bytes: Uint8Array): string | null {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; ) {
    const byte = bytes[i];
    const extra = byte < 0x80 ? 0 : byte >> 5 === 6 ? 1 : byte >> 4 === 14 ? 2 : byte >> 3 === 30 ? 3 : -1;
    if (extra < 0) return null;
    let code = extra === 0 ? byte : byte & (0x3f >> extra);
    for (let k = 1; k <= extra; k += 1) {
      const next = bytes[i + k];
      if (next === undefined || next >> 6 !== 2) return null;
      code = (code << 6) | (next & 0x3f);
    }
    if (code > 0x10ffff) return null;
    parts.push(String.fromCodePoint(code));
    i += extra + 1;
  }
  return parts.join('');
}
