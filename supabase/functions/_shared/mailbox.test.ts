/** @jest-environment node */
import { createHmac } from 'crypto';

import { addressKeys, createHandler, resendProvider, sha256, type MailContent, type Store } from './mailbox';

const SECRET = `whsec_${Buffer.from('deneme-anahtari-deneme-anahtari').toString('base64')}`;
const NOW = Date.parse('2026-12-26T12:00:00Z');
const BASE = 'https://x.supabase.co/functions/v1/mailbox';

/** Bellekte duran veritabanı. */
function memoryStore() {
  const boxes = new Map<string, { key: string; hash: string }>();
  const mails: { id: string; box: string; provider: string }[] = [];
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const idOf = (match: (box: { key: string; hash: string }) => boolean) =>
    [...boxes].find(([, box]) => match(box))?.[0] ?? null;
  const store: Store = {
    createdSince: async () => boxes.size,
    create: async (key, hash) => void boxes.set(uuid(boxes.size + 1), { key, hash }),
    open: async (hash) => idOf((box) => box.hash === hash),
    close: async (id) => void boxes.delete(id),
    findByAddress: async (key) => idOf((box) => box.key === key),
    waiting: async (id) => mails.filter(({ box }) => box === id).length,
    add: async (box, provider) => {
      if (!mails.some((mail) => mail.box === box && mail.provider === provider)) {
        mails.push({ id: uuid(100 + mails.length), box, provider });
      }
    },
    list: async (id, limit) =>
      mails.filter(({ box }) => box === id).slice(0, limit).map((mail) => ({ id: mail.id, receivedAt: '2026-12-26' })),
    providerId: async (box, id) => mails.find((mail) => mail.box === box && mail.id === id)?.provider ?? null,
    remove: async (box, id) => {
      const at = mails.findIndex((mail) => mail.box === box && mail.id === id);
      if (at >= 0) mails.splice(at, 1);
    },
  };
  return { store, boxes, mails };
}

const content: MailContent = { from: 'Banka', subject: 'Ekstre', text: 'metin', html: '', attachments: [] };

function setUp() {
  const memory = memoryStore();
  const handler = createHandler({
    store: memory.store,
    provider: { read: async (id) => (id === 'kayip' ? null : content) },
    webhookSecret: SECRET,
    domain: 'abc.resend.app',
    now: () => NOW,
  });
  const call = (method: string, path = '', token?: string) =>
    handler(new Request(`${BASE}${path}`, { method, headers: token ? { 'x-mailbox-token': token } : {} }));
  const open = async () => (await (await call('POST')).json()) as { address: string; token: string };
  const deliver = (data: object, { seconds = NOW / 1000, secret = SECRET, type = 'email.received' } = {}) => {
    const body = JSON.stringify({ type, data });
    const signature = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
      .update(`m1.${seconds}.${body}`)
      .digest('base64');
    return handler(
      new Request(`${BASE}/in`, {
        method: 'POST',
        body,
        headers: { 'svix-id': 'm1', 'svix-timestamp': String(seconds), 'svix-signature': `v1,AAAA v1,${signature}` },
      })
    );
  };
  return { ...memory, call, open, deliver };
}

test('adres açılır, yönlendirilen mail sıraya girer, okunur ve silinir', async () => {
  const { call, open, deliver } = setUp();
  const { address, token } = await open();
  expect(address).toMatch(/^[a-z2-7]{20}@abc\.resend\.app$/);

  // Kural ile yönlendirilen mailin "to" alanı kullanıcının kendi adresidir.
  const mail = { email_id: 'r1', to: ['ben@gmail.com'], received_for: [address] };
  expect((await deliver(mail)).status).toBe(200);
  await deliver(mail);

  const { mails } = await (await call('GET', '', token)).json();
  expect(mails).toHaveLength(1);
  expect(await (await call('GET', `/${mails[0].id}`, token)).json()).toEqual(content);
  await call('DELETE', `/${mails[0].id}`, token);
  expect((await (await call('GET', '', token)).json()).mails).toEqual([]);
});

test('başkasının anahtarıyla mail okunamaz ve silinemez', async () => {
  const { call, open, deliver, mails } = setUp();
  const mine = await open();
  const other = await open();
  await deliver({ email_id: 'r1', to: [mine.address] });
  const [{ id }] = mails;

  expect((await (await call('GET', '', other.token)).json()).mails).toEqual([]);
  expect((await call('GET', `/${id}`, other.token)).status).toBe(404);
  await call('DELETE', `/${id}`, other.token);
  expect(mails).toHaveLength(1);
  expect((await call('GET', '')).status).toBe(401);
  expect((await call('GET', '', 'a'.repeat(64))).status).toBe(401);
  expect((await call('GET', `/${id}`)).status).toBe(401);
});

test('anahtarın kendisi saklanmaz', async () => {
  const { open, boxes } = setUp();
  const { token } = await open();
  const [box] = boxes.values();
  expect(box.hash).toBe(await sha256(token));
  expect(box.hash).not.toBe(token);
});

test('imzası yanlış ya da eski haber kabul edilmez', async () => {
  const { open, deliver, mails, call } = setUp();
  const { address } = await open();
  const mail = { email_id: 'r1', to: [address] };
  const wrong = `whsec_${Buffer.from('baska').toString('base64')}`;

  expect((await deliver(mail, { secret: wrong })).status).toBe(401);
  expect((await deliver(mail, { seconds: NOW / 1000 - 3600 })).status).toBe(401);
  expect((await call('POST', '/in')).status).toBe(401);
  expect(mails).toHaveLength(0);
});

test('tanınmayan adres ve haber sessizce geçilir', async () => {
  const { open, deliver, mails } = setUp();
  const { address } = await open();

  expect((await deliver({ email_id: 'r1', to: ['baskasi@abc.resend.app'] })).status).toBe(200);
  expect((await deliver({ email_id: 'r1', to: [address] }, { type: 'email.sent' })).status).toBe(200);
  expect(mails).toHaveLength(0);
});

test('mail serviste kalmadıysa ve adres kapandıysa haber verilir', async () => {
  const { call, open, deliver, mails } = setUp();
  const { address, token } = await open();
  await deliver({ email_id: 'kayip', to: [address] });

  expect((await call('GET', `/${mails[0].id}`, token)).status).toBe(404);
  expect((await call('DELETE', '', token)).status).toBe(200);
  expect((await call('GET', '', token)).status).toBe(401);
});

test('adres yalnızca kendi alan adımızda aranır', () => {
  const key = 'abcdefghij234567abcd';
  expect(addressKeys([`Ben <${key.toUpperCase()}@Abc.Resend.App>`, `${key}@abc.resend.app`], 'abc.resend.app')).toEqual([key]);
  expect(addressKeys([`${key}@kotu.com`, 'kisa@abc.resend.app', 'bozuk'], 'abc.resend.app')).toEqual([]);
});

test('Resend: yalnızca ekstre olabilecek ekler indirilir', async () => {
  const asked: string[] = [];
  const json = (body: unknown) => Response.json(body);
  const provider = resendProvider('anahtar', (async (url: string) => {
    asked.push(url);
    if (url.endsWith('/r1?html_format=cid')) {
      return json({ from: 'a@banka.com', headers: { from: 'Banka <a@banka.com>' }, subject: 'Ekstre', text: null, html: '<p>x</p>', attachments: [{}] });
    }
    if (url.endsWith('/r1/attachments')) {
      return json({
        data: [
          { filename: 'logo.png', size: 10, download_url: 'https://dosya/logo' },
          { filename: 'Ekstre.PDF', size: 3, download_url: 'https://dosya/pdf' },
          { filename: 'buyuk.pdf', size: 9_000_000, download_url: 'https://dosya/buyuk' },
        ],
      });
    }
    if (url === 'https://dosya/pdf') return new Response(new Uint8Array([1, 2, 255]));
    return new Response('', { status: 404 });
  }) as typeof fetch);

  expect(await provider.read('r1')).toEqual({
    from: 'Banka <a@banka.com>',
    subject: 'Ekstre',
    text: '',
    html: '<p>x</p>',
    attachments: [
      { name: 'Ekstre.PDF', base64: 'AQL/' },
      { name: 'buyuk.pdf', problem: 'too-large' },
    ],
  });
  expect(asked).not.toContain('https://dosya/logo');
  expect(await provider.read('yok')).toBeNull();
});
