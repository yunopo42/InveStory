/**
 * Kişisel posta adresi: Resend gelen maili haber verir, telefon içeriğini buradan alır ve siler.
 * Deno'ya ya da bir pakete bağlı değildir, bu yüzden `npm test` ile denenir.
 */

/** Veritabanı. Hata olursa fırlatır. */
export interface Store {
  createdSince(iso: string): Promise<number>;
  create(addressKey: string, tokenHash: string): Promise<void>;
  /** Telefonun anahtarına ait kutu; kullanıldığı günü de günceller. */
  open(tokenHash: string): Promise<string | null>;
  close(mailboxId: string): Promise<void>;
  findByAddress(addressKey: string): Promise<string | null>;
  waiting(mailboxId: string): Promise<number>;
  /** Aynı mail ikinci kez gelirse bir şey yapmaz. */
  add(mailboxId: string, providerId: string): Promise<void>;
  /** Bekleyen mailler, eskiden yeniye. */
  list(mailboxId: string, limit: number): Promise<{ id: string; receivedAt: string }[]>;
  providerId(mailboxId: string, mailId: string): Promise<string | null>;
  remove(mailboxId: string, mailId: string): Promise<void>;
}

export interface Attachment {
  name: string;
  /** Dosyanın içeriği. Yoksa `problem` nedenini söyler. */
  base64?: string;
  problem?: 'too-large';
}

export interface MailContent {
  from: string;
  subject: string;
  text: string;
  html: string;
  attachments: Attachment[];
}

export interface Provider {
  /** Mail artık yoksa `null`. */
  read(providerId: string): Promise<MailContent | null>;
}

export interface MailboxConfig {
  store: Store;
  provider: Provider;
  /** Resend'in verdiği imza anahtarı, `whsec_…`. */
  webhookSecret: string;
  /** Adreslerin alan adı, örneğin `abc.resend.app`. */
  domain: string;
  now?: () => number;
}

const KEY_LENGTH = 20;
const KEY_LETTERS = 'abcdefghijklmnopqrstuvwxyz234567';
const MAX_WAITING = 200;
const MAX_LISTED = 20;
/** Bir saatte açılabilecek kutu. Kötüye kullanım veritabanını dolduramasın. */
const MAX_NEW_PER_HOUR = 200;
const MAX_WEBHOOK_BYTES = 256 * 1024;
/** İmzanın saati bundan eskiyse istek tekrar gönderilmiş olabilir. */
const MAX_SIGNATURE_AGE = 5 * 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const HEADERS = {
  // Kimlik tarayıcı çerezinden değil anahtardan gelir, bu yüzden her adres çağırabilir.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-mailbox-token, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Cache-Control': 'no-store',
};

const reply = (status: number, body: unknown = {}) => Response.json(body, { status, headers: HEADERS });

/**
 * `POST /in` Resend'in haberi, `POST /` yeni adres, `GET /` bekleyenler, `GET /<id>` mailin içeriği,
 * `DELETE /<id>` okunan maili siler, `DELETE /` adresi kapatır.
 */
export function createHandler(config: MailboxConfig): (request: Request) => Promise<Response> {
  const { store, provider, now = Date.now } = config;

  return async (request) => {
    // Supabase yolun başına fonksiyonun adını koyar.
    const path = new URL(request.url).pathname.replace(/^.*?\/mailbox(?=\/|$)/, '').replace(/^\/|\/$/g, '');
    const { method } = request;
    try {
      if (method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
      if (method === 'POST' && path === 'in') return await receive(request, config);
      if (method === 'POST' && path === '') {
        const hourAgo = new Date(now() - 60 * 60 * 1000).toISOString();
        if ((await store.createdSince(hourAgo)) >= MAX_NEW_PER_HOUR) return reply(429);
        const key = randomKey();
        const token = hex(crypto.getRandomValues(new Uint8Array(32)));
        await store.create(key, await sha256(token));
        return reply(201, { address: `${key}@${config.domain}`, token });
      }

      const token = request.headers.get('x-mailbox-token') ?? '';
      const mailbox = /^[0-9a-f]{64}$/.test(token) ? await store.open(await sha256(token)) : null;
      if (!mailbox) return reply(401);

      if (path === '') {
        if (method === 'GET') return reply(200, { mails: await store.list(mailbox, MAX_LISTED) });
        if (method === 'DELETE') {
          await store.close(mailbox);
          return reply(200);
        }
        return reply(405);
      }

      if (!UUID.test(path)) return reply(404);
      if (method === 'DELETE') {
        await store.remove(mailbox, path);
        return reply(200);
      }
      if (method !== 'GET') return reply(405);
      const providerId = await store.providerId(mailbox, path);
      const mail = providerId && (await provider.read(providerId));
      return mail ? reply(200, mail) : reply(404);
    } catch (error) {
      // Mailin kendisi kayda yazılmaz, yalnızca hatanın adı.
      console.error('mailbox', method, error instanceof Error ? error.message : 'bilinmeyen hata');
      return reply(500);
    }
  };
}

/** Resend'in haberi. İmza doğruysa ve adres varsa mailin numarası sıraya girer. */
async function receive(request: Request, { store, webhookSecret, domain, now = Date.now }: MailboxConfig) {
  const body = await request.text();
  if (body.length > MAX_WEBHOOK_BYTES) return reply(413);
  if (!(await isSigned(request.headers, body, webhookSecret, now()))) return reply(401);

  const event = JSON.parse(body) as {
    type?: string;
    data?: { email_id?: string; to?: string[]; cc?: string[]; bcc?: string[]; received_for?: string[] };
  };
  const providerId = event.data?.email_id;
  // Bilinmeyen haber ve adres hata sayılmaz, yoksa Resend aynı haberi saatlerce yeniden gönderir.
  if (event.type !== 'email.received' || !providerId) return reply(200);

  const { received_for = [], to = [], cc = [], bcc = [] } = event.data ?? {};
  // Kural ile yönlendirilen mailde "to" kullanıcının kendi adresidir, bizimki `received_for` içindedir.
  for (const key of addressKeys([...received_for, ...to, ...cc, ...bcc], domain)) {
    const mailbox = await store.findByAddress(key);
    if (mailbox && (await store.waiting(mailbox)) < MAX_WAITING) await store.add(mailbox, providerId);
  }
  return reply(200);
}

export function addressKeys(addresses: readonly string[], domain: string): string[] {
  const keys = addresses.flatMap((address) => {
    const [name, host] = address.toLowerCase().replace(/^.*<|>.*$/g, '').trim().split('@');
    return host === domain.toLowerCase() && /^[a-z2-7]{20}$/.test(name) ? [name] : [];
  });
  return [...new Set(keys)];
}

/** Resend haberleri Svix biçiminde imzalar: HMAC-SHA256(`id.zaman.gövde`), base64, `v1,` önekiyle. */
export async function isSigned(headers: Headers, body: string, secret: string, nowMs: number): Promise<boolean> {
  const id = headers.get('svix-id');
  const time = headers.get('svix-timestamp');
  const signatures = headers.get('svix-signature');
  if (!id || !time || !signatures) return false;
  if (!(Math.abs(nowMs / 1000 - Number(time)) <= MAX_SIGNATURE_AGE)) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    fromBase64(secret.replace(/^whsec_/, '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const signed = new TextEncoder().encode(`${id}.${time}.${body}`);
  for (const entry of signatures.split(' ')) {
    const [version, signature] = entry.split(',');
    if (version !== 'v1' || !signature) continue;
    try {
      if (await crypto.subtle.verify('HMAC', key, fromBase64(signature), signed)) return true;
    } catch {
      // Bozuk imza, sıradakine bakılır.
    }
  }
  return false;
}

// --- Resend ---

const RESEND = 'https://api.resend.com/emails/receiving';
const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const MAX_TEXT = 400_000;
/** Ekstre olabilecek dosyalar. Logo ve imza resimleri taşınmaz. */
const READABLE = /\.(pdf|csv|txt|xlsx?|html?)$/i;

export function resendProvider(apiKey: string, request: typeof fetch = fetch): Provider {
  const get = async (path: string) => {
    const response = await request(`${RESEND}/${path}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Resend ${response.status}`);
    return response.json();
  };

  return {
    async read(providerId) {
      const id = encodeURIComponent(providerId);
      const mail = await get(`${id}?html_format=cid`);
      if (!mail) return null;
      const files: { filename?: string; size?: number; download_url?: string }[] =
        (mail.attachments ?? []).length > 0 ? ((await get(`${id}/attachments`))?.data ?? []) : [];
      const readable = files.filter(({ filename }) => READABLE.test(filename ?? '')).slice(0, MAX_ATTACHMENTS);

      const attachments = await Promise.all(
        readable.map(async ({ filename, size = 0, download_url }): Promise<Attachment> => {
          const name = filename ?? '';
          if (size > MAX_ATTACHMENT_BYTES || !download_url) return { name, problem: 'too-large' };
          const file = await request(download_url);
          if (!file.ok) throw new Error(`Ek ${file.status}`);
          const bytes = new Uint8Array(await file.arrayBuffer());
          return bytes.length > MAX_ATTACHMENT_BYTES ? { name, problem: 'too-large' } : { name, base64: toBase64(bytes) };
        })
      );
      return {
        // Gönderenin görünen adı yalnızca başlıkta bulunur.
        from: String(mail.headers?.from ?? mail.from ?? '').slice(0, 300),
        subject: String(mail.subject ?? '').slice(0, 300),
        text: String(mail.text ?? '').slice(0, MAX_TEXT),
        html: String(mail.html ?? '').slice(0, MAX_TEXT),
        attachments,
      };
    },
  };
}

// --- Yardımcılar ---

/** 100 bitlik rastgele ad: adres tahmin edilemez. */
function randomKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(KEY_LENGTH)), (byte) => KEY_LETTERS[byte % 32]).join('');
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function sha256(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  // Tek seferde verilirse büyük dosyada yığın taşar.
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
