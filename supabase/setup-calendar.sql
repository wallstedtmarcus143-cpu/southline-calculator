-- NOTE: setup-reminders.sql now includes everything in this file plus push reminders. Run that one instead.
-- Southline team calendar: lets each person subscribe to the shared calendar in their phone's calendar app.
-- Paste into Supabase > SQL Editor > New query and press Run. Running it twice is safe.
-- (The calendar itself already works without this; this step is only for the phone calendar link.)

create table if not exists public.cal_feeds (
  token      text primary key check (token ~ '^[a-f0-9]{48}$'),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.cal_feeds enable row level security;
drop policy if exists "own calendar links" on public.cal_feeds;
create policy "own calendar links" on public.cal_feeds for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Returns the team's events only for a valid private link token.
create or replace function public.calendar_feed(p_token text)
returns table (id text, data jsonb, project_name text)
language sql stable security definer set search_path = public as $$
  select e.id, e.data, p.data->>'name'
  from public.docs e
  left join public.docs p on p.collection = 'projects' and p.id = e.data->>'projectId'
  where e.collection = 'events'
    and exists (select 1 from public.cal_feeds f where f.token = p_token)
    and coalesce(e.data->>'date', '') >= to_char(now() - interval '90 days', 'YYYY-MM-DD');
$$;
revoke all on function public.calendar_feed(text) from public;
grant execute on function public.calendar_feed(text) to anon, authenticated;
