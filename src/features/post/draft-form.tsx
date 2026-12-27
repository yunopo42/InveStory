import { useState } from 'react';

import { categoryOnOpenIsland } from '@/engine';
import { AccountPicker } from '@/shared/entry/account-picker';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDate, readPastDate } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { Draft, DraftKind } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { draftKindLabels, isSpendingDraft } from './draft-text';

const kindOptions = (Object.keys(draftKindLabels) as DraftKind[]).map((value) => ({
  value,
  label: draftKindLabels[value],
}));

interface DraftFormProps {
  draft: Draft;
  onApprove: (draft: Draft) => Promise<void>;
  onDismiss: () => Promise<void>;
  onClose: () => void;
}

/** Tek bir taslağı düzeltip onaylama. */
export function DraftForm({ draft, onApprove, onDismiss, onClose }: DraftFormProps) {
  const { today, village, islands, categories } = useFinance();
  const [kind, setKind] = useState(draft.kind);
  const [category, setCategory] = useState(() => categoryOnOpenIsland(draft.category, islands));
  const [title, setTitle] = useState(draft.title);
  const [accountId, setAccountId] = useState(draft.accountId);
  const [amount, setAmount] = useState(toAmountInput(draft.amountKurus));
  const [date, setDate] = useState(formatDate(draft.date));
  const [touched, setTouched] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});
  const spending = isSpendingDraft({ ...draft, kind });

  const submit = async () => {
    const readAmountResult = readAmount(amount);
    const readDate = readPastDate(date, today);
    if (readAmountResult.kurus === null || readDate.date === null) {
      setErrors({ amount: readAmountResult.error, date: readDate.error });
      return false;
    }
    // Kullanıcı kategoriye dokunmadıysa okunan kategori korunur; adası sonra açılırsa işe yarar.
    const kept = category === categoryOnOpenIsland(draft.category, islands) ? draft.category : category;
    await onApprove({
      ...draft,
      kind,
      category: kept,
      title: title.trim(),
      accountId,
      amountKurus: readAmountResult.kurus,
      date: readDate.date,
      // Dokunulmamış şüpheli kategori öğrenilmez.
      doubts: !touched && draft.doubts.includes('category') ? ['category'] : [],
      candidates: [],
    });
    return true;
  };

  return (
    <FormSheet
      title={draftKindLabels[kind]}
      picture={
        spending ? categoryPicture(category, village) : buildingPicture(kind === 'income' ? 'farm' : 'bank', village)
      }
      submitLabel="Onayla"
      onSubmit={submit}
      onClose={onClose}
      removal={{
        label: 'Bu satırı yok say',
        question: 'Bu satır kayda geçmesin mi? Listeden çıkar.',
        onConfirm: onDismiss,
      }}>
      <AmountField
        main
        label="Tutar (TL)"
        value={amount}
        onChangeText={(value) => {
          setAmount(value);
          setErrors({});
        }}
        error={errors.amount}
      />
      {draft.installment && kind === 'expense' && (
        <ThemedText type="small" themeColor="textSecondary">
          {`${draft.installment.count} taksidin ${draft.installment.number}. taksidi. Her dönem yalnızca o dönemin taksidi gider olur.`}
        </ThemedText>
      )}
      <ChipPicker
        label="Bu ne?"
        options={kindOptions}
        selected={kind}
        onSelect={setKind}
        warning={draft.doubts.includes('kind') && kind === draft.kind ? 'Emin değilim, kontrol et.' : undefined}
      />
      {spending && (
        <ChipPicker
          label="Kategori"
          options={categories.map((value) => ({
            value,
            label: categoryLabels[value],
            picture: categoryPicture(value, village),
          }))}
          selected={category}
          onSelect={(value) => {
            setCategory(value);
            setTouched(true);
          }}
          warning={draft.doubts.includes('category') && !touched ? 'Kategoriyi bulamadım, seç.' : undefined}
          hint={touched ? `Bundan sonra "${draft.title}" için bu kategoriyi hatırlarım.` : undefined}
        />
      )}
      {(spending || kind === 'income') && (
        <TextField label="Ad" maxLength={60} value={title} onChangeText={setTitle} />
      )}
      <AccountPicker label="Hesap" selected={accountId} onSelect={setAccountId} />
      <DateField
        label="Tarih"
        value={date}
        onChangeText={(value) => {
          setDate(value);
          setErrors({});
        }}
        error={errors.date}
        warning={draft.doubts.includes('date') ? 'Tarihi kontrol et.' : undefined}
      />
    </FormSheet>
  );
}
