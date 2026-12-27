/** En kısa şifre. Sunucudaki ayarla aynıdır. */
export const MIN_PASSWORD = 8;

const texts: Record<string, string> = {
  invalid_credentials: 'Mail adresi ya da şifre yanlış.',
  user_already_exists: 'Bu mail adresiyle bir hesap var. Giriş yapmayı dene.',
  email_exists: 'Bu mail adresiyle bir hesap var. Giriş yapmayı dene.',
  email_address_invalid: 'Bu mail adresi kabul edilmedi. Yazımını kontrol et.',
  validation_failed: 'Bu mail adresi kabul edilmedi. Yazımını kontrol et.',
  weak_password: `Şifren en az ${MIN_PASSWORD} karakter olmalı ve kolay tahmin edilmemeli.`,
  email_not_confirmed: 'Mail adresin henüz onaylanmadı. Sana gelen bağlantıya dokun.',
  over_request_rate_limit: 'Çok sık denendi. Birkaç dakika sonra tekrar dene.',
  over_email_send_rate_limit: 'Çok sık denendi. Birkaç dakika sonra tekrar dene.',
  signup_disabled: 'Yeni hesap açma şu an kapalı.',
};

/** Giriş hatasının kullanıcıya söylenecek sebebi. */
export function authErrorText(error: unknown): string {
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && Object.hasOwn(texts, code)) return texts[code];
  return 'Sunucuya ulaşamadım. İnternetini kontrol edip tekrar dene.';
}

export interface CredentialErrors {
  email?: string;
  password?: string;
}

/** Sunucuya gitmeden yakalanabilen yazım hataları. Hata yoksa `null`. */
export function checkCredentials(email: string, password: string, isNew: boolean): CredentialErrors | null {
  const errors: CredentialErrors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Mail adresini tam yaz, örneğin adin@ornek.com.';
  if (password === '') errors.password = 'Şifreni yaz.';
  else if (isNew && password.length < MIN_PASSWORD) errors.password = `En az ${MIN_PASSWORD} karakter olsun.`;
  return errors.email || errors.password ? errors : null;
}
