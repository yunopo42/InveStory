/** @jest-environment node */
import { zlibSync } from 'fflate';

import { emptySnapshot } from '@/shared/storage/backup';
import type { Snapshot } from '@/shared/storage';
import type { Account, Transaction } from '@/shared/types';

import { approveDrafts, NEW_CARD_ID, withNewCard } from '../approve';
import { addReadings } from './add-readings';
import { createMailboxApi, type MailContent } from './mailbox-api';
import { readIncoming } from './read-incoming';

const TODAY = '2026-12-26';
const waiting = { id: 'm1', receivedAt: '2026-12-10T09:00:00Z' };
const mail = (content: Partial<MailContent>): MailContent => ({
  from: 'Banka <bilgi@banka.com.tr>',
  subject: '',
  text: '',
  html: '',
  attachments: [],
  ...content,
});
const read = (content: Partial<MailContent>) => readIncoming(waiting, mail(content), TODAY);
const lines = (content: Partial<MailContent>) =>
  read(content).readings.flatMap(({ reading }) =>
    reading.lines.map(({ kind, amountKurus, title, date }) => [kind, amountKurus, title, date])
  );
const base64 = (text: string) => Buffer.from(text, 'latin1').toString('base64');

const csv = base64(`Kredi karti hesap ozeti
02.12.2026;MIGROS;100,00
05.12.2026;SHELL;300,00
Onceki donem borcu;;900,00`);
const lockedPdf = base64(`%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R >> endobj
trailer << /Root 1 0 R /Encrypt 9 0 R >>
startxref
0
%%EOF`);

describe('mailden okuma', () => {
  test('ekteki ekstre okunur, mailin kendi yazısı kayıt olmaz', () => {
    const { readings, notice } = read({
      subject: 'Aralık hesap özetiniz',
      text: 'Dönem borcunuz 5.432,10 TL. Son ödeme tarihi 20.12.2026.',
      attachments: [{ name: 'ekstre.csv', base64: csv }],
    });
    expect(notice).toBeUndefined();
    expect(readings).toHaveLength(1);
    expect(readings[0].reading.lines.map(({ amountKurus }) => amountKurus)).toEqual([10000, 30000]);
  });

  test('parolalı ekstre haber olur, borç harcama sayılmaz', () => {
    const { readings, notice } = read({
      subject: 'Kredi kartı ekstreniz',
      text: 'Kartınızla yaptığınız harcamaların dönem borcu 5.432,10 TL, asgari ödeme 1.000 TL.',
      attachments: [{ name: 'ekstre.pdf', base64: lockedPdf }],
    });
    expect(readings).toEqual([]);
    expect(notice).toMatchObject({ id: 'm1', title: 'Banka ekstreni gönderdi' });
    expect(notice?.text).toMatch(/parolalı/);
  });

  test('eki olmayan ekstre bildirimi ve çok büyük ek açıklanır', () => {
    const subject = 'Ekstreniz hazır';
    expect(read({ subject, text: 'Dönem borcunuz 5.432,10 TL.' }).notice?.text).toMatch(/okunacak bir ekstre yok/);
    expect(read({ subject, attachments: [{ name: 'ekstre.pdf', problem: 'too-large' }] }).notice?.text).toMatch(/büyük/);
  });

  test('bankanın harcama bildirimi tek kayıt olur ve kartla ödendiği anlaşılır', () => {
    const text =
      '1234 ile biten kartınızla 09.12.2026 tarihinde MIGROS işyerinde 345,60 TL harcama yapılmıştır. İşlem ekstrenize yansıyacaktır.';
    expect(lines({ text })).toEqual([['expense', 34560, 'Migros', '2026-12-09']]);
    expect(read({ text }).readings[0]).toMatchObject({ title: 'Banka maili', paidByCard: true });
  });

  test('alışveriş mailinin eki olan fatura ikinci kez okunmaz', () => {
    const content = {
      from: 'Trendyol <siparis@trendyol.com>',
      subject: 'Siparişin alındı',
      html: '<table><tr><td>Sipariş toplamı</td><td>250,00 TL</td></tr></table>',
      attachments: [{ name: 'fatura.csv', base64: csv }],
    };
    expect(lines(content)).toEqual([['expense', 25000, 'Trendyol', '2026-12-10']]);
  });

  test('reklam ve kampanya mailinden kayıt da haber de çıkmaz', () => {
    const quiet = { id: 'm1', readings: [] };
    expect(read({ subject: 'Fırsat', text: 'Kartınızla 5.000 TL ve üzeri harcama yapın, 500 TL kazanın!' })).toEqual(quiet);
    expect(read({ subject: 'Haberler', text: 'Yeni şubemiz açıldı.' })).toEqual(quiet);
  });

  test('elle iletilen mailde asıl gönderen ve gün bulunur', () => {
    const text = `---------- Forwarded message ---------
Gönderen: Hepsiburada <bilgi@hepsiburada.com>
Tarih: 3 Aralık 2026 Per, 14:20
Konu: Siparişiniz alındı
Alıcı: <ben@gmail.com>

Sipariş toplamı: 120,00 TL`;
    expect(lines({ from: 'Ben <ben@gmail.com>', subject: 'Fwd: Siparişiniz alındı', text })).toEqual([
      ['expense', 12000, 'Hepsiburada', '2026-12-03'],
    ]);
  });
});

describe('Gmail onayı', () => {
  const from = 'Gmail Ekibi <forwarding-noreply@google.com>';
  const link = 'https://mail-settings.google.com/mail/vf-abc-123';

  test('onay bağlantısı kullanıcıya gösterilir', () => {
    const { notice } = read({ from, subject: 'Gmail Yönlendirme Onayı', text: `ben@gmail.com ...\n${link}\n` });
    expect(notice).toMatchObject({ title: 'Gmail onayını bekliyor', link });
    expect(notice?.text).toContain('ben@gmail.com');
  });

  test('Google dışına giden bağlantı ve başka gönderen kabul edilmez', () => {
    expect(read({ from, text: 'ben@gmail.com https://mail-settings.google.com.kotu.com/x' }).notice?.link).toBeUndefined();
    expect(read({ from: '"forwarding-noreply@google.com" <a@kotu.com>', text: link }).notice).toBeUndefined();
  });
});

describe('taslağa çevirme', () => {
  const bank: Account = { id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 0 };
  const card: Account = { id: 'card', name: 'Kart', kind: 'card', openingBalanceKurus: 0 };
  const spent: Transaction = { id: 'x', type: 'expense', amountKurus: 10000, category: 'market', date: '2026-12-01', accountId: 'bank' };
  const { readings } = read({ subject: 'Ekstre', attachments: [{ name: 'ekstre.csv', base64: csv }] });
  const add = (records: Partial<Snapshot>, list = readings) =>
    addReadings(list, { ...emptySnapshot, accounts: [bank], ...records }, TODAY);

  test('yalnızca eksikler taslak olur, hesaplar ve kayıtlar değişmez', () => {
    const { changes, statements, drafts } = add({ accounts: [bank, card], transactions: [spent] });
    expect(Object.keys(changes).sort()).toEqual(['drafts', 'statements']);
    expect(statements).toMatchObject([{ source: 'mail', accountId: 'card', knownCount: 1, matchedIds: ['x'] }]);
    expect(drafts.map(({ amountKurus }) => amountKurus)).toEqual([30000]);
  });

  test('aynı mail ikinci kez gelirse hiçbir şey eklenmez', () => {
    const { changes } = add({});
    expect(add(changes).changes).toEqual({});
    expect(add({}, [...readings, ...readings]).statements).toHaveLength(1);
  });

  test('alışveriş maili ile aynı anda gelen ekstre tek taslak açar', () => {
    const shop = readIncoming(
      { id: 'm2', receivedAt: '2026-12-02T09:00:00Z' },
      mail({ subject: 'Siparişin', text: 'Sipariş toplamı 100,00 TL' }),
      TODAY
    );
    const { drafts } = add({}, [...shop.readings, ...readings]);
    expect(drafts.map(({ amountKurus }) => amountKurus)).toEqual([10000, 30000]);
  });

  test('kart hesabı yoksa ilk onayda, ekstredeki eski borçla açılır', () => {
    const { changes, drafts, statements } = add({});
    expect(statements[0]).toMatchObject({ accountId: NEW_CARD_ID, cardDebtKurus: 90000 });
    const records = { ...emptySnapshot, accounts: [bank], ...changes };
    expect(approveDrafts([{ draft: drafts[0] }], records, ['home', 'dragon', 'car']).accounts).toEqual([
      bank,
      { id: NEW_CARD_ID, name: 'Kredi kartı', kind: 'card', openingBalanceKurus: -90000 },
    ]);
    expect(withNewCard(records, [{ accountId: 'bank' }])).toEqual([bank]);
  });

  test('PDF eki de aynı yoldan geçer', () => {
    const bytes = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from(zlibSync(new Uint8Array(4)))]);
    const { readings: none, notice } = read({
      subject: 'Ekstre',
      attachments: [{ name: 'e.pdf', base64: bytes.toString('base64') }],
    });
    expect(none).toEqual([]);
    expect(notice?.text).toMatch(/PDF|Dosyayı/);
  });
});

describe('sunucuyla konuşma', () => {
  const answers = (...list: [number, unknown][]) => {
    const calls: [string, RequestInit][] = [];
    const request = (async (url: string, options: RequestInit) => {
      calls.push([url, options]);
      const [status, body] = list[calls.length - 1];
      return Response.json(body, { status });
    }) as unknown as typeof fetch;
    return { calls, api: createMailboxApi('https://x/mailbox/', request) };
  };

  test('anahtar adrese değil başlığa yazılır', async () => {
    const { api, calls } = answers([200, { mails: [waiting] }]);
    expect(await api.list('gizli')).toEqual([waiting]);
    expect(calls[0][0]).toBe('https://x/mailbox');
    expect(calls[0][1].headers).toEqual({ 'x-mailbox-token': 'gizli' });
  });

  test('silinmiş adres, cevap vermeyen sunucu ve internetsizlik ayrılır', async () => {
    await expect(answers([401, {}]).api.list('a')).rejects.toMatchObject({ reason: 'gone' });
    await expect(answers([500, {}]).api.list('a')).rejects.toMatchObject({ reason: 'busy' });
    await expect(answers([200, { baska: 1 }]).api.list('a')).rejects.toMatchObject({ reason: 'busy' });
    const offline = createMailboxApi('https://x', () => Promise.reject(new TypeError('ağ yok')));
    await expect(offline.open()).rejects.toMatchObject({ reason: 'offline' });
    expect(await answers([404, {}]).api.read('a', 'm')).toBeNull();
    await expect(answers([401, {}]).api.close('a')).resolves.toBeUndefined();
  });
});
