import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { newId } from '@/shared/format/id';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { Account, StatementSource } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { debtBeforePayment } from './approve';
import { needsAnswer, prepareImport } from './prepare-import';
import { readPastedText, type FileReading } from './reading/read-file';

export type OpenedStatement = Extract<FileReading, { ok: true }>;

const NEW_CARD = 'new-card';
const moveOptions = [
  { value: 'move', label: 'Bu hesaba taşı' },
  { value: 'keep', label: 'Olduğu gibi kalsın' },
] as const;

interface ImportSheetProps {
  /** Okunmuş dosya. Verilmezse önce yapıştırılacak yazı sorulur. */
  opened?: OpenedStatement;
  source: StatementSource;
  onClose: () => void;
}

/** Okunan ekstrenin özeti ve hangi hesaba ait olduğu. Onaylanınca eksikler taslak olur. */
export function ImportSheet({ opened: given, source, onClose }: ImportSheetProps) {
  const { today, records, village, balances, replace } = useFinance();
  const [opened, setOpened] = useState(given ?? null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [chosen, setChosen] = useState<string | null>(null);
  const [cardId] = useState(() => newId('acc'));
  const [move, setMove] = useState<'move' | 'keep'>('move');
  const reading = opened?.reading ?? null;

  const accounts = balances.map(({ account }) => account);
  const isCard = reading?.card ?? false;
  const cards = accounts.filter(({ kind }) => kind === 'card');
  const suggested = isCard ? (cards[0]?.id ?? NEW_CARD) : (accounts.find(({ kind }) => kind !== 'card')?.id ?? '');
  const selected = chosen ?? suggested;
  const accountId = selected === NEW_CARD ? cardId : selected;
  const accountOptions = [
    ...(isCard && cards.length === 0 ? [{ value: NEW_CARD, label: 'Yeni kart hesabı' }] : []),
    ...accounts.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const plan = useMemo(
    () => opened && records && prepareImport({ ...opened, source, accountId, records, today }),
    [opened, records, source, accountId, today]
  );
  const cardDebtKurus = opened?.reading.previousDebtKurus ?? debtBeforePayment(plan?.drafts ?? []);
  const seen = opened !== null && (records?.statements.some(({ id }) => id === opened.contentId) ?? false);

  const read = () => {
    const result = readPastedText(text, today);
    if (result.ok) setOpened(result);
    else setError(result.error);
    return false;
  };

  const submit = async () => {
    if (!opened) return read();
    if (!plan || !records || seen) return true;
    const card: Account = {
      id: cardId,
      name: 'Kredi kartı',
      kind: 'card',
      openingBalanceKurus: 0 - cardDebtKurus,
    };
    const moved = move === 'move' ? new Set(plan.otherAccountIds) : new Set<string>();
    await replace((last) => ({
      ...(selected === NEW_CARD && { accounts: [...last.accounts, card] }),
      ...(moved.size > 0 && {
        transactions: last.transactions.map((item) => (moved.has(item.id) ? { ...item, accountId } : item)),
      }),
      statements: [...last.statements, plan.statement],
      drafts: [...last.drafts, ...plan.drafts],
    }));
    return true;
  };

  if (!opened || !plan) {
    return (
      <FormSheet
        title="Ekstreni yapıştır"
        picture={buildingPicture('post', village)}
        submitLabel="Oku"
        onSubmit={submit}
        onClose={onClose}>
        <TextField
          autoFocus
          multiline
          label="Ekstredeki satırlar"
          placeholder={'03.12.2026  Migros  345,60\n04.12.2026  Shell  1.500,00'}
          hint="Banka uygulamandan, mailden ya da PDF'ten kopyalayabilirsin. Yazı telefonunda okunur, hiçbir yere gönderilmez."
          style={styles.paste}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(undefined);
          }}
          error={error}
        />
      </FormSheet>
    );
  }

  const questions = plan.drafts.filter(needsAnswer).length;
  return (
    <FormSheet
      page={1}
      title={plan.statement.title}
      picture={buildingPicture('post', village)}
      submitLabel={seen || plan.drafts.length === 0 ? 'Tamam' : 'Taslaklara ekle'}
      onSubmit={submit}
      onClose={onClose}>
      {seen ? (
        <ThemedText>Bu ekstreyi daha önce okumuştum, yeni bir şey eklemiyorum.</ThemedText>
      ) : (
        <>
          <View style={styles.tiles}>
            <Tile value={plan.statement.lineCount} label="satır okudum" />
            <Tile value={plan.statement.knownCount} label="zaten kayıtlı" />
            <Tile value={plan.drafts.length} label="eksik" strong />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {plan.drafts.length === 0
              ? 'Hiç eksiğin yok, hepsini yazmışsın.'
              : `Eksikler onayını bekler; onaylayana kadar bakiyeni ve köyü değiştirmez.${
                  questions > 0 ? ` ${questions} tanesini sana soracağım.` : ''
                }`}
          </ThemedText>
          {plan.statement.incomplete && (
            <ThemedText themeColor="warning">
              ⚠ Satırların toplamı ekstrede yazanı tutmuyor, eksik okunmuş olabilir. Onaylamadan önce ekstrenle
              karşılaştır.
            </ThemedText>
          )}
          {accountOptions.length > 1 && (
            <ChipPicker
              label="Bu ekstre hangi hesabının?"
              options={accountOptions}
              selected={selected}
              onSelect={setChosen}
              hint={
                selected === NEW_CARD
                  ? `Kart hesabı ${formatTl(cardDebtKurus)} borçla açılır. Cüzdan'dan değiştirebilirsin.`
                  : undefined
              }
            />
          )}
          {plan.otherAccountIds.length > 0 && (
            <ChipPicker
              label={`Yazdığın ${plan.otherAccountIds.length} harcama başka hesapta`}
              options={moveOptions}
              selected={move}
              onSelect={setMove}
              hint={`Ekstreye göre bunlar bu hesaptan ödendi: ${exampleOf(plan.otherAccountIds[0])}.`}
            />
          )}
        </>
      )}
    </FormSheet>
  );

  function exampleOf(id: string): string {
    const item = records?.transactions.find((transaction) => transaction.id === id);
    if (!item) return '';
    return `${item.note ?? categoryLabels[item.category]}, ${formatTl(item.amountKurus)}`;
  }
}

function Tile({ value, label, strong }: { value: number; label: string; strong?: boolean }) {
  return (
    <ThemedView type={strong ? 'accentSoft' : 'backgroundElement'} style={styles.tile}>
      <ThemedText type="title">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.tileLabel}>
        {label}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  paste: {
    minHeight: 200,
  },
  tiles: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  tileLabel: {
    textAlign: 'center',
  },
});
