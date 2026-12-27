// Deno'da çalışır. Mantık `_shared/mailbox.ts` içindedir, burası veritabanını ve gizli anahtarları bağlar.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { createHandler, resendProvider, type Store } from '../_shared/mailbox.ts';

function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} tanımlı değil`);
  return value;
}

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const db = createClient(
  secret('SUPABASE_URL'),
  secretKeys ? JSON.parse(secretKeys).default : secret('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } }
);

/** Veritabanı hatası kaybolmasın: yazılamayan maili Resend yeniden dener. */
async function run<T>(query: PromiseLike<{ data: T; error: { message: string } | null; count?: number | null }>) {
  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return { data, count: count ?? 0 };
}

const store: Store = {
  createdSince: async (iso) =>
    (await run(db.from('mailboxes').select('id', { count: 'exact', head: true }).gte('created_at', iso))).count,
  create: async (address_key, token_hash) => {
    await run(db.from('mailboxes').insert({ address_key, token_hash }));
  },
  open: async (token_hash) => {
    const { data } = await run(
      db
        .from('mailboxes')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('token_hash', token_hash)
        .select('id')
        .maybeSingle()
    );
    return data?.id ?? null;
  },
  close: async (id) => {
    await run(db.from('mailboxes').delete().eq('id', id));
  },
  findByAddress: async (address_key) =>
    (await run(db.from('mailboxes').select('id').eq('address_key', address_key).maybeSingle())).data?.id ?? null,
  waiting: async (mailbox_id) =>
    (await run(db.from('mails').select('id', { count: 'exact', head: true }).eq('mailbox_id', mailbox_id))).count,
  add: async (mailbox_id, provider_id) => {
    await run(
      db
        .from('mails')
        .upsert({ mailbox_id, provider_id }, { onConflict: 'mailbox_id,provider_id', ignoreDuplicates: true })
    );
  },
  list: async (mailbox_id, limit) => {
    const { data } = await run(
      db.from('mails').select('id, received_at').eq('mailbox_id', mailbox_id).order('received_at').limit(limit)
    );
    return (data ?? []).map(({ id, received_at }) => ({ id, receivedAt: received_at }));
  },
  providerId: async (mailbox_id, id) =>
    (await run(db.from('mails').select('provider_id').eq('mailbox_id', mailbox_id).eq('id', id).maybeSingle())).data
      ?.provider_id ?? null,
  remove: async (mailbox_id, id) => {
    await run(db.from('mails').delete().eq('mailbox_id', mailbox_id).eq('id', id));
  },
};

Deno.serve(
  createHandler({
    store,
    provider: resendProvider(secret('RESEND_API_KEY')),
    webhookSecret: secret('RESEND_WEBHOOK_SECRET'),
    domain: secret('MAIL_DOMAIN'),
  })
);
