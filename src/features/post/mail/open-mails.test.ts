/** @jest-environment node */
import { MailboxError, type MailContent } from './mailbox-api';
import { openMails } from './open-mails';

const TODAY = '2026-12-26';
const waiting = ['a', 'b', 'c'].map((id) => ({ id, receivedAt: '2026-12-10T09:00:00Z' }));
const spending = (shop: string): MailContent => ({
  from: 'Banka <bilgi@banka.com.tr>',
  subject: 'Harcama bildirimi',
  text: `Kartınızla ${shop} işyerinde 250,00 TL harcama yapılmıştır.`,
  html: '',
  attachments: [],
});
const api = (answers: Record<string, MailContent | null | Error>) => ({
  read: async (_: string, id: string) => {
    const answer = answers[id];
    if (answer instanceof Error) throw answer;
    return answer;
  },
});

test('açılamayan mail ötekileri bekletmez ve silinecekler arasına girmez', async () => {
  const answers = { a: new MailboxError('busy'), b: spending('MIGROS'), c: null };
  const opened = await openMails(api(answers), 'token', waiting, TODAY);
  expect(opened.readings).toHaveLength(1);
  expect(opened.skipped).toEqual(['a']);
  expect(opened.done).toEqual(['b', 'c']);
});

test('internet yoksa durur', async () => {
  const answers = { a: spending('MIGROS'), b: new MailboxError('offline'), c: null };
  await expect(openMails(api(answers), 'token', waiting, TODAY)).rejects.toThrow('offline');
});

test('okurken bozulan mail habere dönüşür, sırayı kilitlemez', async () => {
  const broken = { ...spending('MIGROS'), attachments: [{ name: 'ekstre.pdf', base64: '%%%' }] };
  const opened = await openMails(api({ a: broken, b: spending('SHELL'), c: null }), 'token', waiting, TODAY);
  expect(opened.notices).toMatchObject([{ id: 'a', title: 'Bu maili okuyamadım' }]);
  expect(opened.readings).toHaveLength(1);
});
