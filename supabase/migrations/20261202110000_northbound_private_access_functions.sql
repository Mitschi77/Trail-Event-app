-- Keep SECURITY DEFINER access helpers outside the PostgREST-exposed public schema.
-- The approval predicate is callable by authenticated sessions for RLS only.
-- The Auth trigger helper is trigger-only and must not be callable through RPC.

create schema if not exists northbound_private;
revoke all on schema northbound_private from public, anon, authenticated;
grant usage on schema northbound_private to authenticated;

create or replace function northbound_private.is_approved()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select
    coalesce(auth.uid() = 'a5d10e85-e559-4d44-9ee0-d8b8de08262f'::uuid, false)
    or exists (
      select 1
      from auth.users u
      where u.id = auth.uid()
        and u.raw_app_meta_data ->> 'northbound_access' = 'approved'
    );
$$;

revoke all on function northbound_private.is_approved() from public, anon, authenticated;
grant execute on function northbound_private.is_approved() to authenticated;

create or replace function northbound_private.mark_new_user_pending()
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

revoke all on function northbound_private.mark_new_user_pending() from public, anon, authenticated;

drop trigger if exists northbound_new_user_pending on auth.users;
create trigger northbound_new_user_pending
before insert on auth.users
for each row execute function northbound_private.mark_new_user_pending();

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
      'create policy northbound_approved_access_required on public.%I as restrictive for all to authenticated using (northbound_private.is_approved()) with check (northbound_private.is_approved())',
      t
    );
  end loop;
end;
$$;

drop policy if exists northbound_approved_storage_access_required on storage.objects;
create policy northbound_approved_storage_access_required
on storage.objects as restrictive
for all to authenticated
using (northbound_private.is_approved())
with check (northbound_private.is_approved());

-- Remove the previously exposed helpers after every policy and trigger uses the private versions.
revoke all on function public.northbound_is_approved() from public, anon, authenticated;
revoke all on function public.northbound_mark_new_user_pending() from public, anon, authenticated;
drop function public.northbound_is_approved();
drop function public.northbound_mark_new_user_pending();
