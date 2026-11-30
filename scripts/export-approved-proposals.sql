-- Read-only export for scripts/proposal_publication_dry_run.py.
-- Run in Supabase SQL editor; save the single JSON result as approved-proposals.json.
-- No proposal or catalog rows are modified.
select coalesce(
  jsonb_agg(
    jsonb_build_object(
      'id', id,
      'proposal_type', proposal_type,
      'payload', payload
    ) order by created_at, id
  ),
  '[]'::jsonb
) as proposals
from public.event_change_proposals
where status = 'approved'
  and published_at is null;
