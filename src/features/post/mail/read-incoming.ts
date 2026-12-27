import { dayOf } from '@/engine';
import { fold } from '@/shared/format/text';
import type { DateString } from '@/shared/types';

import { findDay } from '../reading/days';
import { readStatementFile, type FileReading } from '../reading/read-file';
import { isStatementMail, readMailText, senderName, type MailText } from '../reading/read-mail';
import { contentId, htmlToText } from '../reading/text';
import type { MailContent, WaitingMail } from './mailbox-api';

export type OpenedReading = Extract<FileReading, { ok: true }> & {
  /** Verilmezse adı ekstrenin döneminden bulunur. */
  title?: string;
  /** Tek harcamalık mail kartla ödendiğini söylüyor. */
  paidByCard?: boolean;
};

/** Kullanıcının bakması gereken mail. Kapatılana kadar sunucudan silinmez. */
export interface MailNotice {
  id: string;
  title: string;
  text: string;
  /** Yönlendirmeyi onaylayan Google sayfası. */
  link?: string;
}

export interface ReadMail {
  id: string;
  readings: OpenedReading[];
  notice?: MailNotice;
}

/** Bankanın ya da mağazanın mailinden ekstre, tek harcama ya da kullanıcıya gösterilecek bir haber çıkarır. */
export function readIncoming(
  { id, receivedAt }: WaitingMail,
  content: MailContent,
  today: DateString
): ReadMail {
  const confirmation = readConfirmation(id, content);
  if (confirmation) return { id, readings: [], notice: confirmation };

  const mail = originalMail(content, receivedAt, today);
  const files = content.attachments;
  const statementMail = isStatementMail(mail) || files.some(({ name }) => /ekstre|hesap.?ozeti|hesap.?hareket/.test(fold(name)));
  const body = bodyReading(mail, today);
  // Alışveriş mailinin eki faturadır; aynı harcama ikinci kez okunmasın.
  if (!statementMail && body) return { id, readings: [body] };

  const opened = files.map(({ base64 }): FileReading =>
    base64 === undefined
      ? { ok: false, error: 'Ek çok büyük. Dosyayı mailinden indirip "Dosya seç" ile okut.' }
      : readStatementFile(fromBase64(base64), today)
  );
  const readings = opened.filter((item) => item.ok);
  if (readings.length > 0) return { id, readings };
  if (body && (files.length === 0 || body.reading.lines.length > 1)) return { id, readings: [body] };

  const failed = opened.find((item) => !item.ok);
  // Eki olmayan reklam ve bilgilendirme maili sessizce geçilir.
  if (!statementMail) return { id, readings: [] };
  return {
    id,
    readings: [],
    notice: {
      id,
      title: `${senderName(mail.from) || 'Bankan'} ekstreni gönderdi`,
      text:
        failed?.error ??
        'Mailde okunacak bir ekstre yok. Bankanın uygulamasından ya da sitesinden indirip "Dosya seç" ile okut.',
    },
  };
}

function bodyReading(mail: MailText, today: DateString): OpenedReading | null {
  const reading = readMailText(mail, today);
  if (reading.lines.length === 0) return null;
  const text = mail.text || htmlToText(mail.html);
  const single = reading.lines.length === 1;
  return {
    ok: true,
    reading,
    contentId: contentId('ml', [mail.from, mail.subject, mail.date, text.replace(/\s+/g, ' ')].join('\n')),
    ...(single && {
      title: `${senderName(mail.from) || reading.lines[0].title} maili`,
      paidByCard: /\bkart/.test(fold(text)),
    }),
  };
}

/** Kural değil elle iletilen mailde asıl gönderen, konu ve gün yazının başındadır. */
function originalMail(content: MailContent, receivedAt: string, today: DateString): MailText {
  const received = dayOf(receivedAt);
  const { from, subject, text, html } = content;
  const mail = { from, subject, text, html, date: received > today ? today : received };
  const plain = text.trim() === '' ? htmlToText(html) : text;
  const at = plain.search(/^[>\s*]*(?:-{2,}.*(?:forwarded|iletilen).*-{2,}|(?:kimden|gönderen|from):)/im);
  if (at < 0 || !/^\s*(fwd?|ilt)\s*:/.test(fold(subject))) return mail;

  const head = plain.slice(at, at + 1200);
  const field = (names: string) =>
    new RegExp(`^[>\\s*]*(?:${names})\\s*:\\**\\s*(.+)$`, 'im').exec(head)?.[1].trim();
  const day = findDay(field('tarih|date|sent|gönderildi') ?? '', mail.date)?.date;
  return {
    ...mail,
    from: field('kimden|gönderen|from') ?? from,
    subject: field('konu|subject') ?? subject,
    ...(day && day <= mail.date && { date: day }),
  };
}

const GOOGLE_PAGE = /https:\/\/mail(?:-settings)?\.google\.com\/[^\s"'<>]+/;

/** Gmail, yönlendirmeye başlamadan önce adresin sahibine bir onay bağlantısı yollar. */
function readConfirmation(id: string, { from, text, html }: MailContent): MailNotice | null {
  if (!/forwarding-noreply@google\.com>?\s*$/i.test(from)) return null;
  // Bağlantı yalnızca Google'ın kendi adresine gidiyorsa gösterilir.
  const link = GOOGLE_PAGE.exec(text)?.[0] ?? GOOGLE_PAGE.exec(html)?.[0].replaceAll('&amp;', '&');
  const owner = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(text || htmlToText(html))?.[0];
  return {
    id,
    title: 'Gmail onayını bekliyor',
    text: `${owner ? `${owner} adresi` : 'Bir Gmail adresi'} maillerini buraya yönlendirmek istiyor. Bu sensen onay sayfasını aç ve "Onayla"ya bas; sen istemediysen kapat.`,
    ...(link && { link }),
  };
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
