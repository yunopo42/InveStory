import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useFinance } from '@/shared/finance/finance-provider';
import { usePreferences } from '@/shared/preferences/preferences-provider';

import { addReadings, type Added } from './add-readings';
import { createMailboxApi, MailboxError, mailboxUrl } from './mailbox-api';
import { openMails } from './open-mails';
import type { MailNotice } from './read-incoming';

const api = createMailboxApi(mailboxUrl);
/** Uygulamaya her dönüşte değil, en fazla bu sıklıkla bakılır. */
const CHECK_EVERY_MS = 60_000;
/** Sunucu mailleri 20'şer verir; uzun süre açılmamış uygulama da hepsini alsın. */
const MAX_ROUNDS = 10;

const failures: Record<MailboxError['reason'], string> = {
  offline: 'İnternete ulaşamadım. Maillerin bekliyor, bağlanınca alırım.',
  gone: 'Bu adres uzun süre kullanılmadığı için silinmiş. Kapatıp yenisini aç.',
  busy: 'Posta şu an cevap vermiyor. Maillerin bekliyor, birazdan yeniden bak.',
};
const failureOf = (error: unknown) =>
  error instanceof MailboxError ? failures[error.reason] : 'Mailleri kaydedemedim. Silinmediler, yeniden bak.';

export interface MailStatus {
  text: string;
  failed?: boolean;
}

interface Mail {
  /** Kurulmamış uygulamada mailden almak hiç gösterilmez. */
  available: boolean;
  /** Kullanıcının kişisel adresi. Kapalıysa `null`. */
  address: string | null;
  busy: boolean;
  status: MailStatus | null;
  notices: MailNotice[];
  open: () => Promise<void>;
  close: () => Promise<void>;
  /** `force` yoksa az önce bakıldıysa yeniden bakmaz. */
  check: (force?: boolean) => Promise<void>;
  dismiss: (id: string) => Promise<void>;
}

const MailContext = createContext<Mail | null>(null);

/** Kişisel adrese gelen mailleri alır, telefonda okur ve taslağa çevirir. Kayıt eklemez, hesaba dokunmaz. */
export function MailProvider({ children }: { children: ReactNode }) {
  const { today, records, replace } = useFinance();
  const { preferences, update } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<MailStatus | null>(null);
  const [notices, setNotices] = useState<MailNotice[]>([]);
  const running = useRef(false);
  const checkedAt = useRef(0);
  const latestDay = useRef(today);
  const mailbox = preferences?.mailbox ?? null;
  const token = mailbox?.token ?? null;
  const loaded = records !== null;

  useEffect(() => {
    latestDay.current = today;
  }, [today]);

  /** Aynı anda tek iş yapılır; hata kullanıcıya anlaşılır yazıyla döner. */
  const run = useCallback(async (action: () => Promise<MailStatus | null>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      setStatus(await action());
    } catch (error) {
      setStatus({ text: failureOf(error), failed: true });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const check = useCallback(
    async (force = false) => {
      if (!token || !loaded || (!force && Date.now() - checkedAt.current < CHECK_EVERY_MS)) return;
      await run(async () => {
        checkedAt.current = Date.now();
        const kept: MailNotice[] = [];
        const skipped: string[] = [];
        let mailCount = 0;
        let draftCount = 0;

        for (let round = 0; round < MAX_ROUNDS; round += 1) {
          const seen = new Set([...skipped, ...kept.map(({ id }) => id)]);
          const waiting = (await api.list(token)).filter(({ id }) => !seen.has(id));
          if (waiting.length === 0) break;
          const day = latestDay.current;
          const opened = await openMails(api, token, waiting, day);
          kept.push(...opened.notices);
          skipped.push(...opened.skipped);
          if (opened.readings.length > 0) {
            let added: Added | null = null;
            // Mail inerken kullanıcı kayıt eklemiş olabilir; taslaklar en son listenin üstüne yazılır.
            await replace((records) => {
              added = addReadings(opened.readings, records, day);
              return added.changes;
            });
            draftCount += (added as Added | null)?.drafts.length ?? 0;
          }
          // Taslaklar telefona yazılmadan sunucudaki mail silinmez.
          for (const id of opened.done) await api.remove(token, id);
          mailCount += opened.done.length;
        }

        setNotices(kept);
        const unopened = skipped.length > 0 ? ` ${skipped.length} mail şimdi açılmadı, sonra yeniden denerim.` : '';
        if (draftCount > 0) {
          return { text: `${mailCount} mail geldi, ${draftCount} kayıt onayını bekliyor.${unopened}` };
        }
        if (unopened !== '') return { text: unopened.trim(), failed: true };
        if (kept.length > 0) return { text: 'Bakman gereken bir mail var, yukarıya ekledim.' };
        if (mailCount === 0) return { text: 'Yeni mail yok.' };
        return { text: `${mailCount} mail geldi, eklenecek yeni kayıt çıkmadı.` };
      });
    },
    [token, loaded, replace, run]
  );

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  // "Bütün kayıtları sil" adresi de unutturur; sahipsiz kalan adres mail almaya devam etmesin.
  const lastToken = useRef<string | null>(null);
  useEffect(() => {
    if (lastToken.current && !token) {
      api.close(lastToken.current).catch(() => {});
      checkedAt.current = 0;
      setNotices([]);
    }
    lastToken.current = token;
  }, [token]);

  const open = useCallback(
    () =>
      run(async () => {
        await update({ mailbox: await api.open() });
        return null;
      }),
    [run, update]
  );

  const close = useCallback(
    () =>
      run(async () => {
        if (token) await api.close(token);
        await update({ mailbox: null });
        return { text: 'Adres kapandı. Yönlendirme kuralını mail ayarlarından da silebilirsin.' };
      }),
    [token, run, update]
  );

  const dismiss = useCallback(
    (id: string) =>
      run(async () => {
        if (token) await api.remove(token, id);
        setNotices((list) => list.filter((notice) => notice.id !== id));
        return null;
      }),
    [token, run]
  );

  const address = mailbox?.address ?? null;
  const value = useMemo<Mail>(
    () => ({ available: mailboxUrl !== '', address, busy, status, notices, open, close, check, dismiss }),
    [address, busy, status, notices, open, close, check, dismiss]
  );
  return <MailContext value={value}>{children}</MailContext>;
}

export function useMail(): Mail {
  const mail = useContext(MailContext);
  if (!mail) throw new Error('useMail, MailProvider içinde kullanılmalı.');
  return mail;
}
