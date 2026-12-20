-- Run in Supabase > SQL Editor (safe to re-run).
-- Returns every row of `objects` with the owner's email instead of its user_id, so a restore still
-- works if the project is recreated and the user ids change. A scheduled Action in the private
-- openbites-backup repo calls this and commits the result as one JSON file per date.
-- Only service_role may execute it: it reads every user's rows and joins auth.users, so the key
-- that calls it bypasses RLS and must never live in the public repo.
create or replace function backup_rows() returns jsonb
language sql security definer set search_path = public as $$
  -- Ordered so the committed file only changes when the data does, not on every run
  select coalesce(jsonb_agg(r order by r.kind, r.data->>'name', r.id), '[]'::jsonb)
  from (
    select o.id, u.email, o.kind, o.data, o.updated_at
    from objects o join auth.users u on u.id = o.user_id
  ) r;
$$;

revoke all on function backup_rows() from public, anon, authenticated;
grant execute on function backup_rows() to service_role;
