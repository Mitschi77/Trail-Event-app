-- Add the category field already consumed by the Strava activity UI.
-- Existing imported activities remain intact and default to training.
alter table public.strava_activities
  add column if not exists activity_category text not null default 'training';

update public.strava_activities
   set activity_category = 'training'
 where activity_category is null;

alter table public.strava_activities
  alter column activity_category set default 'training',
  alter column activity_category set not null;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conrelid = 'public.strava_activities'::regclass
       and conname = 'strava_activities_activity_category_check'
  ) then
    alter table public.strava_activities
      add constraint strava_activities_activity_category_check
      check (activity_category in ('training', 'race'));
  end if;
end
$$;

-- Users may change only this classification field, never imported activity facts.
grant update (activity_category) on table public.strava_activities to authenticated;

drop policy if exists "Users can classify their own Strava activities"
  on public.strava_activities;

create policy "Users can classify their own Strava activities"
  on public.strava_activities
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
