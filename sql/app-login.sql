-- Owner-only access for the CinePipe app (replaces Stage 1 access).
-- Run on Supabase only, after 6, 7, app-reviews.sql and app-stats.sql.
-- Safe to run again. It does not change your tables or watch logs.
--
-- RUN THIS AGAIN after re-running any file that creates or grants the
-- app views (6, 7, app-reviews.sql, app-stats.sql). Those files can
-- remove the owner check from a view or give anon access back.
--
-- Until you name the owner (see the README), nobody can read any data.

BEGIN;

-- A private schema. Do NOT add it to the exposed schemas.
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;

-- Holds one row: your account
CREATE TABLE IF NOT EXISTS app_private.owner (
    only_one BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (only_one),
    user_id  UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE
);
ALTER TABLE app_private.owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.owner FROM PUBLIC, anon, authenticated;

-- Is the signed-in person the owner?
CREATE OR REPLACE FUNCTION app_private.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM app_private.owner AS o WHERE o.user_id = auth.uid()
    )
$$;
REVOKE ALL ON FUNCTION app_private.is_owner() FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_owner() TO authenticated;

-- Add the owner check to EVERY view in the app schema.
-- Views skip the tables' row rules, so the check has to be in the view.
DO $$
DECLARE
    v RECORD;
    definition TEXT;
BEGIN
    FOR v IN
        SELECT c.oid, c.relname
        FROM pg_catalog.pg_class AS c
        INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
        WHERE n.nspname = 'app' AND c.relkind = 'v'
    LOOP
        definition := rtrim(pg_catalog.pg_get_viewdef(v.oid), E'; \n');
        -- Skip views that already have the check
        CONTINUE WHEN position('app_private.is_owner' IN definition) > 0;
        EXECUTE format(
            'CREATE OR REPLACE VIEW app.%I AS SELECT * FROM (%s) AS guarded '
            'WHERE (SELECT app_private.is_owner())',
            v.relname, definition
        );
    END LOOP;
END
$$;

-- Lets the app tell you if you signed in with the wrong account
CREATE OR REPLACE FUNCTION app.am_i_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$ SELECT app_private.is_owner() $$;

-- Remove public access, then allow signed-in reading only
REVOKE ALL ON ALL TABLES IN SCHEMA app FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC, anon;
REVOKE ALL ON SCHEMA app FROM PUBLIC, anon;

GRANT USAGE ON SCHEMA app TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA app TO authenticated;
GRANT EXECUTE ON FUNCTION app.am_i_owner() TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
