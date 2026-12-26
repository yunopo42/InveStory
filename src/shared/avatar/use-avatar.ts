import { avatars, type Avatar } from '@/assets/images/avatars/manifest';
import { usePreferences } from '@/shared/preferences/preferences-provider';

/** Kayıtlı karakter. Seçilmemişse ya da artık yoksa `null`. */
export function findAvatar(id: string | null | undefined): Avatar | null {
  return avatars.find((avatar) => avatar.id === id) ?? null;
}

export function useAvatar(): Avatar | null {
  return findAvatar(usePreferences().preferences?.avatar);
}
