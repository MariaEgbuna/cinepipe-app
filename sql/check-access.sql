-- Read-only checks to run in Supabase after app-login.sql

-- 1. Every view in app. Expect anon_can_read true on the three guest_ views
--    only, has_owner_check true on all the others, and anon_can_change false
--    on every row.
SELECT
    c.relname AS view_name,
    c.relkind AS kind,  -- v means view
    has_table_privilege('anon', c.oid, 'SELECT') AS anon_can_read,
    has_table_privilege('anon', c.oid, 'INSERT, UPDATE, DELETE') AS anon_can_change,
    position('app_private.is_owner' IN pg_get_viewdef(c.oid)) > 0 AS has_owner_check
FROM pg_class AS c
INNER JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'app' AND c.relkind IN ('v', 'm', 'r')
ORDER BY c.relname;

-- 2. Anything listed here, outside the app schema, that anon or a
--    signed-in user has rights on AND that has row security off.
--    Exposed schemas (such as public) can be reached with your public key.
SELECT
    n.nspname AS schema_name,
    c.relname AS name,
    r.role_name,
    concat_ws(', ',
        CASE WHEN has_table_privilege(r.role_name, c.oid, 'SELECT') THEN 'read' END,
        CASE WHEN has_table_privilege(r.role_name, c.oid, 'INSERT') THEN 'add' END,
        CASE WHEN has_table_privilege(r.role_name, c.oid, 'UPDATE') THEN 'change' END,
        CASE WHEN has_table_privilege(r.role_name, c.oid, 'DELETE') THEN 'delete' END
    ) AS can
FROM pg_class AS c
INNER JOIN pg_namespace AS n ON n.oid = c.relnamespace
CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role_name)
WHERE n.nspname IN ('public', 'registry', 'watchlogs', 'archive')
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND NOT c.relrowsecurity
  AND has_schema_privilege(r.role_name, n.oid, 'USAGE')
  AND has_table_privilege(r.role_name, c.oid, 'SELECT, INSERT, UPDATE, DELETE')
ORDER BY 1, 2, 3;

-- 3. The functions. Twenty-eight rows once app-logging.sql, app-library.sql,
--    app-daily-pick.sql, app-skip-pick.sql, app-lists.sql and app-goals.sql
--    have been run. Expect anon_can_run false
--    and signed_in_can_run true on every row, and has_owner_check true except
--    on recent_daily_picks, which only reads.
SELECT
    p.proname AS function_name,
    has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_run,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') AS signed_in_can_run,
    position('app_private.require_owner' IN p.prosrc) > 0 AS has_owner_check
FROM pg_proc AS p
INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'app' AND p.proname <> 'am_i_owner'
ORDER BY p.proname;

-- 4. The triggers the logging functions rely on. Expect four rows.
SELECT tgname AS trigger_name
FROM pg_trigger
WHERE (tgrelid = 'watchlogs.movie_log'::regclass
       AND tgname IN ('trg_process_movie_log', 'trg_audit_movie_log'))
   OR (tgrelid = 'watchlogs.series_log'::regclass
       AND tgname IN ('trg_process_series_log', 'trg_audit_series_log'))
ORDER BY tgname;