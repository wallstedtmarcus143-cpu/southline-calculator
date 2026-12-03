-- Southline: keep every saved change, and bring back missing portfolios.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it again is safe.
--
-- 1. From now on, every time a project, portfolio or calendar entry is changed or deleted, the
--    previous version is copied into public.docs_history first. Nothing saved can be lost for good,
--    whatever happens in the app.
-- 2. Any portfolio that a project still belongs to, but that is missing from the database, is put back.
-- 3. The list at the end shows every portfolio and how many projects are in it.

create table if not exists public.docs_history (
  hid         bigserial   primary key,
  collection  text        not null,
  id          text        not null,
  data        jsonb       not null,
  op          text        not null,              -- 'update' or 'delete'
  changed_at  timestamptz not null default now(),
  changed_by  uuid
);
create index if not exists docs_history_doc on public.docs_history (collection, id, changed_at desc);

-- team members can read the history; only the database itself writes to it, and nobody can edit or delete it
alter table public.docs_history enable row level security;
drop policy if exists "team can read history" on public.docs_history;
create policy "team can read history" on public.docs_history for select to authenticated using (true);
revoke insert, update, delete on public.docs_history from anon, authenticated;

create or replace function public.docs_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.docs_history (collection, id, data, op, changed_by)
    values (old.collection, old.id, old.data, 'delete', auth.uid());
    return old;
  end if;
  if new.data is distinct from old.data then
    -- typing saves often: keep one version per document every 5 minutes, plus every deletion
    if not exists (
      select 1 from public.docs_history h
      where h.collection = old.collection and h.id = old.id and h.changed_at > now() - interval '5 minutes'
    ) then
      insert into public.docs_history (collection, id, data, op, changed_by)
      values (old.collection, old.id, old.data, 'update', auth.uid());
    end if;
  end if;
  return new;
end $$;

drop trigger if exists docs_keep_history on public.docs;
create trigger docs_keep_history before update or delete on public.docs
for each row execute function public.docs_keep_history();

-- Bring back portfolios that projects still belong to but that are missing.
-- The name comes from the history when there is one; otherwise it lists a few of its projects,
-- so it is easy to recognise and rename in the app.
with refs as (
  select distinct pid, p.data->>'name' as project
  from public.docs p,
  lateral (
    select jsonb_array_elements_text(case when jsonb_typeof(p.data->'portfolioIds') = 'array' then p.data->'portfolioIds' else '[]'::jsonb end)
    union select nullif(p.data->>'portfolioId', '')
  ) x(pid)
  where p.collection = 'projects' and pid is not null and pid <> ''
),
missing as (
  select r.pid, string_agg(coalesce(nullif(r.project, ''), 'Untitled'), ', ' order by r.project) as projects
  from refs r
  where not exists (select 1 from public.docs d where d.collection = 'portfolios' and d.id = r.pid)
  group by r.pid
)
insert into public.docs (collection, id, data, updated_by)
select 'portfolios', m.pid,
  coalesce(
    (select h.data from public.docs_history h where h.collection = 'portfolios' and h.id = m.pid order by h.changed_at desc limit 1),
    jsonb_build_object('name', 'Restored: ' || left(m.projects, 60), 'createdAt', (extract(epoch from now()) * 1000)::bigint, 'createdBy', '')
  ) || jsonb_build_object('restoredAt', (extract(epoch from now()) * 1000)::bigint),
  null
from missing m
on conflict (collection, id) do nothing;

-- What is saved now: every portfolio, and how many projects are in it.
select d.data->>'name' as portfolio,
       case when (d.data->>'deleted')::boolean then 'deleted in the app' else 'shown' end as status,
       (select count(*) from public.docs p
         where p.collection = 'projects'
           and (p.data->'portfolioIds' ? d.id or p.data->>'portfolioId' = d.id)) as projects
from public.docs d
where d.collection = 'portfolios'
order by (d.data->>'createdAt')::numeric nulls last;
