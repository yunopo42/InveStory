import type { Mailbox } from '@/shared/types';

/** Mailin sunucudan gelen hâli. Okunduktan sonra atılır, telefona kaydedilmez. */
export interface MailContent {
  from: string;
  subject: string;
  text: string;
  html: string;
  attachments: { name: string; base64?: string; problem?: 'too-large' }[];
}

export interface WaitingMail {
  id: string;
  /** ISO 8601. */
  receivedAt: string;
}

export interface MailboxApi {
  open(): Promise<Mailbox>;
  /** Bekleyen mailler, eskiden yeniye. */
  list(token: string): Promise<WaitingMail[]>;
  /** Mail artık yoksa `null`. */
  read(token: string, id: string): Promise<MailContent | null>;
  remove(token: string, id: string): Promise<void>;
  close(token: string): Promise<void>;
}

/** `gone`: adres silinmiş. `busy`: sunucu şimdilik cevap vermiyor. */
export class MailboxError extends Error {
  constructor(readonly reason: 'offline' | 'gone' | 'busy') {
    super(reason);
  }
}

/** Ekli mail birkaç megabayt olabilir, yavaş bağlantıda da insin. */
const TIMEOUT_MS = 45_000;

/** Kurulmamışsa boş; mailden alma o zaman hiç görünmez. */
export const mailboxUrl = process.env.EXPO_PUBLIC_MAILBOX_URL ?? '';

export function createMailboxApi(url: string, request: typeof fetch = fetch): MailboxApi {
  const call = async (method: 'GET' | 'POST' | 'DELETE', path: string, token?: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await request(`${url.replace(/\/$/, '')}${path}`, {
        method,
        signal: controller.signal,
        headers: token ? { 'x-mailbox-token': token } : {},
      });
      if (response.status === 401) throw new MailboxError('gone');
      if (response.status === 404) return null;
      if (!response.ok) throw new MailboxError('busy');
      return await response.json();
    } catch (error) {
      throw error instanceof MailboxError ? error : new MailboxError('offline');
    } finally {
      clearTimeout(timer);
    }
  };
  /** Sunucudan beklenmeyen bir cevap gelirse uygulama çökmesin. */
  const expect = <T>(value: T | null | undefined, valid: boolean): T => {
    if (value === null || value === undefined || !valid) throw new MailboxError('busy');
    return value;
  };

  return {
    async open() {
      const box = await call('POST', '');
      return expect<Mailbox>(box, typeof box?.address === 'string' && typeof box?.token === 'string');
    },
    async list(token) {
      const answer = await call('GET', '', token);
      return expect<WaitingMail[]>(answer?.mails, Array.isArray(answer?.mails));
    },
    async read(token, id) {
      const mail = await call('GET', `/${id}`, token);
      return mail && expect<MailContent>(mail, typeof mail.from === 'string' && Array.isArray(mail.attachments));
    },
    async remove(token, id) {
      await call('DELETE', `/${id}`, token);
    },
    async close(token) {
      try {
        await call('DELETE', '', token);
      } catch (error) {
        // Zaten silinmiş adres de kapanmış sayılır.
        if (!(error instanceof MailboxError && error.reason === 'gone')) throw error;
      }
    },
  };
}
