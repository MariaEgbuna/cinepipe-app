-- The yearly goal: how many movies and seasons I want to watch for the first
-- time. Only the two targets are stored; the app counts progress itself.
-- Run on Supabase, after app-logging.sql (it uses require_owner) and
-- app-login.sql. It sets its own permissions. Safe to run again.

BEGIN;

-- One row per year. A year with no row keeps the targets of the year before.
-- It lives in the private schema, so the website cannot touch it directly.
CREATE TABLE IF NOT EXISTS app_private.goal (
    goal_year SMALLINT PRIMARY KEY CHECK (goal_year >= 2027),
    movies    SMALLINT NOT NULL CHECK (movies BETWEEN 1 AND 999),
    seasons   SMALLINT NOT NULL CHECK (seasons BETWEEN 1 AND 999)
);
ALTER TABLE app_private.goal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.goal FROM PUBLIC, anon, authenticated;

-- The first year's targets. Running this again does not undo your changes.
INSERT INTO app_private.goal (goal_year, movies, seasons)
VALUES (2027, 120, 75)
ON CONFLICT (goal_year) DO NOTHING;

-- What the app reads. Only you see any rows.
CREATE OR REPLACE VIEW app.goals AS
SELECT g.goal_year, g.movies, g.seasons
FROM app_private.goal AS g
WHERE (SELECT app_private.is_owner());

COMMENT ON VIEW app.goals IS 'My yearly targets';

-- Saves the two targets for a year
CREATE OR REPLACE FUNCTION app.set_goal(p_year INTEGER, p_movies INTEGER, p_seasons INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    IF p_movies IS NULL OR p_seasons IS NULL
       OR p_movies NOT BETWEEN 1 AND 999 OR p_seasons NOT BETWEEN 1 AND 999 THEN
        RAISE EXCEPTION 'Each target must be from 1 to 999.';
    END IF;

    INSERT INTO app_private.goal (goal_year, movies, seasons)
    VALUES (p_year, p_movies, p_seasons)
    ON CONFLICT (goal_year) DO UPDATE
       SET movies = EXCLUDED.movies,
           seasons = EXCLUDED.seasons;
END;
$$;

REVOKE ALL ON app.goals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON app.goals TO authenticated;
REVOKE ALL ON FUNCTION app.set_goal(INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.set_goal(INTEGER, INTEGER, INTEGER) TO authenticated;

COMMIT;

-- Tell the Supabase API about the new view and function
NOTIFY pgrst, 'reload schema';
