import { useState } from 'react';

import { DEFAULT_ACCOUNT_ID, isAccountInUse } from '@/engine';
import { accountKindLabels, accountKinds } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatDate, readPastDate } from '@/shared/format/date';
import { buildingPicture } from '@/shared/finance/pictures';
import { newId } from '@/shared/format/id';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type { Account, AccountKind } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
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
  const { today, records, village, save, remove } = useFinance();
  const [id] = useState(() => account?.id ?? newId('acc'));
  const [name, setName] = useState(account?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'bank');
  const [sign, setSign] = useState<'plus' | 'minus'>(
    (account?.openingBalanceKurus ?? 0) < 0 ? 'minus' : 'plus'
  );
  const [opening, setOpening] = useState(
    toAmountInput(Math.abs(account?.openingBalanceKurus ?? 0))
  );
  /** Boşsa gün hiç yazılmamıştır; bütün kayıtlar açılış tutarının üstüne eklenir. */
  const [openedOn, setOpenedOn] = useState(() => {
    if (!account) return formatDate(today);
    return account.openingDate ? formatDate(account.openingDate) : '';
  });
  const [errors, setErrors] = useState<{ name?: string; opening?: string; openedOn?: string }>({});

  const submit = async () => {
    const amount = readAmount(opening, { allowZero: true });
    const trimmed = name.trim();
    const day = openedOn.trim() === '' ? null : readPastDate(openedOn, today);
    if (trimmed === '' || amount.kurus === null || day?.error) {
      setErrors({
        name: trimmed === '' ? 'Hesaba bir ad ver.' : undefined,
        opening: amount.error,
        openedOn: day?.error,
      });
      return false;
    }
    await save('accounts', {
      id,
      name: trimmed,
      kind,
      // -0 kaydedilmesin.
      openingBalanceKurus: (kind === 'card' || sign === 'minus') && amount.kurus > 0 ? -amount.kurus : amount.kurus,
      ...(day?.date && { openingDate: day.date }),
    });
    return true;
  };

  const isDefault = id === DEFAULT_ACCOUNT_ID;
  const inUse =
    account !== undefined &&
    records !== null &&
    // Onay bekleyen satırın hesabı silinirse para başka hesaba yazılırdı.
    (isAccountInUse(account.id, records) || records.drafts.some(({ accountId }) => accountId === account.id));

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
      {kind !== 'card' && (
        <ChipPicker label="Başlangıçta" options={signOptions} selected={sign} onSelect={setSign} />
      )}
      <AmountField
        label={kind === 'card' ? 'Kartın borcu (TL)' : 'Hesaptaki para (TL)'}
        value={opening}
        onChangeText={(value) => {
          setOpening(value);
          // Tutarı şimdi yazan kullanıcı bugünkü parayı kastediyordur.
          if (openedOn === '') setOpenedOn(formatDate(today));
          setErrors({});
        }}
        error={errors.opening}
      />
      <DateField
        label="Bu tutar hangi günün?"
        value={openedOn}
        onChangeText={(value) => {
          setOpenedOn(value);
          setErrors({});
        }}
        error={errors.openedOn}
        hint={
          openedOn === ''
            ? 'Boş kalırsa bütün kayıtların bu tutarın üstüne eklenir.'
            : 'O günden önceki kayıtlar bu tutarın içinde sayılır, bakiyeni bir daha değiştirmez.'
        }
        today={today}
      />
      {kind === 'card' && (
        <ThemedText type="small" themeColor="textSecondary">
          Kartla yaptığın harcama borcu artırır. Borcu ödeyince hesaplar arası transfer ekle; böylece gider iki kez
          sayılmaz.
        </ThemedText>
      )}
      {inUse && !isDefault && (
        <ThemedText type="small" themeColor="textSecondary">
          Bu hesabın kayıtları olduğu için silinemez.
        </ThemedText>
      )}
    </FormSheet>
  );
}
