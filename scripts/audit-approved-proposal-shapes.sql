-- Read-only inventory of approved proposal payload shapes.
-- This query does not change proposal rows or public event data.
with approved as (
  select
    proposal_type,
    payload,
    case
      when proposal_type = 'new_event'
        and jsonb_typeof(payload->'event') = 'object'
        then 'event_object_candidate'
      when proposal_type = 'new_event'
        and jsonb_typeof(payload->'proposedValue') = 'object'
        then 'proposed_value_candidate'
      when proposal_type = 'new_route'
        and jsonb_typeof(payload->'proposedValue') = 'object'
        then 'proposed_value_candidate'
      when proposal_type = 'new_route'
        and jsonb_typeof(payload->'route') = 'object'
        then 'route_object_candidate'
      when proposal_type in ('event_change', 'route_change', 'data_correction')
        and jsonb_typeof(payload->'proposedValue') = 'object'
        then 'proposed_value_candidate'
      when proposal_type in ('event_change', 'route_change', 'data_correction')
        and nullif(payload->>'field', '') is not null
        and payload ? 'newValue'
        then 'field_patch_candidate'
      else 'unsupported_shape'
    end as shape_class
  from public.event_change_proposals
  where status = 'approved'
)
select proposal_type, shape_class, count(*) as proposal_count
from approved
group by proposal_type, shape_class
order by proposal_type, shape_class;
