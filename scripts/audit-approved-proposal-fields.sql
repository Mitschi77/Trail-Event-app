-- Read-only deeper validation summary for approved proposals.
-- "minimum_field_candidate" is only a structural screen, never a publication approval.
with a as (
 select proposal_type,payload,
 case when proposal_type='new_event' and jsonb_typeof(payload->'event')='object' then payload->'event'
      when proposal_type='new_event' and jsonb_typeof(payload->'proposedValue')='object' then payload->'proposedValue'
      when proposal_type='new_route' and jsonb_typeof(payload->'proposedValue')='object' then payload->'proposedValue'
      when proposal_type='new_route' and jsonb_typeof(payload->'route')='object' then payload->'route'
      else null end as body
 from public.event_change_proposals where status='approved'
)
select proposal_type,
 count(*) as approved_total,
 count(*) filter(where body is not null) as object_body_count,
 count(*) filter(where proposal_type='new_event' and body is not null
   and nullif(body->>'id','') is not null and nullif(body->>'name','') is not null
   and nullif(body->>'country','') is not null and nullif(body->>'date','') is not null
   and jsonb_typeof(body->'routes')='array' and jsonb_array_length(body->'routes')>0) as new_event_minimum_field_candidates,
 count(*) filter(where proposal_type='new_route' and body is not null
   and nullif(body->>'eventId','') is not null and nullif(body->>'id','') is not null
   and nullif(body->>'name','') is not null and nullif(body->>'km','') is not null
   and nullif(body->>'hm','') is not null and nullif(body->>'date','') is not null) as new_route_minimum_field_candidates,
 count(*) filter(where proposal_type='new_route' and body is not null and jsonb_typeof(body->'km')='number') as km_json_number,
 count(*) filter(where proposal_type='new_route' and body is not null and jsonb_typeof(body->'km')='string') as km_json_string,
 count(*) filter(where proposal_type='new_route' and body is not null and jsonb_typeof(body->'hm')='number') as hm_json_number,
 count(*) filter(where proposal_type='new_route' and body is not null and jsonb_typeof(body->'hm')='string') as hm_json_string,
 count(*) filter(where proposal_type='new_route' and body is not null and jsonb_typeof(body->'date')='string') as date_json_string
from a group by proposal_type order by proposal_type;

-- Field patch inventory: field/newValue presence and target references.
select proposal_type, coalesce(payload->>'field','(no field)') as field_name,
 count(*) as count,
 count(*) filter(where nullif(payload->>'eventId','') is not null) as with_event_id,
 count(*) filter(where nullif(payload->>'routeId','') is not null) as with_route_id,
 count(*) filter(where payload ? 'newValue') as with_new_value
from public.event_change_proposals
where status='approved' and proposal_type in ('event_change','route_change','data_correction')
group by proposal_type, coalesce(payload->>'field','(no field)')
order by proposal_type, count desc, field_name;
