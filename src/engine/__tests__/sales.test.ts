import { accountBalances, isAccountInUse, saleProfit, sellInvestment, undoSale } from '@/engine';
import { investmentsUntil } from '@/engine/sales';
import type { Account, Investment } from '@/shared/types';

const bank: Account = { id: 'bank', name: 'Banka', kind: 'bank', openingBalanceKurus: 1_000_000 };
const gold: Investment = {
  id: 'inv-1', name: 'Altın', kind: 'gold', costKurus: 100_001, currentValueKurus: 150_001, goldCentigrams: 333,
  accountId: 'bank', purchasedAt: '2026-06-01',
};
const details = { id: 'sale-1', proceedsKurus: 60_000, accountId: 'bank', soldOn: '2026-12-10' };
const balance = (investments: Investment[], sales: ReturnType<typeof sellInvestment>['sale'][]) =>
  accountBalances({ accounts: [bank], transactions: [], transfers: [], investments, sales }).find(
    ({ account }) => account.id === 'bank'
  )!.balanceKurus;

test('bir kısmı satılınca maliyet ve miktar kuruşu kuruşuna bölünür', () => {
  const { sale, left } = sellInvestment(gold, { sold: 111, total: 333 }, details);
  expect(sale.goldCentigrams).toBe(111);
  expect(left!.goldCentigrams).toBe(222);
  expect(sale.costKurus + left!.costKurus).toBe(gold.costKurus);
  expect(saleProfit(sale)).toBe(60_000 - sale.costKurus);
});

test('satış hesaba yalnızca ele geçen parayı ekler, alış ödemesi yerinde kalır', () => {
  const before = balance([gold], []);
  const { sale, left } = sellInvestment(gold, { sold: 111, total: 333 }, details);
  expect(balance([left!], [sale])).toBe(before + 60_000);
  const all = sellInvestment(gold, { sold: 333, total: 333 }, details);
  expect(all.left).toBeNull();
  expect(balance([], [all.sale])).toBe(before + 60_000);
});

test('geri alınan satış yatırımı ve bakiyeyi eski hâline getirir', () => {
  const { sale, left } = sellInvestment(gold, { sold: 111, total: 333 }, details);
  const [back] = undoSale([left!], sale);
  expect(back).toMatchObject({ costKurus: gold.costKurus, goldCentigrams: 333 });
  expect(balance([back], [])).toBe(balance([gold], []));
  const whole = sellInvestment(gold, { sold: 1, total: 1 }, details).sale;
  expect(undoSale([], whole)[0]).toMatchObject({ id: 'inv-1', costKurus: gold.costKurus, accountId: 'bank' });
});

test('türü değişmiş kalana eklenmez, ayrı yatırım olarak döner', () => {
  const { sale, left } = sellInvestment(gold, { sold: 111, total: 333 }, details);
  const { goldCentigrams: _, ...changed } = { ...left!, kind: 'fund' as const };
  const list = undoSale([changed], sale);
  expect(list).toHaveLength(2);
  expect(new Set(list.map(({ id }) => id)).size).toBe(2);
});

test('satıştan önceki günde yatırım hâlâ eldedir', () => {
  const { sale } = sellInvestment(gold, { sold: 1, total: 1 }, details);
  expect(investmentsUntil([], [sale], '2026-12-09').investments).toHaveLength(1);
  expect(investmentsUntil([], [sale], '2026-12-10')).toEqual({ investments: [], sales: [sale] });
  expect(investmentsUntil([], [sale], '2026-05-01').investments).toEqual([]);
});

test('satışta geçen hesap silinemez', () => {
  const { sale } = sellInvestment(gold, { sold: 1, total: 1 }, details);
  const none = { transactions: [], transfers: [], investments: [], recurring: [] };
  expect(isAccountInUse('bank', { ...none, sales: [sale] })).toBe(true);
  expect(isAccountInUse('bank', { ...none, sales: [] })).toBe(false);
});
