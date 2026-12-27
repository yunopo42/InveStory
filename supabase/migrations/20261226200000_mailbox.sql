-- Kişisel posta adresleri ve sırada bekleyen mailler.
-- Mailin içeriği burada durmaz, yalnızca mail servisindeki numarası tutulur.

create table public.mailboxes (
  id uuid primary key default gen_random_uuid(),
  -- Adresin @ işaretinden önceki kısmı.
  address_key text not null unique check (address_key ~ '^[a-z2-7]{20}$'),
  -- Telefondaki anahtarın SHA-256 özeti. Anahtarın kendisi saklanmaz.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index mailboxes_created_at on public.mailboxes (created_at);

create table public.mails (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null references public.mailboxes (id) on delete cascade,
  -- Mailin Resend'deki numarası.
  provider_id text not null check (length(provider_id) <= 100),
  received_at timestamptz not null default now(),
  unique (mailbox_id, provider_id)
);

create index mails_received_at on public.mails (received_at);

-- Tablolara yalnızca fonksiyon erişir. Kural yazılmadığı için uygulama anahtarıyla hiçbir satır okunamaz.
alter table public.mailboxes enable row level security;
alter table public.mails enable row level security;
revoke all on public.mailboxes, public.mails from anon, authenticated;
grant select, insert, update, delete on public.mailboxes, public.mails to service_role;

-- Alınmayan mail 14 gün, kullanılmayan adres 180 gün sonra silinir.
create extension if not exists pg_cron;
select cron.schedule(
  'mailbox-cleanup',
  '17 3 * * *',
  $$
    delete from public.mails where received_at < now() - interval '14 days';
    delete from public.mailboxes where last_seen_at < now() - interval '180 days';
  $$
);
