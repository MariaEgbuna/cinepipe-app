-- Public reading, owner-only changes, for the CinePipe app.
-- Run on Supabase only, after app-views.sql (and the other app-*.sql files).
-- Safe to run again. It does not change your tables or watch logs.
--
-- EVERYTHING in the views of the app schema can be read by anyone,
-- including ratings, reviews, dates and devices. Do not add private data.
--
-- Upgrading from owner-only reading: run app-views.sql first. That removes
-- the old owner check from the views.
--
-- Until you name the owner (see the README), nobody can change anything.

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

-- Lets the app tell you if you signed in with the wrong account
CREATE OR REPLACE FUNCTION app.am_i_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$ SELECT app_private.is_owner() $$;

-- Start from nothing, then allow reading for everyone
REVOKE ALL ON ALL TABLES IN SCHEMA app FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC, anon;
REVOKE ALL ON SCHEMA app FROM PUBLIC, anon;

GRANT USAGE ON SCHEMA app TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA app TO anon, authenticated;
GRANT EXECUTE ON FUNCTION app.am_i_owner() TO authenticated;

-- Visitors need today's pick (the function is from app-daily-pick.sql)
DO $$
BEGIN
    IF to_regprocedure('app.recent_daily_picks()') IS NOT NULL THEN
        GRANT EXECUTE ON FUNCTION app.recent_daily_picks() TO anon, authenticated;
    END IF;
END
$$;

-- The logging functions (from app-logging.sql) and the library functions
-- (from app-library.sql) and the list functions (from app-lists.sql) can be run
-- by a signed-in user. Each one checks for the
-- owner again inside. A function that does not exist yet is skipped.
DO $$
DECLARE
    f REGPROCEDURE;
BEGIN
    FOR f IN
        SELECT p.oid::REGPROCEDURE
        FROM pg_catalog.pg_proc AS p
        INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
        WHERE n.nspname = 'app'
          AND p.proname IN (
              'start_movie_watch', 'add_movie_watch', 'finish_movie_watch',
              'drop_movie_watch', 'edit_movie_watch', 'delete_movie_watch',
              'start_series_season', 'add_series_season', 'update_series_progress',
              'hold_series_season', 'finish_series_season', 'drop_series_season',
              'edit_series_season', 'delete_series_season',
              'add_title', 'refresh_title', 'remove_title',
              'create_list', 'rename_list', 'delete_list', 'add_to_list', 'remove_from_list',
              'move_in_list'
          )
    LOOP
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
    END LOOP;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;