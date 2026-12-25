import {
  accountKindLabels,
  categoryLabels,
  currencyLabels,
  incomeSourceLabels,
} from '@/shared/finance/categories';
import { buildingInfo, structureNames } from '@/shared/finance/building-info';
import { isDateString } from '@/shared/format/date';
import type {
  Account,
  Budget,
  BuildingLevel,
  BuildingState,
  BuildingType,
  Contribution,
  Goal,
  Investment,
  InvestmentKind,
  Preferences,
  Timestamp,
  Transaction,
  Transfer,
  VillageState,
} from '@/shared/types';

import type { Snapshot } from './types';

const APP = 'dragons-haven';
const VERSION = 1;

export interface Backup {
  createdAt: Timestamp;
  villageName: string;
  snapshot: Snapshot;
}

/** Bütün kayıtların okunabilir metni (JSON). */
export function writeBackup({ createdAt, villageName, snapshot }: Backup): string {
  const { village, ...records } = snapshot;
  const levels = village && Object.values(village.buildings).map(({ type, level }) => [type, level]);
  return JSON.stringify(
    {
      app: APP,
      version: VERSION,
      createdAt,
      villageName,
      ...records,
      levels: levels && Object.fromEntries(levels),
    },
    null,
    2
  );
}

export type BackupResult = { backup: Backup; error?: undefined } | { backup: null; error: string };

type Check = (value: unknown) => boolean;
/** Tipin her alanı burada olmak zorunda; yeni alan eklenince TypeScript hatırlatır. */
type Shape<T> = { [K in keyof Required<T>]: Check };

const text: Check = (value) => typeof value === 'string' && value !== '' && value.length <= 200;
const amount: Check = (value) => Number.isSafeInteger(value);
const positive: Check = (value) => Number.isSafeInteger(value) && (value as number) > 0;
const notNegative: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0;
const day: Check = isDateString;
const month: Check = (value) => typeof value === 'string' && day(`${value}-01`);
const oneOf =
  (options: object): Check =>
  (value) =>
    typeof value === 'string' && Object.hasOwn(options, value);
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);

const investmentKinds: Record<InvestmentKind, true> = {
  gold: true,
  currency: true,
  stock: true,
  fund: true,
  crypto: true,
  other: true,
};

const account: Shape<Account> = {
  id: text,
  name: text,
  kind: oneOf(accountKindLabels),
  openingBalanceKurus: amount,
};
const transaction: Shape<Transaction> = {
  id: text,
  type: oneOf({ income: true, expense: true }),
  amountKurus: positive,
  category: oneOf(categoryLabels),
  incomeSource: optional(oneOf(incomeSourceLabels)),
  accountId: optional(text),
  note: optional(text),
  date: day,
};
const transfer: Shape<Transfer> = {
  id: text,
  fromAccountId: text,
  toAccountId: text,
  amountKurus: positive,
  note: optional(text),
  date: day,
};
const budget: Shape<Budget> = {
  id: text,
  category: oneOf(categoryLabels),
  limitKurus: positive,
  month,
};
const investment: Shape<Investment> = {
  id: text,
  name: text,
  kind: oneOf(investmentKinds),
  costKurus: notNegative,
  currentValueKurus: notNegative,
  currency: optional(oneOf(currencyLabels)),
  currencyAmountCents: optional(positive),
  goldCentigrams: optional(positive),
  accountId: optional(text),
  purchasedAt: day,
};
const goal: Shape<Goal> = {
  id: text,
  title: text,
  targetKurus: positive,
  dueDate: optional(day),
  structure: optional(oneOf(structureNames)),
};
const contribution: Shape<Contribution> = { id: text, goalId: text, amountKurus: amount, date: day };

class Broken extends Error {}

/** Yalnızca bilinen alanları alır; biri bile bozuksa ya da kimlikler tekrarlıyorsa yedek reddedilir. */
function readList<T extends { id: string }>(value: unknown, shape: Shape<T>): T[] {
  if (!Array.isArray(value)) throw new Broken();
  const fields = Object.entries(shape) as [string, Check][];
  const items = value.map((item: unknown) => {
    if (typeof item !== 'object' || item === null) throw new Broken();
    const record = item as Record<string, unknown>;
    if (!fields.every(([field, check]) => check(record[field]))) throw new Broken();
    return Object.fromEntries(
      fields.flatMap(([field]) => (record[field] === undefined ? [] : [[field, record[field]]]))
    ) as unknown as T;
  });
  if (new Set(items.map(({ id }) => id)).size !== items.length) throw new Broken();
  return items;
}

/** Köy kayıtlardan yeniden hesaplanır, buradan yalnızca kazanılmış seviyeler kullanılır. */
function readLevels(value: unknown, createdAt: Timestamp): VillageState | null {
  if (value === null || value === undefined) return null;
  const levels = value as Record<string, unknown>;
  const buildings = (Object.keys(buildingInfo) as BuildingType[]).map((type): BuildingState => {
    const level = levels[type];
    if (!Number.isInteger(level) || (level as number) < 1 || (level as number) > 5) throw new Broken();
    return { type, level: level as BuildingLevel, status: 'on-track', next: null };
  });
  return {
    buildings: Object.fromEntries(buildings.map((item) => [item.type, item])) as VillageState['buildings'],
    dragon: { mood: 'calm' },
    updatedAt: createdAt,
  };
}

/** Seçilen dosyayı baştan sona denetler; geçerli değilse mevcut kayıtlara hiç dokunulmaz. */
export function readBackup(content: string): BackupResult {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(content);
  } catch {
    return { backup: null, error: 'Bu dosya bir yedek değil.' };
  }
  if (data?.app !== APP) return { backup: null, error: "Bu dosya Dragon's Haven yedeği değil." };
  if (data.version !== VERSION) {
    return { backup: null, error: 'Bu yedek uygulamanın daha yeni bir sürümüyle alınmış.' };
  }
  try {
    const { createdAt, villageName } = data;
    if (typeof createdAt !== 'string' || !day(createdAt.slice(0, 10))) throw new Broken();
    return {
      backup: {
        createdAt,
        villageName: readVillageName(villageName),
        snapshot: {
          accounts: readList(data.accounts, account),
          transactions: readList(data.transactions, transaction),
          transfers: readList(data.transfers, transfer),
          budgets: readList(data.budgets, budget),
          investments: readList(data.investments, investment),
          goals: readList(data.goals, goal),
          contributions: readList(data.contributions, contribution),
          village: readLevels(data.levels, createdAt),
        },
      },
    };
  } catch (error) {
    if (!(error instanceof Broken)) throw error;
    return { backup: null, error: 'Yedek dosyası bozuk, içindeki bir kayıt okunamadı.' };
  }
}

export const VILLAGE_NAME_LIMIT = 24;

function readVillageName(value: unknown): Preferences['villageName'] {
  return typeof value === 'string' ? value.slice(0, VILLAGE_NAME_LIMIT) : '';
}

/** Hiç kaydı olmayan başlangıç. */
export const emptySnapshot: Snapshot = {
  accounts: [],
  transactions: [],
  transfers: [],
  budgets: [],
  investments: [],
  goals: [],
  contributions: [],
  village: null,
};
