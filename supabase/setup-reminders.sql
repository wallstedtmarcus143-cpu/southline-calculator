-- Southline: phone calendar links + push reminders. ONE-TIME SETUP.
-- Paste everything into Supabase > SQL Editor > New query and press Run. Running it again is safe.
-- It creates: the private calendar links (cal_feeds), the phones that want reminders (push_subs),
-- and a job that checks every minute for reminders that are due and sends them to those phones.

-- ---------- 1. Phone calendar links ----------
create table if not exists public.cal_feeds (
  token      text primary key check (token ~ '^[a-f0-9]{48}$'),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.cal_feeds enable row level security;
drop policy if exists "own calendar links" on public.cal_feeds;
create policy "own calendar links" on public.cal_feeds for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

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

-- ---------- 2. Phones that get push reminders ----------
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "own phones" on public.push_subs;
create policy "own phones" on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private settings: nobody can read these from the app; only the functions below use them.
create table if not exists public.push_config (
  id            int primary key default 1 check (id = 1),
  secret        text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  origin        text,
  vapid_public  text,
  vapid_private text
);
insert into public.push_config (id) values (1) on conflict (id) do nothing;
alter table public.push_config enable row level security;

create table if not exists public.push_sent (key text primary key, at timestamptz not null default now());
alter table public.push_sent enable row level security;

-- The app tells the database where it lives, so the job knows which address to call.
create or replace function public.push_set_origin(p_origin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_origin !~ '^https://[a-z0-9.-]+$' then return; end if;
  update public.push_config set origin = p_origin where id = 1 and origin is distinct from p_origin;
end $$;
revoke all on function public.push_set_origin(text) from public;
grant execute on function public.push_set_origin(text) to authenticated;

create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select vapid_public from public.push_config where id = 1;
$$;
revoke all on function public.push_public_key() from public;
grant execute on function public.push_public_key() to anon, authenticated;

-- Used by the app's server: needs the private secret that only the database job knows.
create or replace function public.push_keys(p_secret text, p_pub text default null, p_priv text default null)
returns table (vapid_public text, vapid_private text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.push_config c where c.id = 1 and c.secret = p_secret) then return; end if;
  if p_pub is not null and p_priv is not null then
    update public.push_config c set vapid_public = p_pub, vapid_private = p_priv where c.id = 1 and c.vapid_public is null;
  end if;
  return query select c.vapid_public, c.vapid_private from public.push_config c where c.id = 1;
end $$;
revoke all on function public.push_keys(text, text, text) from public;
grant execute on function public.push_keys(text, text, text) to anon;

-- Reminders that became due in the last 15 minutes, each handed out once, with the phones to send them to.
create or replace function public.push_due(p_secret text)
returns table (endpoint text, p256dh text, auth text, title text, body text, tag text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.push_config c where c.id = 1 and c.secret = p_secret) then return; end if;
  delete from public.push_sent s where s.at < now() - interval '3 days';
  return query
  with ev as (
    select e.id, e.data,
      ((e.data->>'date') || ' ' ||
        case when coalesce(e.data->>'allDay', 'false') = 'true' or coalesce(e.data->>'start', '') !~ '^\d{2}:\d{2}$'
             then '09:00' else e.data->>'start' end)::timestamp at time zone 'Europe/Madrid' as starts,
      (e.data->>'remind')::int as rem
    from public.docs e
    where e.collection = 'events'
      and coalesce(e.data->>'remind', '') ~ '^\d+$'
      and coalesce(e.data->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$'
      and e.data->>'date' >= to_char(now() - interval '2 days', 'YYYY-MM-DD')
  ), due as (
    select ev.id, ev.data, ev.starts, ev.id || '@' || extract(epoch from ev.starts - make_interval(mins => ev.rem))::bigint as k
    from ev
    where ev.starts - make_interval(mins => ev.rem) between now() - interval '15 minutes' and now()
  ), fresh as (
    insert into public.push_sent (key) select due.k from due on conflict do nothing returning key
  )
  select s.endpoint, s.p256dh, s.auth,
    coalesce(nullif(due.data->>'title', ''), due.data->>'type', 'Reminder'),
    concat_ws(' · ',
      case when coalesce(due.data->>'allDay', 'false') = 'true' then to_char(due.starts at time zone 'Europe/Madrid', 'Dy DD Mon') || ', all day'
           else to_char(due.starts at time zone 'Europe/Madrid', 'Dy DD Mon, HH24:MI') end,
      nullif(due.data->>'location', '')),
    due.id
  from due
  join fresh on fresh.key = due.k
  join public.push_subs s on (jsonb_typeof(due.data->'who') is distinct from 'array'
                               or jsonb_array_length(due.data->'who') = 0
                               or (due.data->'who') ? s.name);
end $$;
revoke all on function public.push_due(text) from public;
grant execute on function public.push_due(text) to anon;

create or replace function public.push_drop(p_secret text, p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.push_config c where c.id = 1 and c.secret = p_secret) then
    delete from public.push_subs where endpoint = p_endpoint;
  end if;
end $$;
revoke all on function public.push_drop(text, text) from public;
grant execute on function public.push_drop(text, text) to anon;

-- ---------- 3. The job that runs every minute ----------
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
select cron.unschedule(jobid) from cron.job where jobname = 'southline-push';
select cron.schedule('southline-push', '* * * * *', $job$
  select net.http_post(
    url := c.origin || '/api/push',
    body := jsonb_build_object('secret', c.secret),
    headers := '{"Content-Type": "application/json"}'::jsonb
  ) from public.push_config c where c.id = 1 and c.origin is not null;
$job$);
