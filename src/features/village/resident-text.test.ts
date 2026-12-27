import type { Transaction } from '@/shared/types';

import { residentLines } from './resident-text';

const spent = (id: string, category: Transaction['category'], amountKurus: number, date: string): Transaction => ({
  id,
  type: 'expense',
  category,
  amountKurus,
  date,
});
const news = {
  transactions: [
    spent('a', 'market', 20_000, '2026-12-16'),
    spent('b', 'health', 15_000, '2026-12-20'),
    // Geçen dönemin harcaması bu dönemin cümlesine karışmaz.
    spent('c', 'health', 90_000, '2026-12-10'),
    spent('d', 'other', 99_000, '2026-12-20'),
  ],
  drafts: 0,
  freeKurus: 0,
  period: '2026-12',
  startDay: 15,
  today: '2026-12-26',
};

test('dönemin en çok harcananını ve kalan günü söyler', () => {
  expect(residentLines(news)).toEqual([
    'Merhaba! Yola dokun, oraya yürüyeyim.',
    'Bu dönem en çok Market için harcadın: 200 TL.',
    '20 gün sonra yeni dönem başlar, harcama binaları yenilenir.',
  ]);
});

test('bekleyen kayıt ve serbest para varsa onları da söyler', () => {
  const lines = residentLines({ ...news, transactions: [], drafts: 3, freeKurus: 1_250_000, today: '2027-01-14' });
  expect(lines).toContain('Posta Kulesi’nde 3 kayıt onayını bekliyor.');
  expect(lines).toContain('Bu dönem daha harcama yazmadın. Yazınca o binaya uğrarım.');
  expect(lines).toContain('Hedeflerine ayırdıkların dışında 12.500 TL paran var.');
  expect(lines.at(-1)).toBe('Bugün dönemin son günü. Yarın harcama binaları baştan başlar.');
});
