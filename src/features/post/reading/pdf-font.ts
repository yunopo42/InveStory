import { nameOf, PdfBytes, PdfKeyword, PdfLexer, type PdfDict, type PdfFile, type PdfValue } from './pdf-objects';

/** Yazının tek harfi: okunuşu, eni (yazı boyunun oranı) ve sözcük boşluğu olup olmadığı. */
export interface Glyph {
  text: string;
  width: number;
  space: boolean;
}

export interface PdfFont {
  read(bytes: string): Glyph[];
}

/** Windows'un Batı Avrupa tablosunun 128-159 arası; kalanı Unicode ile aynıdır. */
const WIN_ANSI =
  '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
/** Adıyla verilen harflerden ekstrede geçebilecekler. Tek harfli adlar kendileridir. */
const GLYPHS: Record<string, string> = {
  space: ' ', nbspace: ' ', period: '.', comma: ',', hyphen: '-', minus: '-', plus: '+', slash: '/', colon: ':',
  semicolon: ';', parenleft: '(', parenright: ')', asterisk: '*', ampersand: '&', percent: '%', quotesingle: "'",
  quoteright: '’', quoteleft: '‘', quotedbl: '"', exclam: '!', question: '?', at: '@', numbersign: '#', equal: '=',
  underscore: '_', endash: '–', emdash: '—', bullet: '•', zero: '0', one: '1', two: '2', three: '3', four: '4',
  five: '5', six: '6', seven: '7', eight: '8', nine: '9', Gbreve: 'Ğ', gbreve: 'ğ', Idotaccent: 'İ', Idot: 'İ',
  dotlessi: 'ı', Scedilla: 'Ş', scedilla: 'ş', Scommaaccent: 'Ş', scommaaccent: 'ş', Ccedilla: 'Ç', ccedilla: 'ç',
  Odieresis: 'Ö', odieresis: 'ö', Udieresis: 'Ü', udieresis: 'ü', Acircumflex: 'Â', acircumflex: 'â', icircumflex: 'î',
  ucircumflex: 'û', Euro: '€', fi: 'fi', fl: 'fl',
};

const winAnsi = (code: number) =>
  code >= 128 && code < 160 ? WIN_ANSI[code - 128] : String.fromCharCode(code);

function glyphText(name: string): string | null {
  if (GLYPHS[name]) return GLYPHS[name];
  if (name.length === 1) return name;
  const unicode = /^(?:uni|u)([0-9A-Fa-f]{4,6})$/.exec(name);
  return unicode ? String.fromCodePoint(Math.min(0x10ffff, parseInt(unicode[1], 16))) : null;
}

const codeOf = (bytes: string) => {
  let code = 0;
  for (let i = 0; i < bytes.length; i += 1) code = code * 256 + bytes.charCodeAt(i);
  return code;
};

function utf16(bytes: string): string {
  let result = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) result += String.fromCharCode(codeOf(bytes.slice(i, i + 2)));
  return result;
}

/** `ToUnicode`: yazı tipindeki kodların okunuşu. */
function readToUnicode(content: string): { texts: Map<number, string>; size: number | null } {
  const texts = new Map<number, string>();
  let size: number | null = null;
  const lexer = new PdfLexer(content);
  let pending: PdfValue[] = [];
  for (let item = lexer.next(); item !== undefined; item = lexer.next()) {
    if (!(item instanceof PdfKeyword)) {
      pending.push(item);
      continue;
    }
    if (item.word === 'endcodespacerange') {
      for (const value of pending) if (value instanceof PdfBytes) size = Math.max(size ?? 0, value.bytes.length);
    } else if (item.word === 'endbfchar') {
      for (let i = 0; i + 1 < pending.length; i += 2) {
        const [from, to] = [pending[i], pending[i + 1]];
        if (from instanceof PdfBytes && to instanceof PdfBytes) texts.set(codeOf(from.bytes), utf16(to.bytes));
      }
    } else if (item.word === 'endbfrange') {
      for (let i = 0; i + 2 < pending.length; i += 3) {
        const [first, last, to] = [pending[i], pending[i + 1], pending[i + 2]];
        if (!(first instanceof PdfBytes) || !(last instanceof PdfBytes)) continue;
        const start = codeOf(first.bytes);
        const count = Math.min(65536, codeOf(last.bytes) - start + 1);
        for (let k = 0; k < count; k += 1) {
          const target = Array.isArray(to) ? to[k] : to;
          if (!(target instanceof PdfBytes)) break;
          const text = utf16(target.bytes);
          const shifted = Array.isArray(to)
            ? text
            : text.slice(0, -1) + String.fromCharCode(text.charCodeAt(text.length - 1) + k);
          texts.set(start + k, shifted);
        }
      }
    }
    pending = [];
  }
  return { texts, size };
}

export function readFont(file: PdfFile, dict: PdfDict): PdfFont {
  const unicode = file.stream(dict.ToUnicode);
  const { texts, size } = unicode === null ? { texts: new Map<number, string>(), size: null } : readToUnicode(unicode);
  return nameOf(file.get(dict.Subtype)) === 'Type0'
    ? compositeFont(file, dict, texts, size ?? 2)
    : simpleFont(file, dict, texts);
}

function simpleFont(file: PdfFile, dict: PdfDict, texts: Map<number, string>): PdfFont {
  const named = new Map<number, string>();
  let code = 0;
  for (const item of file.array(file.dict(dict.Encoding)?.Differences)) {
    const value = file.get(item);
    if (typeof value === 'number') code = value;
    else {
      const text = glyphText(nameOf(value) ?? '');
      if (text !== null) named.set(code, text);
      code += 1;
    }
  }
  const first = file.get(dict.FirstChar);
  const start = typeof first === 'number' ? first : 0;
  const widths = file.array(dict.Widths).map((item) => file.get(item));
  // Type3 yazı tipinde en, kendi ölçüsündedir.
  const matrix = file.array(dict.FontMatrix).map((item) => file.get(item));
  const scale = typeof matrix[0] === 'number' ? matrix[0] : 0.001;

  return {
    read: (bytes) =>
      Array.from(bytes, (char) => {
        const value = char.charCodeAt(0);
        const width = widths[value - start];
        return {
          text: texts.get(value) ?? named.get(value) ?? winAnsi(value),
          width: typeof width === 'number' ? width * scale : 0.5,
          space: value === 32,
        };
      }),
  };
}

function compositeFont(file: PdfFile, dict: PdfDict, texts: Map<number, string>, size: number): PdfFont {
  const descendant = file.dict(file.array(dict.DescendantFonts)[0]);
  const fallback = file.get(descendant?.DW);
  const widths = new Map<number, number>();
  const list = file.array(descendant?.W).map((item) => file.get(item));
  for (let i = 0; i < list.length; ) {
    const from = list[i];
    const next = list[i + 1];
    if (typeof from !== 'number') break;
    if (Array.isArray(next)) {
      next.forEach((item, k) => {
        const width = file.get(item);
        if (typeof width === 'number') widths.set(from + k, width);
      });
      i += 2;
    } else {
      const width = list[i + 2];
      if (typeof next !== 'number' || typeof width !== 'number') break;
      for (let k = from; k <= Math.min(next, from + 65535); k += 1) widths.set(k, width);
      i += 3;
    }
  }

  return {
    read: (bytes) => {
      const glyphs: Glyph[] = [];
      for (let i = 0; i < bytes.length; i += size) {
        const code = codeOf(bytes.slice(i, i + size));
        glyphs.push({
          text: texts.get(code) ?? '',
          width: (widths.get(code) ?? (typeof fallback === 'number' ? fallback : 1000)) / 1000,
          space: size === 1 && code === 32,
        });
      }
      return glyphs;
    },
  };
}
