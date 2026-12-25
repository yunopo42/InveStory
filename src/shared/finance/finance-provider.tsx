import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  accountBalances,
  calculateVillage,
  dayOf,
  goalProgress,
  moneySummary,
  withDefaultAccount,
  type AccountBalance,
  type MoneySummary,
} from '@/engine';
import { storage, type Repository, type Snapshot } from '@/shared/storage';
import type {
  Contribution,
  DateString,
  Investment,
  MarketPrices,
  MonthString,
  Transaction,
  Transfer,
  VillageState,
} from '@/shared/types';

import { withMarketPrices } from './market-value';
import { useMarketPrices } from './use-market-prices';
import { emitVillageEvent } from './village-events';

export type FinanceRecords = Omit<Snapshot, 'village'>;

type ListName = keyof FinanceRecords;
type RecordOf<K extends ListName> = FinanceRecords[K][number];

export interface Finance {
  /** Bugünün tarihi ve ayı, Türkiye saatine göre. */
  today: DateString;
  month: MonthString;
  /** Kayıtlar okunana kadar `null`. Döviz ve gram altının değeri son fiyatla hesaplanmıştır. */
  records: FinanceRecords | null;
  /** Son alınan döviz kurları ve altın fiyatı. İnternet yoksa eski olabilir, zamanı içindedir. */
  prices: MarketPrices;
  balances: AccountBalance[];
  summary: MoneySummary | null;
  village: VillageState | null;
  failed: boolean;
  reload: () => Promise<void>;
  save: <K extends ListName>(list: K, item: RecordOf<K>) => Promise<void>;
  remove: (list: ListName, id: string) => Promise<void>;
  /** Bütün kayıtların yerine bunları koyar. */
  replaceAll: (snapshot: Snapshot) => Promise<void>;
}

const LISTS: readonly ListName[] = [
  'accounts',
  'transactions',
  'transfers',
  'budgets',
  'investments',
  'goals',
  'contributions',
];

const NO_PRICES: MarketPrices = { rates: {}, gold: null };

const FinanceContext = createContext<Finance | null>(null);

async function readRecords(): Promise<FinanceRecords> {
  const lists = await Promise.all(LISTS.map((name) => storage[name].list()));
  const records = Object.fromEntries(LISTS.map((name, index) => [name, lists[index]]));
  return records as unknown as FinanceRecords;
}

/** Yeni kaydın köyde hangi harekete dönüştüğü. Düzenlenen eski kayıt köyde canlanmaz. */
function announce(list: ListName, item: RecordOf<ListName>, before: FinanceRecords, today: DateString) {
  if (before[list].some(({ id }) => id === item.id)) return;

  if (list === 'transactions') {
    const { type, category, amountKurus } = item as Transaction;
    if (type === 'income') emitVillageEvent({ kind: 'income', building: 'farm', amountKurus });
    else {
      emitVillageEvent({
        kind: 'expense',
        building: category === 'other' ? 'castle' : category,
        amountKurus,
      });
    }
  } else if (list === 'transfers') {
    emitVillageEvent({ kind: 'transfer', building: 'bank', amountKurus: (item as Transfer).amountKurus });
  } else if (list === 'investments') {
    emitVillageEvent({ kind: 'investment', building: 'investment', amountKurus: (item as Investment).costKurus });
  } else if (list === 'contributions') {
    const contribution = item as Contribution;
    if (contribution.amountKurus <= 0) return;
    const goal = before.goals.find(({ id }) => id === contribution.goalId);
    const completes =
      goal !== undefined &&
      !goalProgress(goal, before.contributions, today).done &&
      goalProgress(goal, [...before.contributions, contribution], today).done;
    emitVillageEvent({
      kind: completes ? 'goal-completed' : 'saving',
      building: 'treasury',
      goalId: contribution.goalId,
      amountKurus: contribution.amountKurus,
    });
  }
}

/** Bütün ekranların para verisi. Kayıt değişince özetler ve köy yeniden hesaplanır. */
export function FinanceProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date().toISOString());
  /** Depodaki kayıtlar, olduğu gibi. */
  const [saved, setSaved] = useState<FinanceRecords | null>(null);
  const prices = useMarketPrices();
  /** Depodan okunan köy. Yalnızca kazanılmış seviyeler için gerekir. */
  const [savedVillage, setSavedVillage] = useState<VillageState | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [nextRecords, nextVillage] = await Promise.all([readRecords(), storage.village.get()]);
      setNow(new Date().toISOString());
      setSavedVillage(nextVillage);
      setSaved(nextRecords);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Depodan okuma bitince yazılır.
    reload();
    // Uygulama ertesi gün arka plandan dönünce gün ve ay yenilensin.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date().toISOString());
    });
    return () => subscription.remove();
  }, [reload]);

  const today = dayOf(now);
  const month = today.slice(0, 7);

  // Köy, özetler ve ekranlar aynı değeri görsün diye fiyatlar yalnızca burada uygulanır.
  const records = useMemo(
    () => saved && prices && { ...saved, investments: withMarketPrices(saved.investments, prices) },
    [saved, prices]
  );

  const village = useMemo(
    () => records && calculateVillage({ ...records, previousVillage: savedVillage, now }),
    [records, savedVillage, now]
  );

  useEffect(() => {
    // Kazanılan seviyeler kalıcı olsun. Yazılamazsa sonraki açılışta kayıtlardan yeniden hesaplanır.
    if (village) storage.village.set(village).catch(() => {});
  }, [village]);

  const save = useCallback(
    async <K extends ListName>(list: K, item: RecordOf<K>) => {
      await (storage[list] as unknown as Repository<RecordOf<K>>).save(item);
      if (records) announce(list, item, records, today);
      await reload();
    },
    [records, reload, today]
  );

  const remove = useCallback(
    async (list: ListName, id: string) => {
      await storage[list].remove(id);
      await reload();
    },
    [reload]
  );

  const replaceAll = useCallback(
    async (snapshot: Snapshot) => {
      await storage.replaceAll(snapshot);
      await reload();
    },
    [reload]
  );

  const value = useMemo<Finance>(
    () => ({
      today,
      month,
      records: records && { ...records, accounts: withDefaultAccount(records.accounts) },
      prices: prices ?? NO_PRICES,
      balances: records ? accountBalances(records) : [],
      summary: records && moneySummary(records, month),
      village,
      failed,
      reload,
      save,
      remove,
      replaceAll,
    }),
    [today, month, records, prices, village, failed, reload, save, remove, replaceAll]
  );

  return <FinanceContext value={value}>{children}</FinanceContext>;
}

export function useFinance(): Finance {
  const finance = useContext(FinanceContext);
  if (!finance) throw new Error('useFinance, FinanceProvider içinde kullanılmalı.');
  return finance;
}
