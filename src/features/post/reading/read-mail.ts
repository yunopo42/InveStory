import { merchantTitle } from '@/shared/entry/merchants';
import { guessCategory } from '@/shared/entry/parse-sentence';
import { fold } from '@/shared/format/text';
import type { DateString } from '@/shared/types';

import { findAmounts } from './amounts';
import { findDay } from './days';
import { readStatementText, type ReadLine, type StatementReading } from './read-statement';
import { htmlToText, mask } from './text';

export interface MailText {
  /** Görünen gönderen adı ya da adresi. */
  from: string;
  subject: string;
  date: DateString;
  text: string;
  html: string;
}

/** Toplamı bu sözlerin yanında yazar; önce gelen daha kesindir. */
const TOTALS = [
  /odenen tutar|odeme tutari|tahsil edilen|cekilen tutar/,
  /genel toplam|siparis toplami|siparis tutari|toplam tutar|fatura tutari/,
  /(?<!ara )(?<!urun )toplam|tutar/,
];
const BANK_ALERT = /(harcama|alisveris|odeme|islem)[a-z]* (yapil|gercekles|onaylan)|(harcama|cekim|cekilmis|tahsil)/;
/** Tutar geçse de harcama olmayan cümleler: borç bildirimi ve kampanya. */
const NOT_ALERT = /donem borc|asgari|son odeme|hesap ozet|kampanya|kazan|hediye|firsat|ve uzeri/;
const SHOPPING = /siparis|satin al|fatura|makbuz|alisveris|odeme(niz)? (alindi|basarili)|e-?arsiv/;
const REFUND = /iade(niz)?|iptal/;
/** "Dönem borcunuz 5.000 TL" harcama değildir; harcamalar ekteki ekstrededir. */
const STATEMENT = /ekstre|hesap ozeti|hesap hareket|donem borcu|asgari (odeme|tutar)/;

export const isStatementMail = ({ subject, text, html }: MailText) =>
  STATEMENT.test(fold(`${subject}\n${plainText({ text, html })}`));

const plainText = ({ text, html }: Pick<MailText, 'text' | 'html'>) =>
  text.trim() !== '' && !/<\w+/.test(text) ? text : htmlToText(html || text);

/**
 * Mailin yazısından kayıt çıkarır: ekstre satırları, bankanın tek harcama bildirimi ya da alışveriş özeti.
 * Reklam ve haber mailinden kayıt çıkmaz.
 */
export function readMailText(mail: MailText, today: DateString): StatementReading {
  const text = plainText(mail);
  const statement = readStatementText(text, mail.date > today ? today : mail.date);
  if (statement.lines.length > 1) return statement;

  // Bankanın bildirimi de "ekstrenize yansıyacak" diyebilir, bu yüzden önce ona bakılır.
  const line =
    readAlert(mail, text, today) ??
    (isStatementMail(mail) ? null : (readShopping(mail, text, today) ?? statement.lines[0]));
  return { ...statement, card: false, checked: false, incomplete: false, lines: line ? [line] : [] };
}

/** "3456 ile biten kartınızla 03.12.2026 tarihinde MIGROS işyerinde 345,60 TL harcama yapılmıştır." */
function readAlert(mail: MailText, text: string, today: DateString): ReadLine | null {
  const sentence = mask(text.replace(/\s+/g, ' '))
    .split(/(?<=[.!?])\s+(?=\p{Lu})/u)
    .find((part) => {
      const plain = fold(part);
      return BANK_ALERT.test(plain) && !NOT_ALERT.test(plain) && /\bkart/.test(plain) && findAmounts(part).length > 0;
    });
  if (!sentence) return null;
  const amount = findAmounts(sentence).find(({ kurus }) => kurus > 0);
  if (!amount) return null;
  const place =
    /([\p{L}\d&.'*\-/ ]{2,50}?)\s+(?:adlı |isimli )?(?:i[şs]\s?yeri|firmas[ıi]|ma[ğg]azas[ıi])/iu.exec(sentence)?.[1] ?? '';
  // İşyerinin önündeki "03.12.2026 tarihinde" gibi sözler ada karışmaz.
  const name = place.split(/\s(?:tarihinde|saat|ile|kart[ıi]n[ıi]zla|kart[ıi]n[ıi]zdan|de|da)\s/i).at(-1) ?? '';
  return lineFor(mail, name.replace(/\d{1,2}[:.]\d{2}/g, '').trim(), sentence, amount.kurus, today);
}

function readShopping(mail: MailText, text: string, today: DateString): ReadLine | null {
  if (!SHOPPING.test(fold(`${mail.subject}\n${text}`))) return null;
  const lines = text.split('\n').map((line) => line.trim());
  const plain = lines.map(fold);
  for (const label of TOTALS) {
    for (let i = plain.length - 1; i >= 0; i -= 1) {
      const at = plain[i].search(label);
      if (at < 0) continue;
      // Tutar aynı satırda ya da hemen altındadır.
      const amount =
        findAmounts(lines[i].slice(at)).find(({ kurus }) => kurus > 0) ??
        findAmounts(lines[i + 1] ?? '').find(({ kurus }) => kurus > 0);
      if (amount) return lineFor(mail, senderName(mail.from), '', amount.kurus, today);
    }
  }
  return null;
}

function lineFor(mail: MailText, name: string, sentence: string, amountKurus: number, today: DateString): ReadLine {
  const day = sentence ? findDay(sentence, mail.date)?.date : undefined;
  const date = day ?? mail.date;
  const title = merchantTitle(name) || senderName(mail.from) || 'Alışveriş';
  const category = guessCategory(name) ?? guessCategory(mail.subject);
  return {
    kind: REFUND.test(fold(`${mail.subject} ${sentence}`)) ? 'refund' : 'expense',
    amountKurus,
    date: date > today ? today : date,
    title,
    category: category ?? 'other',
    doubts: category === null ? ['category'] : [],
  };
}

/** `"Trendyol" <siparis@trendyol.com>` → `Trendyol`; ad yoksa adresin alan adı. */
export function senderName(from: string): string {
  const name = /^\s*"?([^"<@]+?)"?\s*(?:<|$)/.exec(from)?.[1]?.trim();
  if (name) return mask(name).slice(0, 60);
  const domain = /@(?:[\w-]+\.)*?([\w-]+)\.(?:com|net|org|gov|edu|bel)?\.?\w+\s*>?\s*$/.exec(from)?.[1] ?? '';
  return domain.charAt(0).toUpperCase() + domain.slice(1);
}
