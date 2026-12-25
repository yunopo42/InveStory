import { useFinance } from '@/shared/finance/finance-provider';
import { ChipPicker } from '@/shared/ui/chip-picker';

interface AccountPickerProps {
  label: string;
  selected: string;
  onSelect: (accountId: string) => void;
  error?: string;
}

/** Tek hesap varken seçim gerekmediği için görünmez. */
export function AccountPicker(props: AccountPickerProps) {
  const { balances } = useFinance();
  if (balances.length < 2) return null;

  return (
    <ChipPicker
      {...props}
      options={balances.map(({ account }) => ({ value: account.id, label: account.name }))}
    />
  );
}
