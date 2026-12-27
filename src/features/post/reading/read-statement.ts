import { merchantTitle } from '@/shared/entry/merchants';
import { guessCategory } from '@/shared/entry/parse-sentence';
import { fold } from '@/shared/format/text';
import type {
  DateString,
  DraftDoubt,
  DraftKind,
  Installment,
  Kurus,
  TransactionCategory,
} from '@/shared/types';

import { cellAmount, findAmounts, type Amount } from './amounts';
import { addMonths, findDay } from './days';
import { mask } from './text';

export interface ReadLine {
  kind: DraftKind;
  amountKurus: Kurus;
  date: DateString;
  title: string;
  category: TransactionCategory;
  installment?: Installment;
  doubts: DraftDoubt[];
}

export interface StatementReading {
  lines: ReadLine[];
  /** Kredi kartı ekstresi mi, hesap hareketleri mi. */
  card: boolean;
  /** Satırların toplamı ekstrede yazanı tutmadı. */
  incomplete: boolean;
  /** Toplam ekstrede yazıyordu ve karşılaştırıldı. */
  checked: boolean;
  /** Kart ekstresinde önceki dönemden kalan borç. */
  previousDebtKurus: Kurus | null;
}

type Side = 'in' | 'out';

/** Ekstredeki satır, anlamı çıkarılmadan önceki hâliyle. */
interface RawLine {
  date: DateString;
  guessedYear: boolean;
  text: string;
  amounts: Amount[];
  side: Side | null;
  installment?: Installment;
}

/** Bir satırın devamı en fazla bu kadar alt satıra taşar. */
const MAX_WRAPPED = 3;

/** Ekstrenin yazısını okur. `today`: yılı yazılmamış günler ve ileri tarihler buna göre düzeltilir. */
export function readStatementText(text: string, today: DateString): StatementReading {
  const rows = splitTable(text);
  if (rows) {
    const reading = readStatementRows(rows, today);
    if (reading) return reading;
  }
  const lines = mask(text)
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, '   ').trim())
    .filter((line) => line !== '');
  const raws = readRawLines(lines, statementDay(lines, today));
  // Tek günlü satır, ekstre değil "12.12.2026 saat 14.30" gibi bir cümle olabilir.
  const plain = fold(text);
  const statement = raws.length > 1 || CARD.test(plain) || ACCOUNT.test(plain) || /\d\s?(tl|try|₺)/.test(plain);
  return interpret(statement ? raws : [], lines, today);
}

/** Excel ve CSV satırları. Tanınan başlık yoksa `null`. */
export function readStatementRows(rows: readonly (readonly string[])[], today: DateString): StatementReading | null {
  const cleaned = rows.map((row) => row.map((cell) => mask(cell).trim()));
  const headAt = cleaned.findIndex((row) => findColumns(row) !== null);
  const columns = headAt < 0 ? null : findColumns(cleaned[headAt]);
  if (!columns) return null;
  const lines = cleaned.map((row) => row.filter(Boolean).join('   '));
  const reference = statementDay(lines, today);

  const raws = cleaned.slice(headAt + 1).flatMap((row): RawLine[] => {
    const day = findDay(cellDate(row[columns.date] ?? ''), reference);
    if (!day) return [];
    const read = (index: number) => (index < 0 ? null : cellAmount(row[index] ?? ''));
    const out = read(columns.debit);
    const into = read(columns.credit);
    const single = read(columns.amount);
    const balance = read(columns.balance);
    const amount = out && out.kurus > 0 ? out : into && into.kurus > 0 ? into : single;
    if (!amount) return [];
    const text = columns.text.map((index) => row[index] ?? '').join(' ').trim();
    const side = amount === out && out !== single ? 'out' : amount === into && into !== single ? 'in' : null;
    return [
      {
        date: day.date,
        guessedYear: day.guessedYear,
        text,
        // Ayrı borç ve alacak sütunundaki işaret, yönü ikinci kez söyler; sütun yeter.
        amounts: [side ? { ...amount, sign: null } : amount, ...(balance ? [balance] : [])],
        side,
        installment: findInstallment(`${text} ${row[columns.installment] ?? ''}`, true),
      },
    ];
  });
  return raws.length > 0 ? interpret(raws, lines, today) : null;
}

// --- Tablo ---

interface Columns {
  date: number;
  text: number[];
  amount: number;
  debit: number;
  credit: number;
  balance: number;
  installment: number;
}

function findColumns(row: readonly string[]): Columns | null {
  const heads = row.map((cell) => fold(cell).trim());
  const find = (pattern: RegExp, not = /^$/) =>
    heads.findIndex((head) => head.length < 40 && pattern.test(head) && !not.test(head));
  const date = find(/tarih|^date$/, /son odeme|valor/);
  const amount = find(/tutar|^amount$/, /doviz|orijinal|puan|bonus|usd|eur|kalan/);
  const debit = find(/^borc|cikan|gider|cekilen/);
  const credit = find(/^alacak|giren|gelir|yatan/);
  if (date < 0 || (amount < 0 && (debit < 0 || credit < 0))) return null;
  const described = heads.flatMap((head, index) =>
    /aciklama|isyeri|is yeri|islem adi|islem detay|^islem$|description/.test(head) ? [index] : []
  );
  return {
    date,
    amount,
    debit: amount < 0 ? debit : -1,
    credit: amount < 0 ? credit : -1,
    text: described.length > 0 ? described : heads.flatMap((head, i) => (head === '' ? [i] : [])),
    balance: find(/bakiye|balance/),
    installment: find(/taksit/, /tutar/),
  };
}

/** Excel tarihi sayı olarak tutar: 46359 → 2026-12-03. */
function cellDate(cell: string): string {
  const serial = /^(\d{5})(?:,\d+)?$/.exec(cell);
  if (!serial) return cell;
  return new Date(Date.UTC(1899, 11, 30 + Number(serial[1]))).toISOString().slice(0, 10);
}

/** CSV'yi hücrelere ayırır. Yazı tablo değilse `null`. */
export function splitTable(text: string): string[][] | null {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  for (const separator of [';', '\t', '|', ',']) {
    const rows = lines.map((line) => splitCells(line, separator));
    if (rows.some((row) => row.length >= 3 && findColumns(row) !== null)) return rows;
  }
  return null;
}

function splitCells(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (char === separator && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += char;
  }
  return [...cells, cell];
}

// --- Düz yazı ---

/** Ekstrenin kesildiği gün: yılı yazılmamış satırlar buna göre okunur. */
function statementDay(lines: readonly string[], today: DateString): DateString {
  let labelled: DateString | null = null;
  let latest: DateString | null = null;
  for (const line of lines) {
    const day = findDay(line, today);
    if (!day || day.guessedYear || day.date > today) continue;
    if (latest === null || day.date > latest) latest = day.date;
    if (/hesap kesim|ekstre tarih|hesap ozeti tarih|kesim tarih/.test(fold(line))) labelled ??= day.date;
  }
  return labelled ?? latest ?? today;
}

function readRawLines(lines: readonly string[], reference: DateString): RawLine[] {
  const starts = lines.map((line) => {
    const day = findDay(line, reference);
    // Satır günle başlar; önünde en fazla bir sıra numarası olabilir.
    return day && /^(?:\d{1,4}[.)]?)?\W*$/.test(line.slice(0, day.at)) ? day : null;
  });
  const raws: RawLine[] = [];
  lines.forEach((line, index) => {
    const day = starts[index];
    if (!day) return;
    let rest = line.slice(day.end);
    let amounts = findAmounts(rest);
    // Uzun açıklama alt satıra taşınca tutar sonraki satırdadır.
    for (let next = index + 1; amounts.length === 0 && next <= index + MAX_WRAPPED; next += 1) {
      if (next >= lines.length || starts[next]) break;
      rest = `${rest} ${lines[next]}`;
      amounts = findAmounts(rest);
    }
    if (amounts.length === 0) return;

    let text = rest.slice(0, amounts[0].at);
    const tail = rest.slice(amounts[0].at).replace(/^[^\p{L}]*/u, '');
    // Bazı ekstrelerde açıklama tutardan sonradır.
    if (!/\p{L}{2}/u.test(text)) text = tail;
    const time = /^\s*\d{1,2}:\d{2}(?::\d{2})?/.exec(text);
    if (time) text = text.slice(time[0].length);
    const valueDay = findDay(text, reference);
    if (valueDay && text.slice(0, valueDay.at).trim() === '') text = text.slice(valueDay.end);
    raws.push({
      date: day.date,
      guessedYear: day.guessedYear,
      text: text.trim(),
      amounts,
      side: null,
      installment: findInstallment(rest, false),
    });
  });
  return raws;
}

/** "2/6 taksit", "6 taksitin 2.si", "TAKSİT 2/6". Taksit sözcüğü yoksa yalnızca `loose` iken "2/6" okunur. */
function findInstallment(text: string, loose: boolean): Installment | undefined {
  const plain = fold(text);
  const spelled = /(\d{1,2})\s*taksit(?:in|li)?\D{0,12}?(\d{1,2})\s*\.?\s*(?:si|sı|i|nci|inci|uncu|taksit)/.exec(plain);
  if (spelled) return installmentOf(spelled[2], spelled[1]);
  const slashed = /(?<![\d./])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d./])/.exec(plain);
  if (slashed && (loose || /taksit|tks|tak\b/.test(plain))) return installmentOf(slashed[1], slashed[2]);
  return undefined;
}

function installmentOf(number: string, count: string): Installment | undefined {
  const value = { number: Number(number), count: Number(count) };
  return value.number >= 1 && value.count >= 2 && value.count <= 48 && value.number <= value.count ? value : undefined;
}

// --- Anlam ---

const CARD = /kredi kart|hesap kesim|asgari odeme|minimum odeme|donem borcu|hesap ozeti|ekstre borcu/;
const ACCOUNT = /hesap hareket|vadesiz|kullanilabilir bakiye|iban|hesap ekstresi/;

function interpret(raws: RawLine[], lines: readonly string[], today: DateString): StatementReading {
  const plain = lines.map(fold);
  const all = plain.join('\n');
  const card = CARD.test(all) && !(ACCOUNT.test(all) && !/asgari odeme|minimum odeme|donem borcu/.test(all));
  const totals = card ? findTotals(plain) : null;
  const { sides, picks, broken, chained } = card ? cardSides(raws, totals) : accountSides(raws);

  const read = raws.map((raw, index): ReadLine => {
    const side = sides[index];
    const amount = raw.amounts[picks[index]] ?? raw.amounts[0];
    const { kind, unsure } = kindOf(fold(raw.text), side, card);
    const spending = kind === 'expense' || kind === 'refund';
    const category = spending ? guessCategory(raw.text) : null;
    const { date, unsure: unsureDate } = billedDay(raw, raws, today);
    const doubts: DraftDoubt[] = [];
    if (unsure) doubts.push('kind');
    if (spending && category === null) doubts.push('category');
    if (unsureDate) doubts.push('date');
    return {
      kind,
      amountKurus: amount.kurus,
      date,
      title: titleOf(kind, raw.text),
      category: category ?? 'other',
      ...(kind === 'expense' && raw.installment && { installment: raw.installment }),
      doubts,
    };
  });

  const check = totals ? matchesTotals(sumSides(raws, sides, picks), totals) : null;
  return {
    lines: read.filter(({ amountKurus }) => amountKurus > 0),
    card,
    checked: check !== null || chained,
    incomplete: check === false || broken,
    previousDebtKurus: totals?.previous ?? null,
  };
}

const PLAIN_TITLES: Partial<Record<DraftKind, string>> = {
  'card-payment': 'Kart borcu ödemesi',
  cash: 'Nakit çekme',
};

const titleOf = (kind: DraftKind, text: string) =>
  PLAIN_TITLES[kind] ?? (merchantTitle(text) || (kind === 'income' ? 'Gelen para' : 'Harcama'));

/**
 * Taksitli alışverişte ekstre ilk alışveriş gününü yazar. Taksit, düştüğü dönemin gideridir; bu yüzden
 * günü taksit sırası kadar ileri alınır.
 */
function billedDay(raw: RawLine, raws: readonly RawLine[], today: DateString): { date: DateString; unsure: boolean } {
  const latest = raws.reduce((max, { date }) => (date > max ? date : max), raw.date);
  let { date } = raw;
  if (raw.installment && raw.installment.number > 1 && addMonths(date, 1) < latest) {
    date = addMonths(date, raw.installment.number - 1);
    if (date > latest) date = latest;
  }
  return date > today ? { date: today, unsure: true } : { date, unsure: raw.guessedYear && date > latest };
}

function kindOf(text: string, side: Side | null, card: boolean): { kind: DraftKind; unsure: boolean } {
  const refund = /iade|iptal|refund|geri odeme/.test(text);
  const cash = /nakit (avans|cek)|para cek|kartsiz islem|\batm\b(?!.*ucret)/.test(text);
  const moved = /havale|\beft\b|\bfast\b|virman|para transfer|para yatir/.test(text);
  const cardDebt = /kredi karti|kart (borcu?|odeme)|\bkk odeme|k\.? ?karti odeme|ekstre odeme/.test(text);

  if (card) {
    if (side !== 'in') return { kind: cash ? 'cash' : 'expense', unsure: side === null && !cash };
    if (refund) return { kind: 'refund', unsure: false };
    if (/odeme|tesekkur|otomatik|tahsilat/.test(text) || moved) return { kind: 'card-payment', unsure: false };
    return { kind: 'refund', unsure: !/bonus|puan|indirim|kampanya|chip/.test(text) };
  }
  const into = side === 'in' || (side === null && /maas|gelen|yatan/.test(text));
  if (refund && side !== 'out') return { kind: 'refund', unsure: side === null };
  if (into) return { kind: 'income', unsure: side === null || moved };
  if (cash) return { kind: 'cash', unsure: false };
  if (cardDebt) return { kind: 'card-payment', unsure: false };
  return { kind: 'expense', unsure: side === null || moved };
}

interface Sides {
  sides: (Side | null)[];
  /** Satırın tutarı kaçıncı sayı; yanında bakiye ya da puan olabilir. */
  picks: number[];
  /** Bakiye zinciri tutmuyor. */
  broken: boolean;
  /** Bakiye zinciriyle denetlendi. */
  chained: boolean;
}

const markedSide = (amount: Amount): Side | null => amount.side;

/** Kart ekstresinde harcama düz yazılır, ödeme ve iade işaretlidir. */
function cardSides(raws: readonly RawLine[], totals: Totals | null): Sides {
  const build = (column: 'first' | 'last') => {
    const picks = raws.map(({ amounts, installment }) => {
      const share = installment
        ? amounts.findIndex((amount) =>
            amounts.some((whole) => Math.abs(whole.kurus - amount.kurus * installment.count) <= installment.count)
          )
        : -1;
      if (share >= 0) return share;
      return column === 'first' ? 0 : amounts.length - 1;
    });
    const chosen = raws.map(({ amounts }, index) => amounts[picks[index]]);
    // Bankanın uygulamasından alınan dökümde harcamalar eksi, ödemeler artıdır.
    const minusIsSpending = chosen.filter(({ sign }) => sign === '-').length * 2 > chosen.length;
    const sides = raws.map(({ side }, index): Side => {
      const { sign } = chosen[index];
      const marked = side ?? markedSide(chosen[index]);
      if (marked) return marked;
      if (minusIsSpending) return sign === '-' ? 'out' : 'in';
      return sign === null ? 'out' : 'in';
    });
    return { sides, picks, broken: false, chained: false };
  };
  const last = build('last');
  if (!totals || matchesTotals(sumSides(raws, last.sides, last.picks), totals) !== false) return last;
  const first = build('first');
  return matchesTotals(sumSides(raws, first.sides, first.picks), totals) ? first : last;
}

/** Hesap hareketlerinde yön önce bakiyenin değişiminden, yoksa işaretten bulunur. */
function accountSides(raws: readonly RawLine[]): Sides {
  const chain = followBalance(raws);
  if (chain) return chain;
  const picks = raws.map(() => 0);
  const signed = raws.some(({ amounts }) => amounts[0].sign === '-');
  const sides = raws.map(({ side, amounts: [amount] }): Side | null => {
    const marked = side ?? markedSide(amount);
    if (marked) return marked;
    if (amount.sign) return amount.sign === '-' ? 'out' : 'in';
    return signed ? 'in' : null;
  });
  return { sides, picks, broken: false, chained: false };
}

/** Son sütun bakiyeyse her satırın yönü ve eksik satır, bakiyenin değişiminden kesin bulunur. */
function followBalance(raws: readonly RawLine[]): Sides | null {
  if (raws.length < 2 || raws.some(({ amounts }) => amounts.length < 2)) return null;
  const amounts = raws.map((raw) => raw.amounts[raw.amounts.length - 2]);
  const balances = raws.map((raw) => {
    const balance = raw.amounts[raw.amounts.length - 1];
    return balance.sign === '-' ? -balance.kurus : balance.kurus;
  });

  const attempt = (previous: -1 | 1) => {
    let matched = 0;
    const sides = raws.map((_, index): Side | null => {
      const before = balances[index + previous];
      if (before === undefined) return null;
      const change = balances[index] - before;
      if (Math.abs(change) !== amounts[index].kurus) return null;
      matched += 1;
      return change < 0 ? 'out' : 'in';
    });
    return { sides, matched };
  };
  const [older, newer] = [attempt(-1), attempt(1)];
  const best = older.matched >= newer.matched ? older : newer;
  const pairs = raws.length - 1;
  if (best.matched * 2 < pairs) return null;

  const signed = amounts.some(({ sign }) => sign === '-');
  const sides = best.sides.map((side, index): Side | null => {
    if (side) return side;
    const own = raws[index].side ?? markedSide(amounts[index]);
    const { sign } = amounts[index];
    return own ?? (sign ? (sign === '-' ? 'out' : 'in') : signed ? 'in' : null);
  });
  return {
    sides,
    picks: raws.map((raw) => raw.amounts.length - 2),
    broken: best.matched < pairs,
    chained: true,
  };
}

// --- Toplam denetimi ---

interface Totals {
  previous: Kurus | null;
  /** Dönem borcu, toplam harcama gibi toplamlar. */
  sums: Kurus[];
}

const PREVIOUS = /onceki (donem|ekstre|hesap ozeti|ay)|devreden|devir bakiye/;
const SUM = /donem borcu|hesap ozeti borcu|ekstre borcu|toplam (borc|harcama|tutar|islem)|genel toplam|donem ici (harcama|islem)|harcamalar(iniz)? toplam/;
const NOT_SUM = /asgari|minimum|limit|puan|bonus|kalan taksit|gelecek donem|odenecek en az/;

function findTotals(plain: readonly string[]): Totals {
  const found: { label: string; kurus: Kurus }[] = [];
  plain.forEach((line, index) => {
    if (!PREVIOUS.test(line) && !SUM.test(line)) return;
    if (findDay(line, '2099-12-31')?.at === 0) return;
    const amounts = findAmounts(line);
    if (amounts.length === 1) found.push({ label: line, kurus: amounts[0].kurus });
    else if (amounts.length === 0 && plain[index + 1] !== undefined) {
      // Başlıklar bir satırda, tutarlar altında: sırayla eşleşir.
      const labels = line.split(/ {3,}/);
      const below = findAmounts(plain[index + 1]);
      if (labels.length === below.length) {
        labels.forEach((label, i) => found.push({ label, kurus: below[i].kurus }));
      }
    } else {
      // "Önceki borç 100,00   Dönem borcu 250,00"
      let from = 0;
      for (const amount of amounts) {
        found.push({ label: line.slice(from, amount.at), kurus: amount.kurus });
        from = amount.at + 1;
      }
    }
  });
  const useful = found.filter(({ label }) => !NOT_SUM.test(label));
  return {
    previous: useful.find(({ label }) => PREVIOUS.test(label))?.kurus ?? null,
    sums: useful.filter(({ label }) => !PREVIOUS.test(label) && SUM.test(label)).map(({ kurus }) => kurus),
  };
}

function sumSides(raws: readonly RawLine[], sides: readonly (Side | null)[], picks: readonly number[]) {
  const sum = { out: 0, in: 0 };
  raws.forEach(({ amounts }, index) => {
    sum[sides[index] ?? 'out'] += amounts[picks[index]].kurus;
  });
  return sum;
}

/** `null`: ekstrede karşılaştırılacak toplam yok. */
function matchesTotals(sum: { out: Kurus; in: Kurus }, { previous, sums }: Totals): boolean | null {
  if (sums.length === 0) return null;
  const expected = [sum.out, sum.out - sum.in, (previous ?? 0) + sum.out - sum.in];
  return sums.some((value) => expected.some((item) => Math.abs(item - value) <= 1));
}
