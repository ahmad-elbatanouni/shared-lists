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

-- Seed the default list. The fixed id matches DEFAULT_LIST_ID in the app.
insert into public.lists (id, name)
select '00000000-0000-4000-8000-000000000001', 'Grocery List'
where not exists (select 1 from public.lists);

-- Open access: anyone holding the anon key can read and change everything.
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

grant select, insert, update, delete on public.lists, public.list_items to anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['lists', 'list_items'] loop
    execute format('drop policy if exists "Open access" on public.%I', t);
    execute format(
      'create policy "Open access" on public.%I for all to anon, authenticated using (true) with check (true)', t);

    -- Realtime
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
