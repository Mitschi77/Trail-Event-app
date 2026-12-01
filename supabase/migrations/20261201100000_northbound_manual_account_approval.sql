-- NORTHBOUND manual account approval gate.
-- New Auth users are pending by default. Existing operator remains approved.
-- All authenticated access to user/app data requires a server-maintained app_metadata flag.
-- The owner check is immutable and is never sourced from user-editable metadata.

create or replace function public.northbound_is_approved()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select
    auth.uid() = 'a5d10e85-e559-4d44-9ee0-d8b8de08262f'::uuid
    or exists (
      select 1
      from auth.users u
      where u.id = auth.uid()
        and u.raw_app_meta_data ->> 'northbound_access' = 'approved'
    );
$$;

revoke all on function public.northbound_is_approved() from public;
grant execute on function public.northbound_is_approved() to authenticated;

create or replace function public.northbound_mark_new_user_pending()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  new.raw_app_meta_data :=
    coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('northbound_access', 'pending');
  return new;
end;
$$;

drop trigger if exists northbound_new_user_pending on auth.users;
create trigger northbound_new_user_pending
before insert on auth.users
for each row execute function public.northbound_mark_new_user_pending();

-- Backfill the existing operator only; do not approve any other existing account.
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('northbound_access', 'approved')
where id = 'a5d10e85-e559-4d44-9ee0-d8b8de08262f'::uuid;

-- Restrictive policies are ANDed with the existing ownership/publication policies.
-- Thus they do not replace or broaden existing row-level access rules.
do $$
declare
  t text;
begin
  foreach t in array array[
    'community_profiles',
    'community_reports',
    'community_trail_assets',
    'community_trail_comments',
    'community_trail_favorites',
    'community_trail_reviews',
    'community_trails',
    'event_change_proposals',
    'event_push_subscriptions',
    'event_push_rate_limits',
    'planner_data',
    'strava_connections',
    'strava_oauth_states',
    'strava_activities',
    'strava_race_activity_links'
  ]
  loop
    execute format('drop policy if exists northbound_approved_access_required on public.%I', t);
    execute format(
      'create policy northbound_approved_access_required on public.%I as restrictive for all to authenticated using (public.northbound_is_approved()) with check (public.northbound_is_approved())',
      t
    );
  end loop;
end;
$$;

-- Private user documents and community assets are also inaccessible to pending accounts.
drop policy if exists northbound_approved_storage_access_required on storage.objects;
create policy northbound_approved_storage_access_required
on storage.objects as restrictive
for all to authenticated
using (public.northbound_is_approved())
with check (public.northbound_is_approved());
