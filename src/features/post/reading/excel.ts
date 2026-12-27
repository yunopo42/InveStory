import { strFromU8, unzipSync } from 'fflate';

import { htmlToText } from './text';

/** Açılmış hâli bundan büyük dosya okunmaz; küçük bir dosya belleği dolduramasın. */
const MAX_PART = 16 * 1024 * 1024;

/** Excel dosyasının (.xlsx) sayfalarındaki hücreler. Sayılar "1234,50" biçiminde gelir. */
export function excelRows(bytes: Uint8Array): string[][] {
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) =>
      originalSize < MAX_PART && /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(name),
  });
  const shared = files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : '';
  const strings = [...shared.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(([, item]) => textOf(item));
  return Object.keys(files)
    .filter((name) => name.includes('worksheets/'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .flatMap((name) => sheetRows(strFromU8(files[name]), strings));
}

/** Biçimli hücrede yazı birkaç `<t>` parçasına bölünür. */
const textOf = (xml: string) =>
  [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(([, text]) => htmlToText(text)).join('');

function sheetRows(xml: string, strings: readonly string[]): string[][] {
  return [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) => {
    const cells: string[] = [];
    for (const [, attributes, body = ''] of row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const letters = /\br="([A-Z]{1,3})\d+"/.exec(attributes)?.[1];
      const kind = /\bt="(\w+)"/.exec(attributes)?.[1] ?? 'n';
      const value = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '';
      const column = letters ? columnIndex(letters) : cells.length;
      if (column > 60) continue;
      while (cells.length < column) cells.push('');
      cells[column] =
        kind === 's' ? (strings[Number(value)] ?? '')
        : kind === 'inlineStr' ? textOf(body)
        : kind === 'n' && value !== '' ? decimal(Number(value))
        : htmlToText(value);
    }
    return cells;
  });
}

const columnIndex = (letters: string) =>
  Array.from(letters).reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

const decimal = (value: number) => (Number.isFinite(value) ? value.toFixed(2).replace('.', ',') : '');
