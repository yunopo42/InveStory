import { usePathname, useRouter } from 'expo-router';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

import { VillageAvatar } from '@/shared/avatar/village-avatar';
import { useFinance } from '@/shared/finance/finance-provider';
import type { Transaction, TransactionCategory, Transfer } from '@/shared/types';

import { ContributionForm } from './contribution-form';
import { QuickActions } from './quick-actions';
import { TransactionForm } from './transaction-form';
import { TransferForm } from './transfer-form';

export type Entry =
  | { kind: 'income' | 'expense'; transaction?: Transaction; category?: TransactionCategory }
  | { kind: 'transfer'; transfer?: Transfer }
  | { kind: 'saving'; goalId?: string }
  | { kind: 'investment' };

type OpenEntry = (entry: Entry) => void;

const EntryContext = createContext<OpenEntry | null>(null);
const HideContext = createContext<Dispatch<SetStateAction<boolean>> | null>(null);

/** İşlem formlarını her ekranın üstünde açar ve hızlı işlem düğmesini gösterir. */
export function EntryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { records } = useFinance();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [actionsHidden, setActionsHidden] = useState(false);
  const goals = records?.goals ?? [];
  const hasGoal = goals.length > 0;
  const canTransfer = (records?.accounts.length ?? 0) > 1;

  const open = useMemo<OpenEntry>(
    () => (next) => {
      // Yatırım formu Yatırımlar ekranına aittir. Hedef ve ikinci hesap yoksa önce onlar eklenir.
      if (next.kind === 'investment') router.navigate('/investments?add=1');
      else if (next.kind === 'saving' && !hasGoal) router.navigate('/goals');
      else if (next.kind === 'transfer' && !canTransfer) router.navigate('/wallet');
      else setEntry(next);
    },
    [router, hasGoal, canTransfer]
  );
  const close = () => setEntry(null);

  return (
    <EntryContext value={open}>
      <HideContext value={setActionsHidden}>{children}</HideContext>
      {records && !actionsHidden && (
        <QuickActions onSelect={open} hasGoal={hasGoal} canTransfer={canTransfer} />
      )}
      {/* Diğer ekranlarda düğme `SceneScreen` içindedir. */}
      {records && !actionsHidden && pathname === '/' && <VillageAvatar />}
      {(entry?.kind === 'income' || entry?.kind === 'expense') && (
        <TransactionForm
          type={entry.kind}
          transaction={entry.transaction}
          category={entry.category}
          onClose={close}
        />
      )}
      {entry?.kind === 'transfer' && <TransferForm transfer={entry.transfer} onClose={close} />}
      {entry?.kind === 'saving' && (
        <ContributionForm goals={goals} goalId={entry.goalId} onClose={close} />
      )}
    </EntryContext>
  );
}

export function useOpenEntry(): OpenEntry {
  const open = useContext(EntryContext);
  if (!open) throw new Error('useOpenEntry, EntryProvider içinde kullanılmalı.');
  return open;
}

/** Kendi eylemleri olan bir kart açıkken hızlı işlem düğmesini gizler. */
export function useHideQuickActions(hidden: boolean): void {
  const setHidden = useContext(HideContext);
  useEffect(() => {
    setHidden?.(hidden);
    return () => setHidden?.(false);
  }, [setHidden, hidden]);
}
