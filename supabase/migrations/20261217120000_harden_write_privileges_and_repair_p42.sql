/*
# Harden Table Write Privileges & Clean Stale Cross-Identity Aliases

1. Defense-in-depth privilege hardening on all 16 public-read archive tables:
   - Revokes `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER`
     grants from `PUBLIC`, `anon`, and `authenticated` (retaining read-only `SELECT`
     constrained by existing RLS policies).
   - Preserves full access for `postgres` and `service_role`.
   - Restricts `EXECUTE` on `public.safe_reconcile_personality(...)` to `service_role`.
2. Cleans residual Batch D Kakatiya Prataparudra aliases (`Rudradeva II`,
   `Prataparudra II`) accidentally left on `p42` (`Devapala` of the Pala Empire).
*/

-- ─── 1. Enforce Least-Privilege Read-Only Grants for Public Roles ─────────────
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.civilizations,
  public.collections,
  public.dynasties,
  public.dynasty_places,
  public.eras,
  public.event_dynasties,
  public.event_personalities,
  public.event_places,
  public.events,
  public.evidence_sources,
  public.personalities,
  public.personality_dynasties,
  public.personality_redirect_map,
  public.personality_relationships,
  public.places,
  public.source_catalog
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.civilizations,
  public.collections,
  public.dynasties,
  public.dynasty_places,
  public.eras,
  public.event_dynasties,
  public.event_personalities,
  public.event_places,
  public.events,
  public.evidence_sources,
  public.personalities,
  public.personality_dynasties,
  public.personality_redirect_map,
  public.personality_relationships,
  public.places,
  public.source_catalog
TO anon, authenticated;

REVOKE ALL ON FUNCTION public.safe_reconcile_personality(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.safe_reconcile_personality(text, text, text) TO service_role;

-- ─── 2. Remove Stale Kakatiya Aliases on p42 (Devapala) ───────────────────────
UPDATE personalities
SET
  alternate_names = ARRAY['Devapala Pala'],
  search_aliases = ARRAY['Devapala Pala', 'Devapala of Bengal'],
  updated_at = now()
WHERE id = 'p42'
  AND name = 'Devapala'
  AND (
    search_aliases && ARRAY['Rudradeva II', 'Prataparudra II']
    OR alternate_names && ARRAY['Rudradeva II', 'Prataparudra II']
  );
