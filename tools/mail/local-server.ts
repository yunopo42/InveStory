/**
 * Mailden almayı hesap açmadan denemek için bilgisayarda çalışan posta kutusu:
 *
 *   node tools/mail/local-server.ts
 *
 * Supabase'deki fonksiyonun aynısını çalıştırır; veritabanı yerine belleği, Resend yerine aşağıdaki sayfayı kullanır.
 * Kapatınca her şey silinir. Yalnızca deneme içindir, yayına çıkmaz.
 */
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';

import { createHandler, type MailContent, type Store } from '../../supabase/functions/_shared/mailbox.ts';

const PORT = 8787;
const DOMAIN = 'deneme.local';
const MAX_BODY = 20 * 1024 * 1024;
const secret = randomBytes(32);

const boxes = new Map<string, { key: string; hash: string }>();
const waiting: { id: string; box: string; provider: string; receivedAt: string }[] = [];
const contents = new Map<string, MailContent>();
const findBox = (match: (box: { key: string; hash: string }) => boolean) =>
  [...boxes].find(([, box]) => match(box))?.[0] ?? null;

const store: Store = {
  createdSince: async () => 0,
  create: async (key, hash) => void boxes.set(randomUUID(), { key, hash }),
  open: async (hash) => findBox((box) => box.hash === hash),
  close: async (id) => void boxes.delete(id),
  findByAddress: async (key) => findBox((box) => box.key === key),
  waiting: async (id) => waiting.filter(({ box }) => box === id).length,
  add: async (box, provider) => {
    waiting.push({ id: randomUUID(), box, provider, receivedAt: new Date().toISOString() });
  },
  list: async (id, limit) =>
    waiting.filter(({ box }) => box === id).slice(0, limit).map((mail) => ({ id: mail.id, receivedAt: mail.receivedAt })),
  providerId: async (box, id) => waiting.find((mail) => mail.box === box && mail.id === id)?.provider ?? null,
  remove: async (box, id) => {
    const at = waiting.findIndex((mail) => mail.box === box && mail.id === id);
    if (at >= 0) contents.delete(waiting.splice(at, 1)[0].provider);
  },
};
const handler = createHandler({
  store,
  provider: { read: async (id) => contents.get(id) ?? null },
  webhookSecret: `whsec_${secret.toString('base64')}`,
  domain: DOMAIN,
});

/** Maili saklar ve gerçekte Resend'in yaptığı gibi imzalı haber yollar. */
async function deliver(address: string, content: MailContent): Promise<boolean> {
  const id = randomUUID();
  contents.set(id, content);
  const body = JSON.stringify({ type: 'email.received', data: { email_id: id, received_for: [address] } });
  const time = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', secret).update(`${id}.${time}.${body}`).digest('base64');
  const before = waiting.length;
  await handler(
    new Request('http://localhost/mailbox/in', {
      method: 'POST',
      body,
      headers: { 'svix-id': id, 'svix-timestamp': time, 'svix-signature': `v1,${signature}` },
    })
  );
  return waiting.length > before;
}

const page = () => `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Deneme postası</title>
<meta name="viewport" content="width=device-width">
<style>body{font:16px system-ui;max-width:560px;margin:32px auto;padding:0 16px}label{display:block;margin:12px 0}
input,textarea,select{display:block;width:100%;box-sizing:border-box;font:inherit;padding:8px}button{font:inherit;padding:10px 20px}</style>
<h1>Deneme postası</h1><p>Buradan gönderilen mail, uygulamadaki adrese gerçek bir mail gibi düşer.</p>
<form><label>Alıcı<select name="address">${[...boxes.values()].map(({ key }) => `<option>${key}@${DOMAIN}`).reverse().join('')}</select></label>
<label>Gönderen<input name="from" value="Deneme Bankası &lt;bilgi@banka.example&gt;"></label>
<label>Konu<input name="subject" value="Kredi kartı ekstreniz"></label>
<label>Yazı<textarea name="text" rows="6"></textarea></label>
<label>Ek<input type="file" name="file"></label><button>Gönder</button> <output></output></form>
<script>document.forms[0].onsubmit=async(event)=>{event.preventDefault();const form=event.target,file=form.file.files[0];
const base64=file&&await new Promise(done=>{const reader=new FileReader();reader.onload=()=>done(reader.result.split(',')[1]);reader.readAsDataURL(file)});
const answer=await fetch('/send',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({address:form.address.value,
from:form.from.value,subject:form.subject.value,text:form.text.value,html:'',attachments:file?[{name:file.name,base64}]:[]})});
form.querySelector('output').textContent=await answer.text()}</script></html>`;

createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of incoming as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) return void outgoing.writeHead(413).end();
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  const { method = 'GET', url = '/' } = incoming;

  if (method === 'GET' && url === '/') {
    return void outgoing.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page());
  }
  // Başka bir site bu bilgisayara mail bırakamasın: JSON isteği tarayıcıda önce izin ister, izin verilmez.
  if (method === 'POST' && url === '/send' && incoming.headers['content-type'] === 'application/json') {
    const { address, ...content } = JSON.parse(body.toString()) as MailContent & { address: string };
    const sent = await deliver(address, content);
    return void outgoing
      .writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
      .end(sent ? 'Gönderildi. Uygulamada "Şimdi bak"a dokun.' : 'Bu adres yok. Uygulamada önce adresini aç, sonra sayfayı yenile.');
  }
  const answer = await handler(
    new Request(`http://localhost${url}`, {
      method,
      headers: Object.entries(incoming.headers).map(([name, value]): [string, string] => [name, String(value)]),
      ...(method === 'POST' && { body: new Uint8Array(body) }),
    })
  );
  outgoing.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
}).listen(PORT, () => {
  const addresses = Object.values(networkInterfaces()).flatMap((list) => list ?? []);
  const local = addresses.find(({ family, internal }) => family === 'IPv4' && !internal)?.address ?? 'localhost';
  console.log(`Deneme postası: http://localhost:${PORT}`);
  console.log(`.env dosyasına yaz, sonra Expo'yu yeniden başlat: EXPO_PUBLIC_MAILBOX_URL=http://${local}:${PORT}/mailbox`);
});
