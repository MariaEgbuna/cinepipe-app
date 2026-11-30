-- Read-only checks to run in Supabase after app-login.sql

-- 1. Both columns should be 0
SELECT
    COUNT(*) FILTER (
        WHERE has_schema_privilege('anon', n.oid, 'USAGE')
          AND has_table_privilege('anon', c.oid, 'SELECT')
    ) AS views_anon_can_read,
    COUNT(*) FILTER (
        WHERE position('app_private.is_owner' IN pg_get_viewdef(c.oid)) = 0
    ) AS views_without_owner_check
FROM pg_class AS c
INNER JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'app' AND c.relkind IN ('v', 'm', 'r');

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
