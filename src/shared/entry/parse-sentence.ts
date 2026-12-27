import { addDays, parseDate } from '@/shared/format/date';
import { parseTl } from '@/shared/format/money';
import { fold } from '@/shared/format/text';
import type {
  DateString,
  IncomeSource,
  Kurus,
  Transaction,
  TransactionCategory,
} from '@/shared/types';

import { knownMerchant } from './merchants';

/** Kullanıcının bakması gereken alan ve nedeni. */
export type Doubts = Partial<Record<'type' | 'amount' | 'category' | 'incomeSource' | 'date', string>>;

export interface SentenceDraft {
  type: Transaction['type'];
  /** Okunamayan tutar tahmin edilmez. */
  amountKurus: Kurus | null;
  /** En belirli kategori. Adası kapalıysa yerine geçeni `categoryOnOpenIsland` verir. */
  category: TransactionCategory;
  incomeSource: IncomeSource;
  date: DateString;
  doubts: Doubts;
}

/**
 * "Dün markette 250 lira harcadım" gibi bir cümleden tutarı, günü ve kategoriyi okur.
 * Telefonda çalışır, internet ve yapay zekâ kullanmaz. Sonuç yalnızca taslaktır.
 */
export function parseSentence(sentence: string, today: DateString): SentenceDraft {
  const { date, doubt: dateDoubt, rest } = readDay(simplify(sentence), today);
  const words = rest.split(/[^a-z0-9.,%:/-]+/).map((word) => word.replace(/^[.,:/-]+|[.,:/-]+$/g, ''));
  const tokens = words.filter((word) => word !== '').flatMap(splitNumerals);

  const amount = findAmount(tokens);
  const category = findCategory(tokens);
  const type = findType(tokens, category.found);
  const source = findSource(tokens);

  const doubts: Doubts = {};
  if (tokens.length > 0) {
    if (type.doubt) doubts.type = type.doubt;
    if (amount.doubt) doubts.amount = amount.doubt;
    if (type.value === 'expense' && category.doubt) doubts.category = category.doubt;
    if (type.value === 'income' && !source) doubts.incomeSource = 'Nereden geldiğini bulamadım, seç.';
  }
  if (dateDoubt) doubts.date = dateDoubt;

  return {
    type: type.value,
    amountKurus: amount.kurus,
    category: category.value,
    incomeSource: source ?? 'other',
    date,
    doubts,
  };
}

const FEE = /faiz|kkdf|bsmv|komisyon|(kart|uyelik|yillik|hesap isletim|islem|ekstre)\s+(aidat|ucret)/;

/** Yazıdaki tek ve belirgin kategori: işyeri adı ya da bir sözcük. Yoksa ya da birden fazlaysa `null`. */
export function guessCategory(text: string): TransactionCategory | null {
  if (FEE.test(fold(text))) return 'other';
  const { found, doubt } = findCategory(simplify(text).split(/[^a-z0-9]+/).filter(Boolean));
  return doubt ? null : found;
}

/** Büyük harf, Türkçe harf ve kesme ekleri ("250'ye", "BİM'den") eşleşmeyi bozmasın. */
function simplify(sentence: string): string {
  return (
    sentence
      // Telefonun diline göre değişen küçük harfe çevirme, İ ve I'yı bozabilir.
      .replace(/[İIı]/g, 'i')
      .toLowerCase()
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/â/g, 'a')
      .replace(/['’`´][a-z]*/g, ' ')
      .replace(/₺\s*([\d.,]*\d)/g, ' $1 tl ')
      .replace(/₺/g, ' tl ')
      .replace(/([$€£])\s*([\d.,]*\d)/g, ' $2 doviz ')
      .replace(/[$€£]/g, ' doviz ')
      .replace(/%\s*(\d)/g, ' %$1')
      .replace(/(\d)([a-z])/g, '$1 $2')
  );
}

// --- Gün ---

const MONTHS = [
  'ocak',
  'subat',
  'mart',
  'nisan',
  'mayis',
  'haziran',
  'temmuz',
  'agustos',
  'eylul',
  'ekim',
  'kasim',
  'aralik',
];
/** Pazartesi 1, pazar 7. "Salı" gibi kısa adlar "salata" ile karışmasın diye tam yazılır. */
const WEEKDAYS: readonly [RegExp, number][] = [
  [/\b(gecen |bu )?(pazartesi)( gunu| sabahi| aksami)?\b/, 1],
  [/\b(gecen |bu )?(sali)( gunu| sabahi| aksami)?\b/, 2],
  [/\b(gecen |bu )?(carsamba)( gunu| sabahi| aksami)?\b/, 3],
  [/\b(gecen |bu )?(persembe)( gunu| sabahi| aksami)?\b/, 4],
  [/\b(gecen |bu )?(cumartesi)( gunu| sabahi| aksami)?\b/, 6],
  [/\b(gecen |bu )?(cuma)( gunu| sabahi| aksami)?\b/, 5],
  // "Pazarda" alışveriş yeridir; gün olduğu ancak yanındaki sözcükten anlaşılır.
  [/\b(?:(gecen |bu )(pazar)( gunu| sabahi| aksami)?|(pazar)( gunu| sabahi| aksami))\b/, 7],
];
const COUNTS: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7 };
/** Bundan eskiye denk gelen gün ve ay, büyük olasılıkla ileri bir tarihtir. */
const LONG_AGO_DAYS = 183;

interface Day {
  date: DateString;
  doubt?: string;
  /** Günü anlatan sözcükler çıkarılmış cümle; "15 aralık"taki 15 tutar sanılmaz. */
  rest: string;
}

function readDay(text: string, today: DateString): Day {
  const without = (match: RegExpExecArray) =>
    `${text.slice(0, match.index)} , ${text.slice(match.index + match[0].length)}`;
  const year = Number(today.slice(0, 4));

  const full = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/.exec(text);
  if (full) return calendarDay(full[1], full[2], Number(full[3]), true, today, without(full));

  const named = new RegExp(`\\b(\\d{1,2}) (${MONTHS.join('|')})[a-z]*( 20\\d\\d)?\\b`).exec(text);
  if (named) {
    const month = MONTHS.indexOf(named[2]) + 1;
    return calendarDay(named[1], month, named[3] ? Number(named[3]) : year, !!named[3], today, without(named));
  }
  const slashed = /\b(\d{1,2})\/(\d{1,2})\b/.exec(text);
  if (slashed) return calendarDay(slashed[1], slashed[2], year, false, today, without(slashed));

  const ofMonth = /\bayin (\d{1,2})(?: (?:in|un)[a-z]*)?\b/.exec(text);
  if (ofMonth) {
    const [, month] = today.split('-').map(Number);
    const day = parseDate(`${ofMonth[1]}.${month}.${year}`);
    if (day && day <= today) return { date: day, rest: without(ofMonth) };
    const before = month === 1 ? parseDate(`${ofMonth[1]}.12.${year - 1}`) : parseDate(`${ofMonth[1]}.${month - 1}.${year}`);
    return before
      ? { date: before, rest: without(ofMonth) }
      : { date: today, doubt: 'Böyle bir gün bulamadım, tarihi seç.', rest: without(ofMonth) };
  }

  const ago = /\b(\d{1,3}|bir|iki|uc|dort|bes|alti|yedi) (gun|hafta) once(ki|sinde)?\b/.exec(text);
  if (ago) {
    const count = (COUNTS[ago[1]] ?? Number(ago[1])) * (ago[2] === 'hafta' ? 7 : 1);
    return { date: addDays(today, -count), rest: without(ago) };
  }
  const twoAgo = /\b(evvelsi gun|evvelki gun|onceki gun|dunden once[a-z]*)\b/.exec(text);
  if (twoAgo) return { date: addDays(today, -2), rest: without(twoAgo) };
  const yesterday = /\b(dun|dunku)\b/.exec(text);
  if (yesterday) return { date: addDays(today, -1), rest: without(yesterday) };

  for (const [pattern, weekday] of WEEKDAYS) {
    const match = pattern.exec(text);
    if (!match) continue;
    const back = (weekdayOf(today) - weekday + 7) % 7;
    // Bugün cumaysa "geçen cuma" bir hafta öncesidir, yalın "cuma" ise bugün olabilir.
    if (back > 0 || match[1] === 'gecen ') {
      return { date: addDays(today, -(back || 7)), rest: without(match) };
    }
    return { date: today, rest: without(match) };
  }

  const vague = /\b(gecen hafta|gecen ay|yarin|haftaya|gelecek (hafta|ay)|onumuzdeki (hafta|ay))\b/.exec(text);
  if (vague) return { date: today, doubt: 'Gününü anlayamadım, tarihi seç.', rest: without(vague) };
  const now = /\b(bugun|bugunku|bu (sabah|ogle|oglen|aksam|gece))\b/.exec(text);
  return { date: today, rest: now ? without(now) : text };
}

/** Yılı söylenmeyen gün, geçmişteki en yakın gündür. */
function calendarDay(
  day: string,
  month: string | number,
  year: number,
  exact: boolean,
  today: DateString,
  rest: string
): Day {
  let date = parseDate(`${day}.${month}.${year}`);
  if (date && date > today && !exact) date = parseDate(`${day}.${month}.${year - 1}`);
  if (!date) return { date: today, doubt: 'Böyle bir gün bulamadım, tarihi seç.', rest };
  if (date > today || (!exact && date < addDays(today, -LONG_AGO_DAYS))) {
    return { date: today, doubt: 'İleri tarihli kayıt olmaz, tarihi kontrol et.', rest };
  }
  return { date, rest };
}

/** Pazartesi 1, pazar 7. */
function weekdayOf(date: DateString): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
}

// --- Tutar ---

const ONES = ['', 'bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kirk', 'elli', 'altmis', 'yetmis', 'seksen', 'doksan'];
const NUMERALS = [...ONES.slice(1), ...TENS.slice(1), 'yuz', 'bin', 'milyon', 'bucuk'];
const NUMERAL_RUN = new RegExp(`^(?:${NUMERALS.join('|')}){2,}$`);
const NUMERAL = new RegExp(NUMERALS.join('|'), 'g');

/** "ikiyüzelli" bitişik yazılır da söylenir de. */
function splitNumerals(word: string): string[] {
  return NUMERAL_RUN.test(word) ? (word.match(NUMERAL) ?? [word]) : [word];
}

const LIRA = /^(tl|try|lira[a-z]*)$/;
const KURUS = /^kurus[a-z]*$/;
const FOREIGN = /^(doviz|dolar[a-z]*|euro[a-z]*|avro[a-z]*|sterlin[a-z]*|usd|eur|gbp)$/;
/** Yalın sayıyı tutar yapan fiiller: "markette 250 harcadım", "taksiye 180 verdim". */
const PAID = /^(harca|ver|ode|tut|git|gel|yat|kazan|cek)[a-z]*$/;
/** Tutarın toplam değil birim fiyat olduğunu gösterir: "kilosu 40 liradan". */
const UNIT_PRICE = /^(tanesi|kilosu|adedi|litresi|liradan)$/;
/** "250 market" gibi kısa yazılanlar. */
const SHORT_FORM = /^(market|yemek|kira|fatura|taksi|benzin|maas|burs|restoran|egitim|ulasim|eglence|ev)$/;

interface Amount {
  kurus: Kurus | null;
  doubt?: string;
}

function findAmount(tokens: readonly string[]): Amount {
  const priced = new Set<Kurus>();
  const bare: Kurus[] = [];
  let foreign = false;
  let unreadable = false;

  for (let i = 0; i < tokens.length; ) {
    const number = readNumber(tokens, i);
    if (!number) {
      // "10-15 lira" ya da "1,250.50 TL": tutar var ama hangisi olduğu belli değil.
      if (/^\d/.test(tokens[i]) && LIRA.test(tokens[i + 1] ?? '')) unreadable = true;
      i += 1;
      continue;
    }
    const start = i;
    let kurus = number.kurus;
    i = number.next;
    const unit = tokens[i] ?? '';
    if (LIRA.test(unit)) {
      i += 1;
      const change = readNumber(tokens, i);
      if (change && change.kurus < 10_000 && KURUS.test(tokens[change.next] ?? '')) {
        kurus += change.kurus / 100;
        i = change.next + 1;
      }
      if (Number.isInteger(kurus)) priced.add(kurus);
      else unreadable = true;
    } else if (KURUS.test(unit)) {
      i += 1;
      if (kurus % 100 === 0) priced.add(kurus / 100);
      else unreadable = true;
    } else if (FOREIGN.test(unit)) {
      foreign = true;
    } else if (PAID.test(unit) || i === tokens.length || (start === 0 && SHORT_FORM.test(unit))) {
      bare.push(kurus);
    }
  }

  const found = priced.size > 0 ? [...priced] : [...new Set(bare)];
  if (found.length > 1) return { kurus: null, doubt: 'Birden fazla tutar buldum, doğrusunu yaz.' };
  if (unreadable || (found.length === 0 && !foreign) || found[0] === 0) {
    return { kurus: null, doubt: 'Tutarı okuyamadım, rakamla yaz.' };
  }
  if (found.length === 0) return { kurus: null, doubt: 'Döviz tutarı okumuyorum, TL karşılığını yaz.' };
  if (tokens.some((token) => UNIT_PRICE.test(token))) {
    return { kurus: found[0], doubt: 'Birim fiyat olabilir, toplam tutarı kontrol et.' };
  }
  return { kurus: found[0] };
}

/** `start`taki sayıyı okur: "250", "1.250,50", "12,5 bin", "iki yüz elli", "bir buçuk milyon". */
function readNumber(
  tokens: readonly string[],
  start: number
): { kurus: Kurus; next: number } | null {
  /** Kapanmış binlik ve milyonluk kısımlar; kuruş. */
  let total = 0;
  /** Binden küçük, hâlâ büyüyebilen kısım; kuruş. */
  let part: number | null = null;
  let written = false;
  /** Sıradaki çarpan bundan küçük olmalı: "iki bin üç milyon" sayı değildir. */
  let ceiling = Infinity;
  let i = start;

  for (; i < tokens.length; i += 1) {
    const token = tokens[i];
    const ones = ONES.indexOf(token);
    const tens = TENS.indexOf(token);
    if (/^\d/.test(token)) {
      const kurus = parseTl(token);
      if (part !== null || kurus === null || kurus >= ceiling * 100) break;
      part = kurus;
      written = true;
    } else if (ones > 0) {
      if (written || (part !== null && part % 1000 !== 0)) break;
      part = (part ?? 0) + ones * 100;
    } else if (tens > 0) {
      if (written || (part !== null && part % 10_000 !== 0)) break;
      part = (part ?? 0) + tens * 1000;
    } else if (token === 'yuz') {
      if (part !== null && part >= 1000) break;
      part = (part ?? 100) * 100;
      written = false;
    } else if (token === 'bucuk') {
      if (part === null) break;
      part += 50;
      written = true;
    } else if (token === 'bin' || token === 'milyon') {
      const size = token === 'bin' ? 1000 : 1_000_000;
      if (size >= ceiling || (token === 'milyon' && part === null)) break;
      total += (part ?? 100) * size;
      part = null;
      written = false;
      ceiling = size;
    } else break;
  }
  if (i === start) return null;
  const kurus = total + (part ?? 0);
  return Number.isSafeInteger(kurus) ? { kurus, next: i } : null;
}

// --- Kategori ---

/** Sözcüğün köke eklenebilecek ekleri: "markete", "faturasını", "taksiyle". "Sokakta", "şok" değildir. */
const SUFFIX =
  /^(l[ae]r)?([sy]?[iu]|[iu]?m|[iu]?n|[iu]?m[iu]z)?(n?[dt][ae]n?|n?[iu]n|[yn]?[ae]|[yn]?[iu]|y?l[ae])?(ki)?$/;

const STEMS: Record<Exclude<TransactionCategory, 'other'>, string> = {
  market:
    'market bakkal manav kasap kasab sarkuteri migros bim a101 sok carrefour carrefoursa macrocenter file firin ekmek ekmeg sebze meyve sut yumurta peynir deterjan pazar erzak',
  restaurant:
    'restoran lokanta kafe cafe kafeterya kantin kahve kahvalti yemek yemeg doner pizza burger hamburger kebap kebab lahmacun pide corba tatli pastane pasta cay simit dondurma starbucks yemeksepeti meyhane tost',
  housing:
    'kira aidat fatura elektrik elektrig dogalgaz internet mobilya koltuk perde supurge tadilat tamirat tesisatci temizlikci yurt',
  transport:
    'taksi otobus metro metrobus dolmus minibus tramvay vapur tren marmaray ucak ucag bilet akbil istanbulkart uber bitaksi',
  education:
    'kitap kitab kurs okul defter kalem kirtasiye egitim ders dershane universite fotokopi sinav kolej udemy',
  entertainment:
    'sinema konser tiyatro netflix spotify youtube oyun muze festival eglence bowling bilardo lunapark playstation steam disney mac',
  health: 'ilac eczane doktor hastane muayene dis disci gozluk gozlug tahlil klinik psikolog terapi',
  clothing:
    'kiyafet elbise ayakkabi giysi giyim pantolon gomlek gomleg mont ceket kazak kazag corap corab terzi trendyol hepsiburada amazon alisveris',
  fuel: 'benzin mazot motorin yakit yakid akaryakit lpg dizel',
  repair: 'lastik lastig tamirhane sanayi tuvturk',
  insurance: 'kasko mtv',
  tolls: 'otopark hgs ogs kopru otoyol',
  child: 'cocuk cocug bebek bebeg oyuncak oyuncag mama',
  school: 'kres anaokul',
  support: 'anneme babama anneanneme babaanneme dedeme kardesime ablama agabeyime abime harclik harclig',
  gifts: 'hediye cicek ciceg dugun nisan',
};
/** Tanıdığımız ama kendi binası olmayan harcamalar; "Diğer" olduğu bellidir. */
const OTHER_STEMS = 'kuafor berber bagis sigorta vergi ceza';
/** Ancak yanında araba geçince araba gideri olan sözcükler: "araba sigortası", "aracın bakımı". */
const CAR_STEMS = 'araba arac arab trafik oto';
const WITH_CAR: Partial<Record<TransactionCategory, string>> = {
  repair: 'bakim tamir servis yikama muayene boya aku',
  insurance: 'sigorta vergi ceza',
};

const stemList = (Object.entries(STEMS) as [TransactionCategory, string][])
  .concat([['other', OTHER_STEMS]])
  .map(([category, stems]) => [category, stems.split(' ')] as const);

const startsWithStem = (word: string, stem: string) =>
  word.startsWith(stem) && SUFFIX.test(word.slice(stem.length));

function findCategory(tokens: readonly string[]): {
  value: TransactionCategory;
  /** Cümlede geçen kategori. */
  found: TransactionCategory | null;
  doubt?: string;
} {
  const merchant = knownMerchant(tokens.join(' '));
  if (merchant) return { value: merchant.category, found: merchant.category };

  const matches = new Set<TransactionCategory>();
  const has = (stems: string) =>
    tokens.some((token) => stems.split(' ').some((stem) => startsWithStem(token, stem)));
  if (has(CAR_STEMS)) {
    for (const [category, stems] of Object.entries(WITH_CAR)) {
      if (has(stems)) return { value: category as TransactionCategory, found: category as TransactionCategory };
    }
  }
  for (const token of tokens) {
    for (const [category, stems] of stemList) {
      if (stems.some((stem) => startsWithStem(token, stem))) matches.add(category);
    }
  }
  const [first] = matches;
  if (first === undefined) return { value: 'other', found: null, doubt: 'Kategoriyi bulamadım, seç.' };
  if (matches.size > 1) {
    return { value: first, found: first, doubt: 'Birden fazla kategoriye uyuyor, kontrol et.' };
  }
  return { value: first, found: first };
}

// --- Gelir mi, gider mi ---

const SPENT = /^(harca|ode|ver(di|ip|mis)|yedi[mk]|icti[mk]|bagisla|gitti|tuttu|gider)[a-z]*$/;
const EARNED = /^(kazandi[a-z]*|satti[a-z]*|gelir(im|ler)?|ikramiye[a-z]*|prim|primi[a-z]*|avans[a-z]*|harclig[a-z]*|harclik)$/;
const ARRIVED = /^(geldi|gelmis|yatti|yatmis|gonderdi|gondermis|gecti)$/;
const SOURCES: readonly [IncomeSource, RegExp][] = [
  ['salary', /^maas[a-z]*$/],
  ['scholarship', /^(burs[a-z]*|kyk)$/],
  ['freelance', /^(freelance|frilans|serbest)$/],
  ['dividend', /^temettu[a-z]*$/],
];

function findSource(tokens: readonly string[]): IncomeSource | null {
  for (const [source, pattern] of SOURCES) if (tokens.some((token) => pattern.test(token))) return source;
  return tokens.some((token) => startsWithStem(token, 'kira')) ? 'rent' : null;
}

function findType(
  tokens: readonly string[],
  category: TransactionCategory | null
): { value: Transaction['type']; doubt?: string } {
  const has = (pattern: RegExp) => tokens.some((token) => pattern.test(token));
  const source = findSource(tokens);
  if (has(SPENT)) return { value: 'expense' };
  if (source !== null && source !== 'rent') return { value: 'income' };
  if (has(EARNED)) return { value: 'income' };
  // "Elektrik faturası geldi" giderdir, "kira geldi" gelirdir.
  const arrived = has(ARRIVED);
  if (arrived && source === 'rent') return { value: 'income' };
  if (arrived && category === null) return { value: 'income', doubt: 'Gelir sandım, değilse değiştir.' };
  return { value: 'expense' };
}
