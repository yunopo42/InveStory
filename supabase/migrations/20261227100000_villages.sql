-- Hesapların köyleri: her kullanıcının bütün kayıtları tek satırda durur.

create table public.villages (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Her yazmada artar. İki cihaz aynı anda yazarsa ikincisi eski sürümle geldiği için reddedilir.
  revision integer not null default 1 check (revision > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 5000000),
  updated_at timestamptz not null default now()
);

-- Kullanıcı yalnızca kendi satırını okur. Yazma yalnızca aşağıdaki fonksiyonla yapılır.
alter table public.villages enable row level security;
revoke all on public.villages from anon, authenticated;
grant select on public.villages to authenticated;
create policy "Kendi köyünü okur" on public.villages
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Yeni sürümü döner. Hesaptaki köy `known_revision` sürümünde değilse yazmaz, null döner. İlk yazmada 0 verilir.
create function public.save_village(village jsonb, known_revision integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := (select auth.uid());
  saved integer;
begin
  if owner is null then
    raise exception 'Giriş yapılmamış' using errcode = '42501';
  end if;
  if known_revision = 0 then
    insert into public.villages (user_id, data)
    values (owner, village)
    on conflict (user_id) do nothing
    returning revision into saved;
  else
    update public.villages
    set data = village, revision = revision + 1, updated_at = now()
    where user_id = owner and revision = known_revision
    returning revision into saved;
  end if;
  return saved;
end;
$$;

-- Hesabı ve köyünü siler. Köy, hesaba bağlı olduğu için onunla birlikte gider.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Giriş yapılmamış' using errcode = '42501';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke execute on function public.save_village(jsonb, integer), public.delete_account() from public, anon;
grant execute on function public.save_village(jsonb, integer), public.delete_account() to authenticated;
