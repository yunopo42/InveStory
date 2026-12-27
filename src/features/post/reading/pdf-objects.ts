import { Inflate, Unzlib } from 'fflate';

/**
 * PDF dosyasının nesneleri. Yalnızca yazı çıkarmaya yetecek kadarını okur; resim, yazı tipi çizimi ve
 * form alanlarıyla ilgilenmez.
 */
export type PdfValue = number | string | boolean | null | PdfName | PdfRef | PdfBytes | PdfValue[] | PdfDict;
export type PdfDict = { [key: string]: PdfValue };

export class PdfName {
  constructor(readonly name: string) {}
}
export class PdfRef {
  constructor(readonly id: number) {}
}
/** Yazı ve onaltılık yazı; her karakter bir bayttır. */
export class PdfBytes {
  constructor(readonly bytes: string) {}
}
export class PdfKeyword {
  constructor(readonly word: string) {}
}

export class LockedPdf extends Error {}

const SPACE = /[\0\t\n\f\r ]/;
const DELIMITER = /[()<>[\]{}/%\0\t\n\f\r ]/;
const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
/** Bozuk ya da kötü niyetli dosya iç içe binlerce liste açamasın. */
const MAX_DEPTH = 60;
/** Açılmış hâli bundan büyük akış okunmaz; ekstre sayfaları birkaç yüz kilobayttır. */
const MAX_STREAM = 24 * 1024 * 1024;

/** Sırayla PDF değerlerini okur. Hem nesneler hem sayfa komutları bununla okunur. */
export class PdfLexer {
  constructor(
    readonly text: string,
    public at = 0
  ) {}

  private skipSpace() {
    for (;;) {
      while (this.at < this.text.length && SPACE.test(this.text[this.at])) this.at += 1;
      if (this.text[this.at] !== '%') return;
      while (this.at < this.text.length && !/[\r\n]/.test(this.text[this.at])) this.at += 1;
    }
  }

  /** Sıradaki değer ya da komut. Metin bitince `undefined`. */
  next(depth = 0): PdfValue | PdfKeyword | undefined {
    this.skipSpace();
    const { text } = this;
    const char = text[this.at];
    if (char === undefined) return undefined;
    if (depth > MAX_DEPTH) throw new Error('PDF çok derin.');

    if (char === '/') return this.name();
    if (char === '(') return this.string();
    if (char === '[') {
      this.at += 1;
      const items: PdfValue[] = [];
      for (;;) {
        this.skipSpace();
        if (this.at >= text.length) return items;
        if (text[this.at] === ']') {
          this.at += 1;
          return items;
        }
        const item = this.next(depth + 1);
        if (item instanceof PdfKeyword) {
          if (item.word === 'R') this.reference(items);
        } else if (item !== undefined) items.push(item);
      }
    }
    if (char === '<') return text[this.at + 1] === '<' ? this.dict(depth) : this.hex();
    if (char === '>' || char === ']' || char === '{' || char === '}' || char === ')') {
      this.at += text.startsWith('>>', this.at) ? 2 : 1;
      return new PdfKeyword(char);
    }

    const start = this.at;
    while (this.at < text.length && !DELIMITER.test(text[this.at])) this.at += 1;
    const word = text.slice(start, this.at);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) return Number(word);
    if (word === 'true' || word === 'false') return word === 'true';
    if (word === 'null') return null;
    return new PdfKeyword(word);
  }

  /** `12 0 R`: listenin sonundaki iki sayı, tek bir göndermeye dönüşür. */
  private reference(items: PdfValue[]) {
    const [id] = items.splice(-2);
    if (typeof id === 'number') items.push(new PdfRef(id));
  }

  private name(): PdfName {
    const start = this.at + 1;
    this.at = start;
    while (this.at < this.text.length && !DELIMITER.test(this.text[this.at])) this.at += 1;
    const raw = this.text.slice(start, this.at);
    return new PdfName(raw.replace(/#([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
  }

  private string(): PdfBytes {
    const { text } = this;
    let result = '';
    let depth = 1;
    this.at += 1;
    for (; this.at < text.length; this.at += 1) {
      const char = text[this.at];
      if (char === '\\') {
        this.at += 1;
        const next = text[this.at];
        const octal = /^[0-7]{1,3}/.exec(text.slice(this.at, this.at + 3));
        if (octal) {
          result += String.fromCharCode(parseInt(octal[0], 8) & 255);
          this.at += octal[0].length - 1;
        } else if (next === '\r') {
          if (text[this.at + 1] === '\n') this.at += 1;
        } else if (next !== '\n') result += ESCAPES[next] ?? next ?? '';
        continue;
      }
      if (char === '(') depth += 1;
      if (char === ')') {
        depth -= 1;
        if (depth === 0) {
          this.at += 1;
          break;
        }
      }
      result += char;
    }
    return new PdfBytes(result);
  }

  private hex(): PdfBytes {
    const end = this.text.indexOf('>', this.at);
    const stop = end < 0 ? this.text.length : end;
    const digits = this.text.slice(this.at + 1, stop).replace(/[^0-9a-fA-F]/g, '');
    this.at = stop + 1;
    let result = '';
    for (let i = 0; i < digits.length; i += 2) {
      result += String.fromCharCode(parseInt(digits.slice(i, i + 2).padEnd(2, '0'), 16));
    }
    return new PdfBytes(result);
  }

  private dict(depth: number): PdfDict {
    this.at += 2;
    const items: PdfValue[] = [];
    for (;;) {
      this.skipSpace();
      if (this.at >= this.text.length) break;
      if (this.text.startsWith('>>', this.at)) {
        this.at += 2;
        break;
      }
      const item = this.next(depth + 1);
      if (item instanceof PdfKeyword) {
        if (item.word === 'R') this.reference(items);
        else if (item.word === 'endobj' || item.word === 'stream') break;
      } else if (item !== undefined) items.push(item);
    }
    const dict: PdfDict = Object.create(null);
    for (let i = 0; i + 1 < items.length; i += 2) {
      const key = items[i];
      if (key instanceof PdfName) dict[key.name] = items[i + 1];
    }
    return dict;
  }
}

export const isDict = (value: unknown): value is PdfDict =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof PdfName) &&
  !(value instanceof PdfRef) &&
  !(value instanceof PdfBytes);

/** Baytları, her karakteri bir bayt olan yazıya çevirir. */
export function toLatin1(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return parts.join('');
}

interface PdfObject {
  value: PdfValue;
  /** Nesnenin akışı varsa dosyadaki ham hâli. */
  stream?: Uint8Array;
}

export class PdfFile {
  private readonly objects = new Map<number, PdfObject>();

  constructor(bytes: Uint8Array) {
    const text = toLatin1(bytes);
    if (!/%PDF-\d/.test(text.slice(0, 1024))) throw new Error('Bu bir PDF değil.');

    // Nesne tablosu bozuk ya da sıkıştırılmış olabilir; nesneler dosyada baştan sona aranır. Sonradan
    // yazılan aynı numaralı nesne öncekinin yerine geçer.
    const opening = /(\d+)[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+obj\b/g;
    for (let match = opening.exec(text); match; match = opening.exec(text)) {
      const lexer = new PdfLexer(text, match.index + match[0].length);
      const value = lexer.next();
      if (value === undefined || value instanceof PdfKeyword) continue;
      const object: PdfObject = { value };
      const start = /^[\0\t\n\f\r ]*stream(\r\n|\n|\r)/.exec(text.slice(lexer.at, lexer.at + 40));
      if (isDict(value) && start) {
        const from = lexer.at + start[0].length;
        const length = typeof value.Length === 'number' ? value.Length : -1;
        const declared = length >= 0 && /^\s*endstream/.test(text.slice(from + length, from + length + 20));
        const found = declared ? from + length : text.indexOf('endstream', from);
        const to = found < 0 ? text.length : found;
        object.stream = bytes.subarray(from, to);
        opening.lastIndex = to;
      } else opening.lastIndex = Math.max(opening.lastIndex, lexer.at);
      this.objects.set(Number(match[1]), object);
    }

    const locked = /\/Encrypt[\0\t\n\f\r ]*(\d+[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R|<<)/;
    const trailers = text.match(/trailer[\0\t\n\f\r ]*<<[\s\S]{0,2000}?startxref/g) ?? [];
    const crossReferences = [...this.objects.values()].map(({ value }) => value).filter(isDict);
    if (
      trailers.some((trailer) => locked.test(trailer)) ||
      crossReferences.some((dict) => nameOf(dict.Type) === 'XRef' && dict.Encrypt !== undefined)
    ) {
      throw new LockedPdf('PDF parolalı.');
    }
    this.openObjectStreams();
  }

  /** Yeni PDF'ler nesnelerin çoğunu sıkıştırılmış akışların içinde tutar. */
  private openObjectStreams() {
    for (const [, object] of [...this.objects]) {
      const dict = object.value;
      if (!isDict(dict) || nameOf(dict.Type) !== 'ObjStm') continue;
      const content = this.decode(object);
      const first = this.get(dict.First);
      const count = this.get(dict.N);
      if (content === null || typeof first !== 'number' || typeof count !== 'number') continue;
      const head = new PdfLexer(content.slice(0, first));
      for (let i = 0; i < count; i += 1) {
        const id = head.next();
        const offset = head.next();
        if (typeof id !== 'number' || typeof offset !== 'number') break;
        const value = new PdfLexer(content, first + offset).next();
        if (value !== undefined && !(value instanceof PdfKeyword) && !this.objects.has(id)) {
          this.objects.set(id, { value });
        }
      }
    }
  }

  /** Göndermeyse gösterdiği değeri verir. */
  get(value: PdfValue | undefined): PdfValue | undefined {
    let current = value;
    for (let i = 0; current instanceof PdfRef && i < 20; i += 1) current = this.objects.get(current.id)?.value;
    return current instanceof PdfRef ? undefined : current;
  }

  dict(value: PdfValue | undefined): PdfDict | null {
    const found = this.get(value);
    return isDict(found) ? found : null;
  }

  array(value: PdfValue | undefined): PdfValue[] {
    const found = this.get(value);
    return Array.isArray(found) ? found : [];
  }

  /** Göndermenin akışı, açılmış hâliyle. Desteklenmeyen sıkıştırmada `null`. */
  stream(value: PdfValue | undefined): string | null {
    if (!(value instanceof PdfRef)) return null;
    const object = this.objects.get(value.id);
    if (!object) return null;
    if (object.value instanceof PdfRef) return this.stream(object.value);
    return this.decode(object);
  }

  private decode({ value, stream }: PdfObject): string | null {
    if (!isDict(value) || !stream) return null;
    const single = this.get(value.Filter);
    const filters = (Array.isArray(single) ? single : [single]).map((item) => nameOf(this.get(item)));
    let data: Uint8Array = stream;
    try {
      for (const filter of filters) {
        if (filter === null) continue;
        if (filter === 'FlateDecode' || filter === 'Fl') data = inflate(data);
        else if (filter === 'ASCIIHexDecode' || filter === 'AHx') data = fromHex(data);
        else if (filter === 'ASCII85Decode' || filter === 'A85') data = fromAscii85(data);
        else return null;
      }
    } catch {
      return null;
    }
    const parms = this.get(value.DecodeParms);
    const predictor = this.dict(Array.isArray(parms) ? parms.at(-1) : parms);
    if (predictor && typeof predictor.Predictor === 'number' && predictor.Predictor >= 10) {
      data = undoPngPredictor(data, typeof predictor.Columns === 'number' ? predictor.Columns : 1);
    }
    return toLatin1(data);
  }

  /** Sayfaların nesneleri, okuma sırasıyla. */
  pages(): PdfDict[] {
    const values = [...this.objects.values()].map(({ value }) => value).filter(isDict);
    const catalog = values.filter((dict) => nameOf(this.get(dict.Type)) === 'Catalog').at(-1);
    const pages: PdfDict[] = [];
    const seen = new Set<PdfDict>();
    const visit = (value: PdfValue | undefined, inherited: PdfDict) => {
      const node = this.dict(value);
      if (!node || seen.has(node)) return;
      seen.add(node);
      const withResources: PdfDict = { ...node };
      if (withResources.Resources === undefined && inherited.Resources !== undefined) {
        withResources.Resources = inherited.Resources;
      }
      if (node.Kids !== undefined) this.array(node.Kids).forEach((kid) => visit(kid, withResources));
      else pages.push(withResources);
    };
    if (catalog) visit(catalog.Pages, {});
    return pages.length > 0 ? pages : values.filter((dict) => nameOf(this.get(dict.Type)) === 'Page');
  }
}

export function nameOf(value: PdfValue | undefined): string | null {
  return value instanceof PdfName ? value.name : null;
}

const CHUNK = 16 * 1024;

/** Parça parça açar: küçük bir dosya açılınca belleği dolduramasın. */
function inflate(data: Uint8Array): Uint8Array {
  const zlib = (data[0] & 15) === 8 && ((data[0] << 8) | data[1]) % 31 === 0;
  const parts: Uint8Array[] = [];
  let total = 0;
  const keep = (part: Uint8Array) => {
    total += part.length;
    parts.push(part);
  };
  const stream = zlib ? new Unzlib(keep) : new Inflate(keep);
  try {
    for (let i = 0; i < data.length && total <= MAX_STREAM; i += CHUNK) {
      stream.push(data.subarray(i, i + CHUNK), i + CHUNK >= data.length);
    }
  } catch (error) {
    // Sonu kesik akışın okunabilen kısmı yine de işe yarar; eksik satırı toplam denetimi yakalar.
    if (total === 0) throw error;
  }
  if (total > MAX_STREAM) throw new Error('PDF akışı çok büyük.');
  const result = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    result.set(part, at);
    at += part.length;
  }
  return result;
}

function fromHex(data: Uint8Array): Uint8Array {
  const digits = toLatin1(data).split('>')[0].replace(/[^0-9a-fA-F]/g, '');
  const result = new Uint8Array(Math.ceil(digits.length / 2));
  for (let i = 0; i < result.length; i += 1) {
    result[i] = parseInt(digits.slice(i * 2, i * 2 + 2).padEnd(2, '0'), 16);
  }
  return result;
}

function fromAscii85(data: Uint8Array): Uint8Array {
  const text = toLatin1(data).split('~')[0].replace(/\s/g, '').replace(/z/g, '!!!!!');
  const result: number[] = [];
  for (let i = 0; i < text.length; i += 5) {
    const group = text.slice(i, i + 5);
    let value = 0;
    for (const char of group.padEnd(5, 'u')) value = value * 85 + (char.charCodeAt(0) - 33);
    const bytes = [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
    result.push(...bytes.slice(0, group.length - 1));
  }
  return Uint8Array.from(result);
}

function undoPngPredictor(data: Uint8Array, columns: number): Uint8Array {
  const rows = Math.floor(data.length / (columns + 1));
  const result = new Uint8Array(rows * columns);
  for (let row = 0; row < rows; row += 1) {
    const kind = data[row * (columns + 1)];
    for (let i = 0; i < columns; i += 1) {
      const raw = data[row * (columns + 1) + 1 + i];
      const left = i > 0 ? result[row * columns + i - 1] : 0;
      const up = row > 0 ? result[(row - 1) * columns + i] : 0;
      const corner = row > 0 && i > 0 ? result[(row - 1) * columns + i - 1] : 0;
      const add = [0, left, up, Math.floor((left + up) / 2), paeth(left, up, corner)][kind] ?? 0;
      result[row * columns + i] = (raw + add) & 255;
    }
  }
  return result;
}

function paeth(left: number, up: number, corner: number): number {
  const guess = left + up - corner;
  const distances = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
  if (distances[0] <= distances[1] && distances[0] <= distances[2]) return left;
  return distances[1] <= distances[2] ? up : corner;
}
