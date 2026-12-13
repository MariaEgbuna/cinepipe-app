-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.add_title                                               ║
-- ║  Adds a movie or series to the library                       ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  RUN ON        Supabase, then run app-login.sql straight     ║
-- ║                after. Safe to run again: it only replaces    ║
-- ║                the function.                                 ║
-- ║  CALLED BY     the tmdb Edge Function, as you                ║
-- ║  DOES          Saves the title, synopsis and poster with     ║
-- ║                your own procedures and triggers. Returns     ║
-- ║                added (false if you already had it), code,    ║
-- ║                title and year.                               ║
-- ║  ALL OR NOTHING  If any part fails, nothing is saved.        ║
-- ╚══════════════════════════════════════════════════════════════╝

BEGIN;

CREATE OR REPLACE FUNCTION app.add_title(
    p_type            TEXT,               -- 'Movie' or 'Series'
    p_tmdb_id         INTEGER,
    p_title           TEXT,
    p_year            INTEGER,
    p_country         TEXT,
    p_extra_info      TEXT,               -- director (movie) or platform (series)
    p_runtime         INTEGER,
    p_genres          TEXT[],
    p_status          TEXT DEFAULT NULL,  -- series only from here
    p_completed       INTEGER DEFAULT NULL,
    p_seasons         INTEGER DEFAULT NULL,
    p_episodes        INTEGER DEFAULT NULL,
    p_seasons_pre_log INTEGER DEFAULT 0,
    p_watched_pre_log BOOLEAN DEFAULT FALSE,  -- movies only
    p_synopsis        TEXT DEFAULT NULL,
    p_poster_path     TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_type       TEXT := initcap(trim(p_type));
    v_pre_log    INTEGER := COALESCE(p_seasons_pre_log, 0);
    v_code       TEXT;
    v_title      TEXT;
    v_year       INTEGER;
    v_added      BOOLEAN := FALSE;
    v_constraint TEXT;
BEGIN
    PERFORM app_private.require_owner();

    -- Check what was sent
    IF v_type IS NULL OR v_type NOT IN ('Movie', 'Series') THEN
        RAISE EXCEPTION 'Type must be Movie or Series.';
    END IF;
    IF p_tmdb_id IS NULL OR p_tmdb_id <= 0 THEN
        RAISE EXCEPTION 'A TMDB ID is needed.';
    END IF;
    IF COALESCE(trim(p_title), '') = '' THEN
        RAISE EXCEPTION 'TMDB has no name for this one, so it cannot be added.';
    END IF;
    IF p_year IS NULL THEN
        RAISE EXCEPTION 'TMDB has no release year for this one, so it cannot be added yet.';
    END IF;
    IF v_type = 'Series' AND (v_pre_log < 0 OR v_pre_log > COALESCE(p_seasons, 0)) THEN
        RAISE EXCEPTION 'Seasons watched before must be from 0 to %.', COALESCE(p_seasons, 0);
    END IF;

    -- Already in the library? Then change nothing
    IF v_type = 'Movie' THEN
        SELECT movie_code INTO v_code FROM registry.movie_metadata WHERE tmdb_id = p_tmdb_id;
    ELSE
        SELECT series_code INTO v_code FROM registry.series_metadata WHERE tmdb_id = p_tmdb_id;
    END IF;

    IF v_code IS NULL THEN
        BEGIN
            CALL registry.add_metadata(
                v_type, trim(p_title), p_year, p_country, p_extra_info, p_runtime,
                COALESCE(p_genres, '{}'), p_tmdb_id, p_status, p_completed,
                p_seasons, p_episodes,
                CASE WHEN v_type = 'Series' THEN v_pre_log ELSE 0 END,
                v_type = 'Movie' AND COALESCE(p_watched_pre_log, FALSE)
            );
        EXCEPTION WHEN unique_violation THEN
            GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
            IF v_constraint = 'movie_metadata_movie_code_key' THEN
                RAISE EXCEPTION 'Another movie with this name and year is already in your library, so this one cannot get its own code yet.';
            END IF;
            RAISE;
        END;
        v_added := TRUE;

        IF COALESCE(trim(p_synopsis), '') <> '' THEN
            CALL registry.set_synopsis(v_type, p_tmdb_id, p_synopsis);
        END IF;
        IF COALESCE(trim(p_poster_path), '') <> '' THEN
            CALL registry.set_poster(v_type, p_tmdb_id, p_poster_path);
        END IF;
    END IF;

    IF v_type = 'Movie' THEN
        SELECT movie_code, title, year_released INTO v_code, v_title, v_year
          FROM registry.movie_metadata WHERE tmdb_id = p_tmdb_id;
    ELSE
        SELECT series_code, title, year_released INTO v_code, v_title, v_year
          FROM registry.series_metadata WHERE tmdb_id = p_tmdb_id;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'added', v_added, 'code', v_code, 'title', v_title, 'year', v_year);
END;
$$;

-- Nobody signed out may run it. The owner check inside does the rest
REVOKE ALL ON FUNCTION app.add_title(TEXT, INTEGER, TEXT, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.add_title(TEXT, INTEGER, TEXT, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
