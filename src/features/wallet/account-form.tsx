import { useState } from 'react';

import { DEFAULT_ACCOUNT_ID, isAccountInUse } from '@/engine';
import { accountKindLabels, accountKinds } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { newId } from '@/shared/format/id';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { Account, AccountKind } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

const kindOptions = accountKinds.map((value) => ({ value, label: accountKindLabels[value] }));

const signOptions = [
  { value: 'plus', label: 'Param var' },
  { value: 'minus', label: 'Borcum var' },
] as const;

interface AccountFormProps {
  account?: Account;
  onClose: () => void;
}

export function AccountForm({ account, onClose }: AccountFormProps) {
  const { records, village, save, remove } = useFinance();
  const [id] = useState(() => account?.id ?? newId('acc'));
  const [name, setName] = useState(account?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'bank');
  const [sign, setSign] = useState<'plus' | 'minus'>(
    (account?.openingBalanceKurus ?? 0) < 0 ? 'minus' : 'plus'
  );
  const [opening, setOpening] = useState(
    toAmountInput(Math.abs(account?.openingBalanceKurus ?? 0))
  );
  const [errors, setErrors] = useState<{ name?: string; opening?: string }>({});

  const submit = async () => {
    const amount = readAmount(opening, { allowZero: true });
    const trimmed = name.trim();
    if (trimmed === '' || amount.kurus === null) {
      setErrors({ name: trimmed === '' ? 'Hesaba bir ad ver.' : undefined, opening: amount.error });
      return false;
    }
    await save('accounts', {
      id,
      name: trimmed,
      kind,
      openingBalanceKurus: sign === 'minus' ? -amount.kurus : amount.kurus,
    });
    return true;
  };

  const isDefault = id === DEFAULT_ACCOUNT_ID;
  const inUse = account !== undefined && records !== null && isAccountInUse(account.id, records);

  return (
    <FormSheet
      title={account ? 'Hesabı düzenle' : 'Hesap ekle'}
      picture={buildingPicture('bank', village)}
      onSubmit={submit}
      onClose={onClose}
      removal={
        account && !isDefault && !inUse
          ? {
              label: 'Hesabı sil',
              question: `"${account.name}" silinsin mi? Bu işlem geri alınamaz.`,
              onConfirm: () => remove('accounts', account.id),
            }
          : undefined
      }>
      <TextField
        label="Ad"
        placeholder="Örneğin maaş hesabı"
        maxLength={30}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setErrors({});
        }}
        error={errors.name}
      />
      <ChipPicker label="Tür" options={kindOptions} selected={kind} onSelect={setKind} />
      <ChipPicker
        label="Başlangıçta"
        options={signOptions}
        selected={sign}
        onSelect={setSign}
      />
      <AmountField
        label="Başlangıç tutarı (TL)"
        value={opening}
        onChangeText={(value) => {
          setOpening(value);
          setErrors({});
        }}
        error={errors.opening}
      />
      {inUse && !isDefault && (
        <ThemedText type="small" themeColor="textSecondary">
          Bu hesabın kayıtları olduğu için silinemez.
        </ThemedText>
      )}
    </FormSheet>
  );
}
