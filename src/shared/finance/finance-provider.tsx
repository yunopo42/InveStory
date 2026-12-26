import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  accountBalances,
  calculateVillage,
  dayOf,
  goalProgress,
  moneySummary,
  periodOf,
  withDefaultAccount,
  type AccountBalance,
  type MoneySummary,
  type VillageInput,
} from '@/engine';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { storage, type Repository, type Snapshot } from '@/shared/storage';
import type {
  Contribution,
  DateString,
  Investment,
  MarketPrices,
  PeriodKey,
  Transaction,
  Transfer,
  VillageState,
} from '@/shared/types';

import { withMarketPrices } from './market-value';
import { useMarketPrices } from './use-market-prices';
import { emitVillageEvent } from './village-events';

type ListName = keyof Snapshot;
type RecordOf<K extends ListName> = Snapshot[K][number];

export interface Finance {
  /** Bugünün tarihi, Türkiye saatine göre. */
  today: DateString;
  /** İçinde bulunulan dönem ve dönemlerin başladığı gün. */
  period: PeriodKey;
  startDay: number;
  /** Kayıtlar okunana kadar `null`. Döviz ve gram altının değeri son fiyatla hesaplanmıştır. */
  records: Snapshot | null;
  /** Son alınan döviz kurları ve altın fiyatı. İnternet yoksa eski olabilir, zamanı içindedir. */
  prices: MarketPrices;
  balances: AccountBalance[];
  summary: MoneySummary | null;
  village: VillageState | null;
  /** Köyün hesaplandığı veri; geçmiş dönemler de bundan bulunur. */
  villageInput: VillageInput | null;
  failed: boolean;
  reload: () => Promise<void>;
  save: <K extends ListName>(list: K, item: RecordOf<K>) => Promise<void>;
  remove: (list: ListName, id: string) => Promise<void>;
  /** Verilen listelerin yerine bunları koyar, diğerlerine dokunmaz. */
  replace: (lists: Partial<Snapshot>) => Promise<void>;
}

const LISTS: readonly ListName[] = [
  'accounts',
  'transactions',
  'transfers',
  'budgets',
  'investments',
  'goals',
  'contributions',
  'targets',
];

const NO_PRICES: MarketPrices = { rates: {}, gold: null };

const FinanceContext = createContext<Finance | null>(null);

async function readRecords(): Promise<Snapshot> {
  const lists = await Promise.all(LISTS.map((name) => storage[name].list()));
  const records = Object.fromEntries(LISTS.map((name, index) => [name, lists[index]]));
  return records as unknown as Snapshot;
}

/** Yeni kaydın köyde hangi harekete dönüştüğü. Düzenlenen eski kayıt köyde canlanmaz. */
function announce(list: ListName, item: RecordOf<ListName>, before: Snapshot) {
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
      !goalProgress(goal, before.contributions).done &&
      goalProgress(goal, [...before.contributions, contribution]).done;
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
  const [saved, setSaved] = useState<Snapshot | null>(null);
  const { preferences } = usePreferences();
  const startDay = preferences?.periodStartDay ?? null;
  const prices = useMarketPrices();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const nextRecords = await readRecords();
      setNow(new Date().toISOString());
      setSaved(nextRecords);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Depodan okuma bitince yazılır.
    reload();
    // Uygulama ertesi gün arka plandan dönünce gün ve dönem yenilensin.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date().toISOString());
    });
    return () => subscription.remove();
  }, [reload]);

  const today = dayOf(now);
  const period = periodOf(today, startDay ?? 1);

  // Köy, özetler ve ekranlar aynı değeri görsün diye fiyatlar yalnızca burada uygulanır.
  const records = useMemo(
    // Dönemin günü bilinmeden hesap yapılmaz; ekranlar o ana kadar yükleniyor görünür.
    () =>
      saved && prices && startDay !== null
        ? { ...saved, investments: withMarketPrices(saved.investments, prices) }
        : null,
    [saved, prices, startDay]
  );

  const villageInput = useMemo(
    () => (records ? { ...records, startDay: startDay ?? 1, today } : null),
    [records, startDay, today]
  );
  const village = useMemo(() => villageInput && calculateVillage(villageInput), [villageInput]);

  const save = useCallback(
    async <K extends ListName>(list: K, item: RecordOf<K>) => {
      await (storage[list] as unknown as Repository<RecordOf<K>>).save(item);
      if (records) announce(list, item, records);
      await reload();
    },
    [records, reload]
  );

  const remove = useCallback(
    async (list: ListName, id: string) => {
      await storage[list].remove(id);
      await reload();
    },
    [reload]
  );

  const replace = useCallback(
    async (lists: Partial<Snapshot>) => {
      await storage.replace(lists);
      await reload();
    },
    [reload]
  );

  const value = useMemo<Finance>(
    () => ({
      today,
      period,
      startDay: startDay ?? 1,
      records: records && { ...records, accounts: withDefaultAccount(records.accounts) },
      prices: prices ?? NO_PRICES,
      balances: records ? accountBalances(records) : [],
      summary: records && moneySummary(records, period, startDay ?? 1),
      village,
      villageInput,
      failed,
      reload,
      save,
      remove,
      replace,
    }),
    [today, period, startDay, records, prices, village, villageInput, failed, reload, save, remove, replace]
  );

  return <FinanceContext value={value}>{children}</FinanceContext>;
}

export function useFinance(): Finance {
  const finance = useContext(FinanceContext);
  if (!finance) throw new Error('useFinance, FinanceProvider içinde kullanılmalı.');
  return finance;
}
