-- Run this in the Supabase SQL editor. It is safe to run more than once.

create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  name text not null,
  quantity int not null default 1,
  is_checked boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists list_items_list_id_idx on public.list_items (list_id);

-- Push notifications -----------------------------------------------------------

-- The device that added the item, so it is not notified about it.
alter table public.list_items add column if not exists sender_endpoint text;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- What changed, written only by the triggers below. A Database Webhook on this
-- table's inserts calls notify-new-item, which can therefore trust what it reads.
create table if not exists public.changes (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  list_id uuid not null,
  list jsonb not null,
  item jsonb,
  previous_name text,
  sender_endpoint text,
  created_at timestamptz not null default now()
);
alter table public.changes add column if not exists actor_name text;
alter table public.list_items add column if not exists added_by text;
alter table public.changes enable row level security;
revoke all on public.changes from anon, authenticated;
grant select on public.changes to service_role;

-- The name the app sends (base64, as headers cannot carry Arabic). A bad value
-- is ignored rather than blocking the change.
create or replace function public.request_actor() returns text
language plpgsql stable set search_path = '' as $$
begin
  return nullif(left(convert_from(decode(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-actor', 'base64'), 'UTF8'), 30), '');
exception when others then
  return null;
end $$;

create or replace function public.set_added_by() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.added_by := left(coalesce(public.request_actor(), new.added_by), 30);
  return new;
end $$;
drop trigger if exists set_added_by on public.list_items;
create trigger set_added_by before insert on public.list_items
  for each row execute function public.set_added_by();

create or replace function public.record_item_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  changed public.list_items;
  parent public.lists;
  what text;
  old_name text;
  sender text := nullif(current_setting('request.headers', true), '')::json ->> 'x-push-endpoint';
begin
  if tg_op = 'DELETE' then
    changed := old;
    what := 'deleted';
  elsif tg_op = 'INSERT' then
    changed := new;
    what := 'added';
    sender := coalesce(sender, new.sender_endpoint);
  else
    changed := new;
    if old.is_checked and not new.is_checked then
      what := 'unchecked'; -- back on the list
    elsif new.name <> old.name or new.quantity <> old.quantity then
      what := 'updated';
      old_name := old.name;
    elsif new.is_checked <> old.is_checked then
      what := 'checked';
    else
      return null; -- nothing anyone can see, such as a retried save
    end if;
  end if;

  select * into parent from public.lists where id = changed.list_id;
  -- Deleting a list removes its items too; the list's own change covers that.
  if not found then
    return null;
  end if;

  delete from public.changes where created_at < now() - interval '30 days';
  insert into public.changes (action, list_id, list, item, previous_name, sender_endpoint, actor_name)
  values (what, parent.id, to_jsonb(parent), to_jsonb(changed) - 'sender_endpoint', old_name, sender,
    public.request_actor());
  return null;
end $$;

create or replace function public.record_list_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sender text := nullif(current_setting('request.headers', true), '')::json ->> 'x-push-endpoint';
begin
  if tg_op = 'DELETE' then
    insert into public.changes (action, list_id, list, sender_endpoint, actor_name)
    values ('list_deleted', old.id, to_jsonb(old), sender, public.request_actor());
  elsif new.name <> old.name then
    insert into public.changes (action, list_id, list, previous_name, sender_endpoint, actor_name)
    values ('list_renamed', new.id, to_jsonb(new), old.name, sender, public.request_actor());
  end if;
  return null;
end $$;

drop trigger if exists record_change on public.list_items;
create trigger record_change after insert or update or delete on public.list_items
  for each row execute function public.record_item_change();
drop trigger if exists record_change on public.lists;
create trigger record_change after update or delete on public.lists
  for each row execute function public.record_list_change();

-- Limits. Anyone with the public key can write without going through the app, so
-- the database has to stop entries that would swamp the devices downloading them.
alter table public.lists drop constraint if exists lists_name_length;
alter table public.lists add constraint lists_name_length
  check (char_length(name) between 1 and 80);
alter table public.list_items drop constraint if exists list_items_name_length;
alter table public.list_items add constraint list_items_name_length
  check (char_length(name) between 1 and 200);
alter table public.list_items drop constraint if exists list_items_quantity_range;
alter table public.list_items add constraint list_items_quantity_range
  check (quantity between 1 and 9999);

create or replace function public.enforce_row_limit() returns trigger
language plpgsql set search_path = '' as $$
declare
  full_up boolean;
begin
  -- A retried insert of an existing row adds nothing, so always let it through.
  execute format(
    'select not exists (select 1 from public.%1$I where id = $1)
        and (select count(*) from public.%1$I) >= $2', tg_table_name)
    into full_up using new.id, tg_argv[0]::int;
  if full_up then
    -- check_violation: the app discards the change instead of retrying forever.
    raise exception 'Row limit reached for %', tg_table_name using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists row_limit on public.lists;
create trigger row_limit before insert on public.lists
  for each row execute function public.enforce_row_limit('100');
drop trigger if exists row_limit on public.list_items;
create trigger row_limit before insert on public.list_items
  for each row execute function public.enforce_row_limit('2000');

-- Seed the default list. The fixed id matches DEFAULT_LIST_ID in the app.
insert into public.lists (id, name)
select '00000000-0000-4000-8000-000000000001', 'Grocery List'
where not exists (select 1 from public.lists);

-- Access: only the shared household account (the app's password screen) gets in.
-- The address matches HOUSEHOLD_EMAIL in src/lib/auth.ts.
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

revoke all on public.lists, public.list_items from anon;
grant select, insert, update, delete on public.lists, public.list_items to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['lists', 'list_items'] loop
    execute format('drop policy if exists "Open access" on public.%I', t);
    execute format('drop policy if exists "Household only" on public.%I', t);
    execute format(
      'create policy "Household only" on public.%I for all to authenticated
         using ((select auth.jwt() ->> ''email'') = ''household@lists.local'')
         with check ((select auth.jwt() ->> ''email'') = ''household@lists.local'')', t);

    -- Realtime
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Household only, like the lists: whoever can add a subscription receives item names.
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "Household only" on public.push_subscriptions;
create policy "Household only" on public.push_subscriptions for all to authenticated
  using ((select auth.jwt() ->> 'email') = 'household@lists.local')
  with check ((select auth.jwt() ->> 'email') = 'household@lists.local');

-- What the notify-new-item Edge Function needs.
grant select, delete on public.push_subscriptions to service_role;
