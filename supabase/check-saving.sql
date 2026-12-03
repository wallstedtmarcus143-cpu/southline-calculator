-- Southline: check what is saved. Read-only: this changes nothing.
-- Paste into Supabase > SQL Editor > New query, then press Run.
-- One row per kind of data: how many are saved, and when the newest save happened (Spanish time).
select collection                                                     as what,
       count(*)                                                       as saved,
       count(*) filter (where (data->>'deleted')::boolean is true)    as marked_deleted,
       to_char(max(updated_at) at time zone 'Europe/Madrid', 'DD Mon HH24:MI') as last_saved
from public.docs
group by collection
union all
select 'history (older versions kept)', count(*), 0,
       to_char(max(changed_at) at time zone 'Europe/Madrid', 'DD Mon HH24:MI')
from public.docs_history
order by what;
