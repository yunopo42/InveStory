import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  accountBalances,
  addDueRecurring,
  calculateVillage,
  dayOf,
  goalProgress,
  moneySummary,
  openCategories,
  openIslands,
  periodOf,
  untilNextDay,
  withDefaultAccount,
  type AccountBalance,
  type MoneySummary,
  type VillageInput,
} from '@/engine';
import { useStorage } from '@/shared/account/account-provider';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import type { Repository, Snapshot, SnapshotChange } from '@/shared/storage';
import type {
  Contribution,
  DateString,
  Investment,
  IslandId,
  MarketPrices,
  PeriodKey,
  Transaction,
  TransactionCategory,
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
  /** Açık adalar, geçiş sırasıyla. */
  islands: IslandId[];
  /** Açık adalara göre seçilebilen kategoriler; "Diğer" sondadır. */
  categories: TransactionCategory[];
  /** Köyün hesaplandığı veri; geçmiş dönemler de bundan bulunur. */
  villageInput: VillageInput | null;
  failed: boolean;
  reload: () => Promise<void>;
  save: <K extends ListName>(list: K, item: RecordOf<K>) => Promise<void>;
  remove: (list: ListName, id: string) => Promise<void>;
  /**
   * Verilen listelerin yerine bunları koyar, diğerlerine dokunmaz. Yeni liste eskisinden türüyorsa
   * fonksiyon ver: o sırada gelen bir mail ya da başka bir kayıt ezilmez.
   */
  replace: (change: SnapshotChange) => Promise<void>;
}

const NO_PRICES: MarketPrices = { rates: {}, gold: null };

const FinanceContext = createContext<Finance | null>(null);

/** Yeni kaydın köyde hangi harekete dönüştüğü. Düzenlenen eski kayıt köyde canlanmaz. */
function announce(list: ListName, item: RecordOf<ListName>, before: Snapshot) {
  if (before[list].some(({ id }) => id === item.id)) return;

  if (list === 'transactions') {
    const { type, refund, category, amountKurus } = item as Transaction;
    if (type === 'income') emitVillageEvent({ kind: 'income', building: 'farm', amountKurus });
    // Geri gelen para bir harcama gezisi değildir; binanın seviyesi zaten yükselir.
    else if (!refund) {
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
    if (!goal) {
      const payment = before.payments.find(({ id }) => id === contribution.goalId);
      if (payment) {
        emitVillageEvent({
          kind: 'saving',
          building: payment.category === 'other' ? 'castle' : payment.category,
          amountKurus: contribution.amountKurus,
        });
      }
      return;
    }
    const completes =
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
  const storage = useStorage();
  const [now, setNow] = useState(() => new Date().toISOString());
  /** Depodaki kayıtlar, olduğu gibi. */
  const [saved, setSaved] = useState<Snapshot | null>(null);
  const { preferences } = usePreferences();
  const startDay = preferences?.periodStartDay ?? null;
  const prices = useMarketPrices();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const nextRecords = await storage.snapshot();
      setNow(new Date().toISOString());
      setSaved(nextRecords);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [storage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Depodan okuma bitince yazılır.
    reload();
    // Uygulama ertesi gün arka plandan dönünce gün ve dönem yenilensin.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date().toISOString());
    });
    const stop = storage.subscribe((source) => {
      if (source === 'account') reload();
    });
    return () => {
      subscription.remove();
      stop();
    };
  }, [storage, reload]);

  // Uygulama gece yarısı açık duruyorsa da gün, gerekiyorsa dönem ilerlesin.
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date().toISOString()), untilNextDay(now) + 1000);
    return () => clearTimeout(timer);
  }, [now]);

  const today = dayOf(now);

  // Günü gelen maaş, kira gibi kayıtlar. Depodaki son hâle göre eklenir; iki kez çalışsa da kayıt tek kalır.
  useEffect(() => {
    if (!saved || !addDueRecurring(saved, today)) return;
    let added: Transaction[] = [];
    storage
      .replace((last) => {
        const due = addDueRecurring(last, today);
        if (!due) return {};
        added = due.added;
        return { recurring: due.recurring, transactions: due.transactions };
      })
      .then(() => {
        // Geçmiş ayların kayıtları köyde canlanmaz, yalnızca bugünkü.
        added.filter(({ date }) => date === today).forEach((item) => announce('transactions', item, saved));
        return reload();
      })
      .catch(() => {});
  }, [storage, saved, today, reload]);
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

  const islands = useMemo(() => openIslands(records?.islands ?? [], today), [records, today]);
  const categories = useMemo(() => openCategories(islands), [islands]);

  const save = useCallback(
    async <K extends ListName>(list: K, item: RecordOf<K>) => {
      await (storage[list] as unknown as Repository<RecordOf<K>>).save(item);
      if (records) announce(list, item, records);
      await reload();
    },
    [storage, records, reload]
  );

  const remove = useCallback(
    async (list: ListName, id: string) => {
      await storage[list].remove(id);
      await reload();
    },
    [storage, reload]
  );

  const replace = useCallback(
    async (change: SnapshotChange) => {
      await storage.replace(
        typeof change === 'function'
          ? (last) => change({ ...last, accounts: withDefaultAccount(last.accounts) })
          : change
      );
      await reload();
    },
    [storage, reload]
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
      islands,
      categories,
      villageInput,
      failed,
      reload,
      save,
      remove,
      replace,
    }),
    [
      today,
      period,
      startDay,
      records,
      prices,
      village,
      islands,
      categories,
      villageInput,
      failed,
      reload,
      save,
      remove,
      replace,
    ]
  );

  return <FinanceContext value={value}>{children}</FinanceContext>;
}

export function useFinance(): Finance {
  const finance = useContext(FinanceContext);
  if (!finance) throw new Error('useFinance, FinanceProvider içinde kullanılmalı.');
  return finance;
}
