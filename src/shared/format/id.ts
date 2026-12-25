/** Yeni kayıt için benzersiz kimlik. Örneğin `newId('tx')` → `tx-mjk3f9a1-4c8b2e1f`. */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
