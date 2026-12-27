import type { DateString } from '@/shared/types';

import { MailboxError, type MailboxApi, type WaitingMail } from './mailbox-api';
import { readIncoming, type MailNotice, type OpenedReading } from './read-incoming';

export interface OpenedMails {
  readings: OpenedReading[];
  notices: MailNotice[];
  /** Okunanlar; taslakları telefona yazılınca sunucudan silinir. */
  done: string[];
  /** Sunucunun şimdi veremedikleri. Silinmez, sonra yeniden denenir. */
  skipped: string[];
}

/** Mailleri sırayla açıp okur. Birinin açılmaması ötekileri bekletmez. */
export async function openMails(
  api: Pick<MailboxApi, 'read'>,
  token: string,
  waiting: readonly WaitingMail[],
  today: DateString
): Promise<OpenedMails> {
  const opened: OpenedMails = { readings: [], notices: [], done: [], skipped: [] };
  for (const mail of waiting) {
    let content;
    try {
      content = await api.read(token, mail.id);
    } catch (error) {
      // İnternet ya da adres yoksa diğerleri de açılamaz.
      if (!(error instanceof MailboxError) || error.reason !== 'busy') throw error;
      opened.skipped.push(mail.id);
      continue;
    }
    if (!content) {
      opened.done.push(mail.id);
      continue;
    }
    try {
      const { readings, notice } = readIncoming(mail, content, today);
      opened.readings.push(...readings);
      if (notice) opened.notices.push(notice);
      else opened.done.push(mail.id);
    } catch {
      opened.notices.push({
        id: mail.id,
        title: 'Bu maili okuyamadım',
        text: `"${content.subject.slice(0, 80)}" mailinde ekstre varsa dosyayı indirip "Dosya seç" ile okut.`,
      });
    }
  }
  return opened;
}
