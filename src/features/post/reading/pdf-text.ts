import { readFont, type PdfFont } from './pdf-font';
import { nameOf, PdfBytes, PdfFile, PdfKeyword, PdfLexer, type PdfDict, type PdfValue } from './pdf-objects';

/** Satırdaki sütunlar bu kadar boşlukla ayrılır; okuyucu sütunu buradan tanır. */
export const COLUMN_GAP = '   ';
/** Ekstre bundan uzun olmaz; yanlış seçilmiş bir kitap telefonu dakikalarca meşgul etmesin. */
const MAX_PAGES = 60;

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

interface Piece {
  text: string;
  x: number;
  end: number;
  y: number;
  size: number;
}

interface GraphicsState {
  matrix: Matrix;
  font: PdfFont | null;
  size: number;
  charSpace: number;
  wordSpace: number;
  scale: number;
  leading: number;
  rise: number;
}

/** PDF'in yazısı, sayfada göründüğü satırlarla. Yazısı olmayan (taranmış) dosyada boş liste. */
export function pdfLines(bytes: Uint8Array): string[] {
  const file = new PdfFile(bytes);
  const fonts = new Map<PdfDict, PdfFont>();
  return file
    .pages()
    .slice(0, MAX_PAGES)
    .flatMap((page) => {
      const pieces: Piece[] = [];
      const rotation = file.get(page.Rotate);
      drawContent(file, contentOf(file, page), file.dict(page.Resources), turned(rotation), fonts, pieces, 0);
      return toLines(pieces);
    });
}

/** Yan duran sayfada satırlar da yan durur; yazı düz okunacak biçimde çevrilir. */
function turned(rotation: PdfValue | undefined): Matrix {
  const angle = typeof rotation === 'number' ? ((rotation % 360) + 360) % 360 : 0;
  if (angle === 90) return [0, -1, 1, 0, 0, 0];
  if (angle === 180) return [-1, 0, 0, -1, 0, 0];
  if (angle === 270) return [0, 1, -1, 0, 0, 0];
  return IDENTITY;
}

function contentOf(file: PdfFile, page: PdfDict): string {
  const contents = page.Contents;
  const parts = Array.isArray(file.get(contents)) ? file.array(contents) : [contents];
  return parts.map((part) => file.stream(part) ?? '').join('\n');
}

function drawContent(
  file: PdfFile,
  content: string,
  resources: PdfDict | null,
  start: Matrix,
  fonts: Map<PdfDict, PdfFont>,
  pieces: Piece[],
  depth: number
) {
  const lexer = new PdfLexer(content);
  const fontList = file.dict(resources?.Font);
  const formList = file.dict(resources?.XObject);
  let state: GraphicsState = {
    matrix: start,
    font: null,
    size: 1,
    charSpace: 0,
    wordSpace: 0,
    scale: 1,
    leading: 0,
    rise: 0,
  };
  const saved: GraphicsState[] = [];
  let line = IDENTITY;
  let cursor = IDENTITY;
  let args: PdfValue[] = [];

  const number = (index: number) => {
    const value = args[index];
    return typeof value === 'number' ? value : 0;
  };
  const move = (x: number, y: number) => {
    line = multiply([1, 0, 0, 1, x, y], line);
    cursor = line;
  };
  const show = (value: PdfValue | undefined) => {
    if (!(value instanceof PdfBytes) || !state.font) return;
    for (const glyph of state.font.read(value.bytes)) {
      const at = multiply([state.size * state.scale, 0, 0, state.size, 0, state.rise], multiply(cursor, state.matrix));
      const advance =
        (glyph.width * state.size + state.charSpace + (glyph.space ? state.wordSpace : 0)) * state.scale;
      const next = multiply([1, 0, 0, 1, advance, 0], cursor);
      const end = multiply(next, state.matrix);
      // Eğik filigran yazısı satırlara karışmaz.
      if (glyph.text !== '' && Math.abs(at[1]) <= Math.abs(at[0]) * 0.2) {
        pieces.push({ text: glyph.text, x: at[4], end: end[4], y: at[5], size: Math.hypot(at[2], at[3]) });
      }
      cursor = next;
    }
  };

  for (let item = lexer.next(); item !== undefined; item = lexer.next()) {
    if (!(item instanceof PdfKeyword)) {
      args.push(item);
      continue;
    }
    switch (item.word) {
      case 'q':
        saved.push({ ...state });
        break;
      case 'Q':
        state = saved.pop() ?? state;
        break;
      case 'cm':
        state.matrix = multiply([number(0), number(1), number(2), number(3), number(4), number(5)], state.matrix);
        break;
      case 'BT':
        line = IDENTITY;
        cursor = IDENTITY;
        break;
      case 'Tf': {
        const dict = file.dict(fontList?.[nameOf(args[0]) ?? '']);
        if (dict && !fonts.has(dict)) fonts.set(dict, readFont(file, dict));
        state.font = dict ? (fonts.get(dict) ?? null) : null;
        state.size = number(1);
        break;
      }
      case 'Tc':
        state.charSpace = number(0);
        break;
      case 'Tw':
        state.wordSpace = number(0);
        break;
      case 'Tz':
        state.scale = number(0) / 100;
        break;
      case 'TL':
        state.leading = number(0);
        break;
      case 'Ts':
        state.rise = number(0);
        break;
      case 'Td':
        move(number(0), number(1));
        break;
      case 'TD':
        state.leading = -number(1);
        move(number(0), number(1));
        break;
      case 'Tm':
        line = [number(0), number(1), number(2), number(3), number(4), number(5)];
        cursor = line;
        break;
      case 'T*':
        move(0, -state.leading);
        break;
      case 'Tj':
        show(args[0]);
        break;
      case "'":
        move(0, -state.leading);
        show(args[0]);
        break;
      case '"':
        state.wordSpace = number(0);
        state.charSpace = number(1);
        move(0, -state.leading);
        show(args[2]);
        break;
      case 'TJ':
        for (const part of Array.isArray(args[0]) ? args[0] : []) {
          if (typeof part === 'number') {
            cursor = multiply([1, 0, 0, 1, (-part / 1000) * state.size * state.scale, 0], cursor);
          } else show(part);
        }
        break;
      case 'Do': {
        const form = formList?.[nameOf(args[0]) ?? ''];
        const dict = file.dict(form);
        if (dict && depth < 6 && nameOf(file.get(dict.Subtype)) === 'Form') {
          const own = file.array(dict.Matrix).map((value) => file.get(value));
          const matrix = own.length === 6 && own.every((value) => typeof value === 'number') ? (own as Matrix) : IDENTITY;
          drawContent(
            file,
            file.stream(form) ?? '',
            file.dict(dict.Resources) ?? resources,
            multiply(matrix, state.matrix),
            fonts,
            pieces,
            depth + 1
          );
        }
        break;
      }
      case 'ID': {
        // Sayfaya gömülü küçük resim: baytları komut sanılmasın.
        const end = content.slice(lexer.at).search(/[\s]EI[\s]/);
        lexer.at = end < 0 ? content.length : lexer.at + end + 3;
        break;
      }
    }
    args = [];
  }
}

/** Aynı yükseklikteki parçaları soldan sağa birleştirir. */
function toLines(pieces: readonly Piece[]): string[] {
  const rows: { y: number; size: number; pieces: Piece[] }[] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - piece.y) <= Math.max(row.size, piece.size) * 0.4) row.pieces.push(piece);
    else rows.push({ y: piece.y, size: piece.size, pieces: [piece] });
  }
  return rows
    .map((row) => {
      let text = '';
      let end: number | null = null;
      let last: Piece | null = null;
      for (const piece of row.pieces.sort((a, b) => a.x - b.x)) {
        // Kalın görünsün diye üst üste iki kez basılan harf bir kez okunur.
        if (last && last.text === piece.text && Math.abs(last.x - piece.x) < piece.size * 0.08) continue;
        const gap = end === null ? 0 : piece.x - end;
        if (gap > piece.size * 0.9) text += COLUMN_GAP;
        else if (gap > piece.size * 0.15) text += ' ';
        text += piece.text;
        end = Math.max(end ?? piece.end, piece.end);
        last = piece;
      }
      return text.replace(/\u00a0/g, ' ').trim();
    })
    .filter((text) => text !== '');
}
