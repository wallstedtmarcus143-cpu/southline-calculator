-- Southline Deal Calculator: database setup.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it twice is safe.

-- 1. One table holds projects, portfolios and settings as JSON documents.
create table if not exists public.docs (
  collection  text        not null,
  id          text        not null,
  data        jsonb       not null default '{}'::jsonb,
  updated_by  uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_at  timestamptz not null default now(),
  primary key (collection, id)
);

-- 2. Only signed-in team members can read or change anything.
--    Sign-ups stay switched off, so the only accounts are the ones you create.
alter table public.docs enable row level security;

drop policy if exists "team can read"   on public.docs;
drop policy if exists "team can add"    on public.docs;
drop policy if exists "team can edit"   on public.docs;
drop policy if exists "team can delete" on public.docs;
create policy "team can read"   on public.docs for select to authenticated using (true);
create policy "team can add"    on public.docs for insert to authenticated with check (true);
create policy "team can edit"   on public.docs for update to authenticated using (true) with check (true);
create policy "team can delete" on public.docs for delete to authenticated using (true);

-- 3. Live updates, so a change on one phone shows on the others straight away.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- 4. Private photo storage (max 15 MB per photo), visible only to signed-in members.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'])
on conflict (id) do update set public = false;

drop policy if exists "team reads photos"   on storage.objects;
drop policy if exists "team adds photos"    on storage.objects;
drop policy if exists "team removes photos" on storage.objects;
create policy "team reads photos"   on storage.objects for select to authenticated using (bucket_id = 'photos');
create policy "team adds photos"    on storage.objects for insert to authenticated with check (bucket_id = 'photos');
create policy "team removes photos" on storage.objects for delete to authenticated using (bucket_id = 'photos');

-- 5. Settings and the one project already saved in the claude.ai version.
insert into public.docs (collection, id, data, updated_by) values
  ('settings', 'assumptions', '{"corpTaxPct": 25}'::jsonb, null),
  ('projects', 'mox3nx768c1w91jje2ge', '{
    "name": "New project", "location": "Las lolas", "status": "Evaluating", "portfolioId": "",
    "mapLink": "https://maps.app.goo.gl/tNHPaGei8hZRCLfLA?g_st=ic", "geo": null,
    "createdBy": "", "updatedBy": "", "example": false,
    "purchasePrice": 1000000, "itpPct": 7, "legalFees": 1.5, "buyFees": 0,
    "renovation": 350000, "professional": 28000, "holding": 20000,
    "salePrice": 2100000, "sellPct": 5, "months": 18, "notes": "", "photos": [],
    "manual": {"buyFees": true, "legalFees": true},
    "createdAt": 1796227110458, "updatedAt": 1796229174896
  }'::jsonb, null)
on conflict (collection, id) do nothing;
