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

-- the version without the wide picture
DROP FUNCTION IF EXISTS app.add_title(TEXT, INTEGER, TEXT, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT);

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
    p_poster_path     TEXT DEFAULT NULL,
    p_backdrop_path   TEXT DEFAULT NULL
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
        IF COALESCE(trim(p_backdrop_path), '') <> '' THEN
            CALL registry.set_backdrop(v_type, p_tmdb_id, p_backdrop_path);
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
    TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.add_title(TEXT, INTEGER, TEXT, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT, TEXT) TO authenticated;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.refresh_title                                           ║
-- ║  Updates a movie or series with what TMDB says now           ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  CALLED BY     the tmdb Edge Function, as you                ║
-- ║  TAKES NEW     year, pictures, synopsis, movie runtime, series ║
-- ║                episodes, show status and year completed      ║
-- ║  ONLY IF BLANK director, platform, country, genres, series   ║
-- ║                runtime                                       ║
-- ║  SEASONS       can go up, never down                         ║
-- ║  NEVER CHANGES the title, the code, your watches or ratings  ║
-- ║  BLANKS        a blank, 0 or Unknown from TMDB never         ║
-- ║                replaces what you have                        ║
-- ║  RETURNS       the title and a list of what changed. If      ║
-- ║                nothing changed, the row is not touched.      ║
-- ╚══════════════════════════════════════════════════════════════╝

DROP FUNCTION IF EXISTS app.refresh_title(TEXT, INTEGER, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, TEXT, TEXT);

CREATE OR REPLACE FUNCTION app.refresh_title(
    p_type        TEXT,                  -- 'Movie' or 'Series'
    p_tmdb_id     INTEGER,
    p_year        INTEGER,
    p_country     TEXT,
    p_extra_info  TEXT,                  -- director (movie) or platform (series)
    p_runtime     INTEGER,
    p_genres      TEXT[],
    p_status      TEXT DEFAULT NULL,     -- series only from here
    p_completed   INTEGER DEFAULT NULL,
    p_seasons     INTEGER DEFAULT NULL,
    p_episodes    INTEGER DEFAULT NULL,
    p_synopsis    TEXT DEFAULT NULL,
    p_poster_path TEXT DEFAULT NULL,
    p_backdrop_path TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_type     TEXT := initcap(trim(p_type));
    v_year     INTEGER := NULLIF(p_year, 0);
    v_runtime  INTEGER := NULLIF(p_runtime, 0);
    v_country  TEXT := NULLIF(NULLIF(trim(p_country), ''), '??');
    v_extra    TEXT := NULLIF(trim(p_extra_info), '');
    v_synopsis TEXT := NULLIF(trim(p_synopsis), '');
    v_poster   TEXT := NULLIF(trim(p_poster_path), '');
    v_backdrop TEXT := NULLIF(trim(p_backdrop_path), '');
    v_changes  TEXT[] := '{}';
    m          registry.movie_metadata%ROWTYPE;
    s          registry.series_metadata%ROWTYPE;
    n_m        registry.movie_metadata%ROWTYPE;
    n_s        registry.series_metadata%ROWTYPE;
BEGIN
    PERFORM app_private.require_owner();

    IF v_type IS NULL OR v_type NOT IN ('Movie', 'Series') THEN
        RAISE EXCEPTION 'Type must be Movie or Series.';
    END IF;
    IF lower(v_extra) = 'unknown' THEN
        v_extra := NULL;
    END IF;

    IF v_type = 'Movie' THEN
        SELECT * INTO m FROM registry.movie_metadata WHERE tmdb_id = p_tmdb_id FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'This movie is not in your library.';
        END IF;
        n_m := m;

        n_m.year_released := COALESCE(v_year, m.year_released);
        n_m.runtime_mins  := COALESCE(v_runtime, m.runtime_mins);
        n_m.synopsis      := COALESCE(v_synopsis, m.synopsis);
        n_m.poster_path   := COALESCE(v_poster, m.poster_path);
        n_m.backdrop_path := COALESCE(v_backdrop, m.backdrop_path);
        IF COALESCE(lower(trim(m.director)), '') IN ('', 'unknown') AND v_extra IS NOT NULL THEN
            n_m.director := v_extra;
            v_changes := v_changes || 'Director added'::TEXT;
        END IF;
        IF COALESCE(trim(m.country), '') IN ('', '??') AND v_country IS NOT NULL THEN
            n_m.country := v_country;
            v_changes := v_changes || 'Country added'::TEXT;
        END IF;
        IF cardinality(COALESCE(m.genres, '{}')) = 0 AND cardinality(COALESCE(p_genres, '{}')) > 0 THEN
            n_m.genres := p_genres;
            v_changes := v_changes || 'Genres added'::TEXT;
        END IF;

        IF n_m.year_released IS DISTINCT FROM m.year_released THEN
            v_changes := v_changes || format('Release year: %s (was %s)',
                n_m.year_released, COALESCE(m.year_released::TEXT, 'blank'));
        END IF;
        IF n_m.runtime_mins IS DISTINCT FROM m.runtime_mins THEN
            v_changes := v_changes || format('Runtime: %s min (was %s)',
                n_m.runtime_mins, COALESCE(m.runtime_mins, 0));
        END IF;
        IF n_m.poster_path IS DISTINCT FROM m.poster_path THEN
            v_changes := v_changes || 'New poster'::TEXT;
        END IF;
        IF n_m.backdrop_path IS DISTINCT FROM m.backdrop_path THEN
            v_changes := v_changes || 'New wide picture'::TEXT;
        END IF;
        IF n_m.synopsis IS DISTINCT FROM m.synopsis THEN
            v_changes := v_changes || 'New synopsis'::TEXT;
        END IF;

        IF cardinality(v_changes) > 0 THEN
            UPDATE registry.movie_metadata SET
                year_released = n_m.year_released,
                runtime_mins  = n_m.runtime_mins,
                director      = n_m.director,
                country       = n_m.country,
                genres        = n_m.genres,
                synopsis      = n_m.synopsis,
                poster_path   = n_m.poster_path,
                backdrop_path = n_m.backdrop_path
            WHERE movie_id = m.movie_id;
        END IF;

        RETURN pg_catalog.jsonb_build_object('title', m.title, 'changes', v_changes);
    END IF;

    SELECT * INTO s FROM registry.series_metadata WHERE tmdb_id = p_tmdb_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'This series is not in your library.';
    END IF;
    n_s := s;

    -- GREATEST and COALESCE skip blanks, so what you have is kept
    n_s.total_seasons  := GREATEST(s.total_seasons, NULLIF(p_seasons, 0));
    n_s.total_episodes := COALESCE(NULLIF(p_episodes, 0), s.total_episodes);
    n_s.status         := COALESCE(p_status, s.status);
    n_s.year_released  := COALESCE(v_year, s.year_released);
    n_s.synopsis       := COALESCE(v_synopsis, s.synopsis);
    n_s.poster_path    := COALESCE(v_poster, s.poster_path);
    n_s.backdrop_path := COALESCE(v_backdrop, s.backdrop_path);
    -- A year completed only belongs to a show that is over
    IF n_s.status IN ('Ended', 'Cancelled') THEN
        n_s.year_completed := COALESCE(NULLIF(p_completed, 0), s.year_completed);
    ELSIF p_status IS NOT NULL THEN
        n_s.year_completed := NULL;
    END IF;

    IF n_s.total_seasons IS DISTINCT FROM s.total_seasons THEN
        v_changes := v_changes || format('Now %s season%s (was %s)', n_s.total_seasons,
            CASE WHEN n_s.total_seasons = 1 THEN '' ELSE 's' END, COALESCE(s.total_seasons, 0));
    END IF;
    IF n_s.total_episodes IS DISTINCT FROM s.total_episodes THEN
        v_changes := v_changes || format('Episodes: %s (was %s)',
            n_s.total_episodes, COALESCE(s.total_episodes, 0));
    END IF;
    IF n_s.status IS DISTINCT FROM s.status THEN
        v_changes := v_changes || format('Show status: %s (was %s)', n_s.status, s.status);
    END IF;
    IF n_s.year_completed IS DISTINCT FROM s.year_completed THEN
        v_changes := v_changes || CASE
            WHEN n_s.year_completed IS NULL THEN 'Year completed cleared'
            ELSE format('Year completed: %s', n_s.year_completed) END;
    END IF;
    IF n_s.year_released IS DISTINCT FROM s.year_released THEN
        v_changes := v_changes || format('Release year: %s (was %s)',
            n_s.year_released, COALESCE(s.year_released::TEXT, 'blank'));
    END IF;
    IF COALESCE(s.avg_runtime, 0) = 0 AND v_runtime IS NOT NULL THEN
        n_s.avg_runtime := v_runtime;
        v_changes := v_changes || format('Episode length: %s min', v_runtime);
    END IF;
    IF COALESCE(lower(trim(s.platform)), '') IN ('', 'unknown') AND v_extra IS NOT NULL THEN
        n_s.platform := v_extra;
        v_changes := v_changes || 'Platform added'::TEXT;
    END IF;
    IF COALESCE(trim(s.country), '') IN ('', '??') AND v_country IS NOT NULL THEN
        n_s.country := v_country;
        v_changes := v_changes || 'Country added'::TEXT;
    END IF;
    IF cardinality(COALESCE(s.genres, '{}')) = 0 AND cardinality(COALESCE(p_genres, '{}')) > 0 THEN
        n_s.genres := p_genres;
        v_changes := v_changes || 'Genres added'::TEXT;
    END IF;
    IF n_s.poster_path IS DISTINCT FROM s.poster_path THEN
        v_changes := v_changes || 'New poster'::TEXT;
    END IF;
    IF n_s.backdrop_path IS DISTINCT FROM s.backdrop_path THEN
        v_changes := v_changes || 'New wide picture'::TEXT;
    END IF;
    IF n_s.synopsis IS DISTINCT FROM s.synopsis THEN
        v_changes := v_changes || 'New synopsis'::TEXT;
    END IF;

    IF cardinality(v_changes) > 0 THEN
        UPDATE registry.series_metadata SET
            total_seasons  = n_s.total_seasons,
            total_episodes = n_s.total_episodes,
            status         = n_s.status,
            year_released  = n_s.year_released,
            year_completed = n_s.year_completed,
            avg_runtime    = n_s.avg_runtime,
            platform       = n_s.platform,
            country        = n_s.country,
            genres         = n_s.genres,
            synopsis       = n_s.synopsis,
            poster_path    = n_s.poster_path,
            backdrop_path = n_s.backdrop_path
        WHERE series_id = s.series_id;
    END IF;

    RETURN pg_catalog.jsonb_build_object('title', s.title, 'changes', v_changes);
END;
$$;

REVOKE ALL ON FUNCTION app.refresh_title(TEXT, INTEGER, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.refresh_title(TEXT, INTEGER, INTEGER, TEXT, TEXT, INTEGER, TEXT[],
    TEXT, INTEGER, INTEGER, INTEGER, TEXT, TEXT, TEXT) TO authenticated;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.remove_title                                            ║
-- ║  Removes a movie or series you never logged                  ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  CALLED BY     the app                                       ║
-- ║  STOPS WHEN    it has any logged watch. Delete those first.  ║
-- ║  NOTE          Uses registry.remove_metadata. Your trigger   ║
-- ║                saves a copy to the recycle bin.              ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.remove_title(
    p_type TEXT,                         -- 'Movie' or 'Series'
    p_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_type    TEXT := initcap(trim(p_type));
    v_id      INTEGER;
    v_title   TEXT;
    v_watches INTEGER;
BEGIN
    PERFORM app_private.require_owner();

    IF v_type IS NULL OR v_type NOT IN ('Movie', 'Series') THEN
        RAISE EXCEPTION 'Type must be Movie or Series.';
    END IF;

    -- FOR UPDATE stops a watch being logged while we check
    IF v_type = 'Movie' THEN
        SELECT movie_id, title INTO v_id, v_title
          FROM registry.movie_metadata WHERE movie_code = p_code FOR UPDATE;
        SELECT count(*) INTO v_watches FROM watchlogs.movie_log WHERE movie_id = v_id;
    ELSE
        SELECT series_id, title INTO v_id, v_title
          FROM registry.series_metadata WHERE series_code = p_code FOR UPDATE;
        SELECT count(*) INTO v_watches FROM watchlogs.series_log WHERE series_id = v_id;
    END IF;

    IF v_id IS NULL THEN
        RAISE EXCEPTION 'This one is not in your library any more.';
    END IF;
    IF v_watches > 0 THEN
        RAISE EXCEPTION '% has logged watches. Delete them first, then remove it.', v_title;
    END IF;

    CALL registry.remove_metadata(v_type, p_code);

    RETURN pg_catalog.jsonb_build_object('title', v_title);
END;
$$;

REVOKE ALL ON FUNCTION app.remove_title(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.remove_title(TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
