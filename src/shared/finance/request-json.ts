const TIMEOUT_MS = 10_000;

/** `fetch`in kullandığımız kadarı. Testler kendi cevabını verir. */
export type Request = (
  url: string,
  options: { signal: AbortSignal; cache?: 'no-store' }
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Adresteki JSON'u okur. İnternet yoksa, cevap gecikirse ya da JSON değilse `null`. */
export async function requestJson(
  url: string,
  request: Request,
  options: { cache?: 'no-store' } = {}
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await request(url, { ...options, signal: controller.signal });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
