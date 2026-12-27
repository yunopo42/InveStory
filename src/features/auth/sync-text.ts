import type { SyncState } from '@/shared/account/account-provider';
import type { SyncFailure } from '@/shared/account/sync';

const failures: Record<SyncFailure, string> = {
  offline: 'İnternete ulaşamadım. Değişikliklerin bu cihazda duruyor, bağlanınca hesabına gider.',
  'signed-out': 'Oturumun sona ermiş. Değişikliklerin bu cihazda duruyor; çıkıp yeniden girince hesabına gider.',
  newer: 'Köyün, uygulamanın daha yeni bir sürümüyle kaydedilmiş. Sayfayı yenile ya da uygulamayı güncelle.',
  broken: 'Bir kayıt okunamadığı için hesabınla eşitlemeyi durdurdum. Bu cihazdaki kayıtların duruyor.',
  busy: 'Başka bir cihazın aynı anda yazıyor. Birazdan yeniden denerim.',
};

export function syncText(sync: SyncState): string {
  if (sync.state === 'saving') return 'Hesabına kaydediliyor…';
  if (sync.state === 'failed') return failures[sync.reason];
  return 'Köyün hesabında kayıtlı. Aynı hesapla girdiğin her cihazda açılır.';
}

/** Köy bu cihaza ilk kez alınamadığında. */
export function openFailureText(reason: SyncFailure): string {
  if (reason === 'offline') return 'İnternetini kontrol edip tekrar dene. Kayıtların hesabında duruyor.';
  if (reason === 'signed-out') return 'Oturum açılamadı. Yeniden giriş yapmayı dene.';
  if (reason === 'broken') return 'Hesabındaki bir kayıt okunamadı. Hiçbir şey silinmedi.';
  return failures[reason];
}
