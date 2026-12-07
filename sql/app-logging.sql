-- ╔══════════════════════════════════════════════════════════════╗
-- ║  App logging functions                                       ║
-- ║  The only ways the website may add or change watches         ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  WHAT THIS IS  Small functions in the app schema. The        ║
-- ║                website calls them to start, finish, drop,    ║
-- ║                add, edit and delete a movie watch, and to    ║
-- ║                do the same for one season of a series.       ║
-- ║  NEEDS         The CinePipe database (files 1 to 4) and      ║
-- ║                app-login.sql run once before.                ║
-- ║  RUN ON        Supabase. Safe to run again: it only replaces ║
-- ║                the functions and never touches your tables   ║
-- ║                or watch logs.                                ║
-- ║  THEN          Run app-login.sql straight after. It lets     ║
-- ║                your signed-in login run these functions and  ║
-- ║                nobody else.                                  ║
-- ║  EVERY ONE     Checks you are the owner, changes exactly one ║
-- ║                watch picked by its id, works out dates in    ║
-- ║                Lagos time, and is all or nothing. Your       ║
-- ║                triggers still set the rewatch flag, pace and ║
-- ║                verdict.                                      ║
-- ╚══════════════════════════════════════════════════════════════╝

BEGIN;

CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS app_private;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  Helpers (app_private)                                       ║
-- ║  Small checks shared by the functions below                  ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  NOTE          Not reachable from the website. require_owner ║
-- ║                stops anyone who is not you. check_rating     ║
-- ║                allows 1 to 10 with one decimal at most.      ║
-- ║                check_date allows a real calendar date that   ║
-- ║                is not in the future (Lagos time).            ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app_private.require_owner()
RETURNS VOID
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
    IF NOT app_private.is_owner() THEN
        RAISE EXCEPTION 'Not allowed.' USING ERRCODE = '42501';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.lagos_today()
RETURNS DATE
LANGUAGE sql
STABLE
SET search_path = ''
AS $$ SELECT (pg_catalog.now() AT TIME ZONE 'Africa/Lagos')::DATE $$;

CREATE OR REPLACE FUNCTION app_private.check_rating(p_rating NUMERIC)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
    IF p_rating IS NULL THEN
        RETURN NULL;
    END IF;
    IF p_rating < 1 OR p_rating > 10 OR p_rating <> round(p_rating, 1) THEN
        RAISE EXCEPTION 'A rating is from 1 to 10 with one decimal at most.';
    END IF;
    RETURN round(p_rating, 1);
END;
$$;

CREATE OR REPLACE FUNCTION app_private.check_date(p_date DATE)
RETURNS DATE
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
    IF p_date IS NULL THEN
        RETURN NULL;
    END IF;
    IF p_date > app_private.lagos_today() THEN
        RAISE EXCEPTION 'A date cannot be in the future.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.dates_table WHERE date_key = p_date) THEN
        RAISE EXCEPTION 'The calendar does not include %.', p_date;
    END IF;
    RETURN p_date;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.check_device(p_device TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
    IF p_device IS NOT NULL AND p_device NOT IN ('Phone', 'Laptop', 'Both') THEN
        RAISE EXCEPTION 'Device must be Phone, Laptop or Both.';
    END IF;
    RETURN p_device;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.start_movie_watch                                       ║
-- ║  Starts watching a movie today (or on a date you pick)       ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the movie code, the device (Phone by default) ║
-- ║                and an optional start date                    ║
-- ║  DOES          Adds an Ongoing watch and returns its log id. ║
-- ║                The trigger decides whether it is a rewatch.  ║
-- ║  STOPS WHEN    the movie is not in the library, or you       ║
-- ║                already have an Ongoing watch of it           ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.start_movie_watch(
    p_movie_code TEXT,
    p_device     TEXT DEFAULT 'Phone',
    p_start_date DATE DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_movie_id INTEGER;
    v_log_id   INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);

    SELECT movie_id INTO v_movie_id
      FROM registry.movie_metadata WHERE movie_code = p_movie_code;
    IF v_movie_id IS NULL THEN
        RAISE EXCEPTION 'That movie is not in your library.';
    END IF;

    IF EXISTS (SELECT 1 FROM watchlogs.movie_log
                WHERE movie_id = v_movie_id AND watch_status = 'Ongoing') THEN
        RAISE EXCEPTION 'You are already watching this movie.';
    END IF;

    INSERT INTO watchlogs.movie_log (movie_id, start_date, device)
    VALUES (
        v_movie_id,
        app_private.check_date(COALESCE(p_start_date, app_private.lagos_today())),
        COALESCE(p_device, 'Phone')
    )
    RETURNING log_id INTO v_log_id;

    RETURN v_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.add_movie_watch                                         ║
-- ║  Adds a movie you have already finished                      ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the movie code, start and finish dates (both  ║
-- ║                today by default), an optional rating and     ║
-- ║                review, and the device                        ║
-- ║  DOES          Adds a Finished watch and returns its log id. ║
-- ║                A blank review is saved as TBA.               ║
-- ║  STOPS WHEN    the movie is not in the library, a date is in ║
-- ║                the future or off the calendar, the finish    ║
-- ║                date is before the start date, or the rating  ║
-- ║                is not 1 to 10 with one decimal               ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.add_movie_watch(
    p_movie_code TEXT,
    p_start_date DATE DEFAULT NULL,
    p_end_date   DATE DEFAULT NULL,
    p_rating     NUMERIC DEFAULT NULL,
    p_review     TEXT DEFAULT NULL,
    p_device     TEXT DEFAULT 'Phone'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_movie_id INTEGER;
    v_start    DATE := app_private.check_date(COALESCE(p_start_date, app_private.lagos_today()));
    v_end      DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
    v_log_id   INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);

    SELECT movie_id INTO v_movie_id
      FROM registry.movie_metadata WHERE movie_code = p_movie_code;
    IF v_movie_id IS NULL THEN
        RAISE EXCEPTION 'That movie is not in your library.';
    END IF;
    IF v_end < v_start THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    INSERT INTO watchlogs.movie_log
        (movie_id, start_date, end_date, watch_status, rating, review, device)
    VALUES (
        v_movie_id, v_start, v_end, 'Finished',
        app_private.check_rating(p_rating),
        COALESCE(NULLIF(btrim(p_review), ''), 'TBA'),
        COALESCE(p_device, 'Phone')
    )
    RETURNING log_id INTO v_log_id;

    RETURN v_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.finish_movie_watch                                      ║
-- ║  Finishes the movie you are watching                         ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, and optionally the finish date    ║
-- ║                (today by default), a rating, a review and    ║
-- ║                the device                                    ║
-- ║  DOES          Turns that Ongoing watch into a Finished one. ║
-- ║                A blank review keeps the old one.             ║
-- ║  STOPS WHEN    the watch is not Ongoing, or a date or rating ║
-- ║                is not allowed                                ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.finish_movie_watch(
    p_log_id   INTEGER,
    p_end_date DATE DEFAULT NULL,
    p_rating   NUMERIC DEFAULT NULL,
    p_review   TEXT DEFAULT NULL,
    p_device   TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log watchlogs.movie_log%ROWTYPE;
    v_end DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);

    SELECT * INTO v_log FROM watchlogs.movie_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That watch was not found.';
    END IF;
    IF v_log.watch_status <> 'Ongoing' THEN
        RAISE EXCEPTION 'Only a watch in progress can be finished.';
    END IF;
    IF v_end < v_log.start_date THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.movie_log
       SET watch_status = 'Finished',
           end_date     = v_end,
           rating       = app_private.check_rating(p_rating),
           review       = COALESCE(NULLIF(btrim(p_review), ''), review),
           device       = COALESCE(p_device, device)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.drop_movie_watch                                        ║
-- ║  Drops the movie you are watching                            ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, and optionally the drop date      ║
-- ║                (today by default) and a note                 ║
-- ║  DOES          Turns that Ongoing watch into a Dropped one   ║
-- ║                with no rating. A note replaces the review.   ║
-- ║  STOPS WHEN    the watch is not Ongoing, or the date is not  ║
-- ║                allowed                                       ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.drop_movie_watch(
    p_log_id   INTEGER,
    p_end_date DATE DEFAULT NULL,
    p_note     TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log watchlogs.movie_log%ROWTYPE;
    v_end DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
BEGIN
    PERFORM app_private.require_owner();

    SELECT * INTO v_log FROM watchlogs.movie_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That watch was not found.';
    END IF;
    IF v_log.watch_status <> 'Ongoing' THEN
        RAISE EXCEPTION 'Only a watch in progress can be dropped.';
    END IF;
    IF v_end < v_log.start_date THEN
        RAISE EXCEPTION 'The drop date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.movie_log
       SET watch_status = 'Dropped',
           end_date     = v_end,
           rating       = NULL,
           review       = COALESCE(NULLIF(btrim(p_note), ''), review)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.edit_movie_watch                                        ║
-- ║  Changes one saved watch                                     ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, then the dates, rating, review    ║
-- ║                and device exactly as they should be saved    ║
-- ║  DOES          Updates that watch only. Its status never     ║
-- ║                changes here. A blank date keeps the old one. ║
-- ║                A blank review is saved as TBA. A blank       ║
-- ║                rating clears the rating.                     ║
-- ║  STOPS WHEN    the watch is not found, a rating is given for ║
-- ║                a watch that is not Finished, or a date or    ║
-- ║                rating is not allowed                         ║
-- ║  NOTE          A watch in progress has no finish date, so    ║
-- ║                any finish date sent for it is ignored.       ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.edit_movie_watch(
    p_log_id     INTEGER,
    p_start_date DATE,
    p_end_date   DATE,
    p_rating     NUMERIC,
    p_review     TEXT,
    p_device     TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log   watchlogs.movie_log%ROWTYPE;
    v_start DATE;
    v_end   DATE;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);

    SELECT * INTO v_log FROM watchlogs.movie_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That watch was not found.';
    END IF;
    IF p_rating IS NOT NULL AND v_log.watch_status <> 'Finished' THEN
        RAISE EXCEPTION 'Only a finished watch can have a rating.';
    END IF;

    v_start := app_private.check_date(COALESCE(p_start_date, v_log.start_date));
    v_end := CASE WHEN v_log.watch_status = 'Ongoing' THEN NULL
                  ELSE app_private.check_date(COALESCE(p_end_date, v_log.end_date)) END;
    IF v_end IS NOT NULL AND v_end < v_start THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.movie_log
       SET start_date = v_start,
           end_date   = v_end,
           rating     = app_private.check_rating(p_rating),
           review     = COALESCE(NULLIF(btrim(p_review), ''), 'TBA'),
           device     = COALESCE(p_device, device)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.delete_movie_watch                                      ║
-- ║  Deletes one saved watch                                     ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id                                    ║
-- ║  DOES          Deletes that watch. The trigger keeps a copy  ║
-- ║                in the recycle bin (archive.log_audit).       ║
-- ║  STOPS WHEN    the watch is not found, or no copy reached    ║
-- ║                the recycle bin. Then nothing is deleted.     ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.delete_movie_watch(p_log_id INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    DELETE FROM watchlogs.movie_log WHERE log_id = p_log_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That watch was not found.';
    END IF;

    -- The delete trigger saves the copy. If it did not, undo the delete.
    IF NOT EXISTS (
        SELECT 1 FROM archive.log_audit
         WHERE log_id = p_log_id AND content_type = 'movie'
           AND deleted_at = CURRENT_TIMESTAMP
    ) THEN
        RAISE EXCEPTION 'No copy reached the recycle bin, so nothing was deleted.';
    END IF;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  Series helpers (app_private)                                ║
-- ║  Checks shared by the series functions below                 ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  NOTE          Not reachable from the website. check_watch_  ║
-- ║                type allows Background, Binge, Casual, Batch, ║
-- ║                Daily or Live. check_episodes allows 1 to 500 ║
-- ║                episodes in a season. season_label gives S05. ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app_private.check_watch_type(p_type TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
    IF p_type IS NOT NULL
       AND p_type NOT IN ('Background', 'Binge', 'Casual', 'Batch', 'Daily', 'Live') THEN
        RAISE EXCEPTION 'Watch type must be Background, Binge, Casual, Batch, Daily or Live.';
    END IF;
    RETURN p_type;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.check_episodes(p_episodes INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
    IF p_episodes IS NULL OR p_episodes < 1 OR p_episodes > 500 THEN
        RAISE EXCEPTION 'A season has from 1 to 500 episodes.';
    END IF;
    RETURN p_episodes;
END;
$$;

CREATE OR REPLACE FUNCTION app_private.season_label(p_season INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$ SELECT 'S' || pg_catalog.lpad(p_season::TEXT, 2, '0') $$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.start_series_season                                     ║
-- ║  Starts watching one season of a series                      ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the series code, the season number, how many  ║
-- ║                episodes it has, then optionally the watch    ║
-- ║                type (Casual), device (Phone) and start date  ║
-- ║                (today)                                       ║
-- ║  DOES          Adds an Ongoing season with 0 episodes        ║
-- ║                watched and returns its log id. The trigger   ║
-- ║                decides whether it is a rewatch.              ║
-- ║  STOPS WHEN    the series is not in the library, the season  ║
-- ║                is not between 1 and the series' seasons,     ║
-- ║                another season of it is Ongoing, or this same ║
-- ║                season is On-Hold (resume it instead)         ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.start_series_season(
    p_series_code    TEXT,
    p_season_no      INTEGER,
    p_total_episodes INTEGER,
    p_watch_type     TEXT DEFAULT 'Casual',
    p_device         TEXT DEFAULT 'Phone',
    p_start_date     DATE DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_series_id INTEGER;
    v_seasons   INTEGER;
    v_busy      INTEGER;
    v_log_id    INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);
    PERFORM app_private.check_watch_type(p_watch_type);
    PERFORM app_private.check_episodes(p_total_episodes);

    SELECT series_id, total_seasons INTO v_series_id, v_seasons
      FROM registry.series_metadata WHERE series_code = p_series_code;
    IF v_series_id IS NULL THEN
        RAISE EXCEPTION 'That series is not in your library.';
    END IF;
    IF p_season_no IS NULL OR p_season_no < 1 OR p_season_no > v_seasons THEN
        RAISE EXCEPTION 'This series has % season(s).', v_seasons;
    END IF;

    SELECT season_no INTO v_busy FROM watchlogs.series_log
     WHERE series_id = v_series_id AND watch_status = 'Ongoing' LIMIT 1;
    IF v_busy IS NOT NULL THEN
        RAISE EXCEPTION 'Finish or drop % first.', app_private.season_label(v_busy);
    END IF;
    IF EXISTS (SELECT 1 FROM watchlogs.series_log
                WHERE series_id = v_series_id AND season_no = p_season_no
                  AND watch_status = 'On-Hold') THEN
        RAISE EXCEPTION '% is on hold. Resume it instead.', app_private.season_label(p_season_no);
    END IF;

    INSERT INTO watchlogs.series_log
        (series_id, season_no, total_episodes, episodes_watched,
         start_date, watch_type, device)
    VALUES (
        v_series_id, p_season_no, p_total_episodes, 0,
        app_private.check_date(COALESCE(p_start_date, app_private.lagos_today())),
        COALESCE(p_watch_type, 'Casual'),
        COALESCE(p_device, 'Phone')
    )
    RETURNING log_id INTO v_log_id;

    RETURN v_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.add_series_season                                       ║
-- ║  Adds a season you have already finished                     ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the series code, season number and episodes,  ║
-- ║                then start and finish dates (both today by    ║
-- ║                default), an optional rating and review, the  ║
-- ║                watch type (Casual) and the device (Phone)    ║
-- ║  DOES          Adds a Finished season with every episode     ║
-- ║                watched and returns its log id. A blank       ║
-- ║                review is saved as TBA.                       ║
-- ║  STOPS WHEN    the series or season is not allowed, a date   ║
-- ║                is in the future or off the calendar, the     ║
-- ║                finish date is before the start date, or the  ║
-- ║                rating is not 1 to 10 with one decimal        ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.add_series_season(
    p_series_code    TEXT,
    p_season_no      INTEGER,
    p_total_episodes INTEGER,
    p_start_date     DATE DEFAULT NULL,
    p_end_date       DATE DEFAULT NULL,
    p_rating         NUMERIC DEFAULT NULL,
    p_review         TEXT DEFAULT NULL,
    p_watch_type     TEXT DEFAULT 'Casual',
    p_device         TEXT DEFAULT 'Phone'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_series_id INTEGER;
    v_seasons   INTEGER;
    v_start     DATE := app_private.check_date(COALESCE(p_start_date, app_private.lagos_today()));
    v_end       DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
    v_log_id    INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);
    PERFORM app_private.check_watch_type(p_watch_type);
    PERFORM app_private.check_episodes(p_total_episodes);

    SELECT series_id, total_seasons INTO v_series_id, v_seasons
      FROM registry.series_metadata WHERE series_code = p_series_code;
    IF v_series_id IS NULL THEN
        RAISE EXCEPTION 'That series is not in your library.';
    END IF;
    IF p_season_no IS NULL OR p_season_no < 1 OR p_season_no > v_seasons THEN
        RAISE EXCEPTION 'This series has % season(s).', v_seasons;
    END IF;
    IF v_end < v_start THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    INSERT INTO watchlogs.series_log
        (series_id, season_no, total_episodes, episodes_watched,
         start_date, end_date, watch_status, rating, review, watch_type, device)
    VALUES (
        v_series_id, p_season_no, p_total_episodes, p_total_episodes,
        v_start, v_end, 'Finished',
        app_private.check_rating(p_rating),
        COALESCE(NULLIF(btrim(p_review), ''), 'TBA'),
        COALESCE(p_watch_type, 'Casual'),
        COALESCE(p_device, 'Phone')
    )
    RETURNING log_id INTO v_log_id;

    RETURN v_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.update_series_progress                                  ║
-- ║  Sets how many episodes of a season you have watched         ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id and the episodes watched so far    ║
-- ║  DOES          Saves the count. A season that was On-Hold    ║
-- ║                goes back to Ongoing (that is Resume).        ║
-- ║  STOPS WHEN    the season is not Ongoing or On-Hold, the     ║
-- ║                count is not from 0 up to one less than the   ║
-- ║                total (use finish for the last episode), or   ║
-- ║                you resume while another season is Ongoing    ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.update_series_progress(
    p_log_id           INTEGER,
    p_episodes_watched INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log  watchlogs.series_log%ROWTYPE;
    v_busy INTEGER;
BEGIN
    PERFORM app_private.require_owner();

    SELECT * INTO v_log FROM watchlogs.series_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;
    IF v_log.watch_status NOT IN ('Ongoing', 'On-Hold') THEN
        RAISE EXCEPTION 'Only a season in progress or on hold can be updated.';
    END IF;
    IF p_episodes_watched IS NULL OR p_episodes_watched < 0
       OR p_episodes_watched >= v_log.total_episodes THEN
        RAISE EXCEPTION 'Episodes watched is from 0 to % (finish the season for the last one).',
            v_log.total_episodes - 1;
    END IF;

    IF v_log.watch_status = 'On-Hold' THEN
        SELECT season_no INTO v_busy FROM watchlogs.series_log
         WHERE series_id = v_log.series_id AND watch_status = 'Ongoing' LIMIT 1;
        IF v_busy IS NOT NULL THEN
            RAISE EXCEPTION 'Finish or drop % first.', app_private.season_label(v_busy);
        END IF;
    END IF;

    UPDATE watchlogs.series_log
       SET episodes_watched = p_episodes_watched,
           watch_status     = 'Ongoing'
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.hold_series_season                                      ║
-- ║  Puts the season you are watching on hold                    ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id                                    ║
-- ║  DOES          Turns that Ongoing season into On-Hold. The   ║
-- ║                episodes watched are kept.                    ║
-- ║  STOPS WHEN    the season is not Ongoing                     ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.hold_series_season(p_log_id INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_status TEXT;
BEGIN
    PERFORM app_private.require_owner();

    SELECT watch_status INTO v_status
      FROM watchlogs.series_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;
    IF v_status <> 'Ongoing' THEN
        RAISE EXCEPTION 'Only a season in progress can be put on hold.';
    END IF;

    UPDATE watchlogs.series_log SET watch_status = 'On-Hold' WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.finish_series_season                                    ║
-- ║  Finishes the season you are watching                        ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, and optionally the finish date    ║
-- ║                (today), a rating, a review and the device    ║
-- ║  DOES          Marks every episode watched and turns the     ║
-- ║                season into Finished. A blank review keeps    ║
-- ║                the old one.                                  ║
-- ║  STOPS WHEN    the season is not Ongoing (resume an On-Hold  ║
-- ║                one first), or a date or rating is not        ║
-- ║                allowed                                       ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.finish_series_season(
    p_log_id   INTEGER,
    p_end_date DATE DEFAULT NULL,
    p_rating   NUMERIC DEFAULT NULL,
    p_review   TEXT DEFAULT NULL,
    p_device   TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log watchlogs.series_log%ROWTYPE;
    v_end DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);

    SELECT * INTO v_log FROM watchlogs.series_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;
    IF v_log.watch_status <> 'Ongoing' THEN
        RAISE EXCEPTION 'Only a season in progress can be finished.';
    END IF;
    IF v_end < v_log.start_date THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.series_log
       SET episodes_watched = total_episodes,
           watch_status     = 'Finished',
           end_date         = v_end,
           rating           = app_private.check_rating(p_rating),
           review           = COALESCE(NULLIF(btrim(p_review), ''), review),
           device           = COALESCE(p_device, device)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.drop_series_season                                      ║
-- ║  Drops a season you are watching or have on hold             ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, and optionally the drop date      ║
-- ║                (today) and a note                            ║
-- ║  DOES          Turns that season into Dropped with no        ║
-- ║                rating. The episodes watched are kept. A note ║
-- ║                replaces the review.                          ║
-- ║  STOPS WHEN    the season is not Ongoing or On-Hold, or the  ║
-- ║                date is not allowed                           ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.drop_series_season(
    p_log_id   INTEGER,
    p_end_date DATE DEFAULT NULL,
    p_note     TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log watchlogs.series_log%ROWTYPE;
    v_end DATE := app_private.check_date(COALESCE(p_end_date, app_private.lagos_today()));
BEGIN
    PERFORM app_private.require_owner();

    SELECT * INTO v_log FROM watchlogs.series_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;
    IF v_log.watch_status NOT IN ('Ongoing', 'On-Hold') THEN
        RAISE EXCEPTION 'Only a season in progress or on hold can be dropped.';
    END IF;
    IF v_end < v_log.start_date THEN
        RAISE EXCEPTION 'The drop date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.series_log
       SET watch_status = 'Dropped',
           end_date     = v_end,
           rating       = NULL,
           review       = COALESCE(NULLIF(btrim(p_note), ''), review)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.edit_series_season                                      ║
-- ║  Changes one saved season watch                              ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id, then the dates, episodes watched, ║
-- ║                episodes in the season, watch type, rating,   ║
-- ║                review and device exactly as they should be   ║
-- ║                saved                                         ║
-- ║  DOES          Updates that season only. Its status never    ║
-- ║                changes here, and neither does the season     ║
-- ║                number. A blank date keeps the old one. A     ║
-- ║                blank review is saved as TBA. A blank rating  ║
-- ║                clears the rating.                            ║
-- ║  STOPS WHEN    the season is not found, a rating is given    ║
-- ║                for a season that is not Finished, episodes   ║
-- ║                watched is not allowed for its status, or a   ║
-- ║                date or rating is not allowed                 ║
-- ║  NOTE          A Finished season always has every episode    ║
-- ║                watched, so its count follows the total. An   ║
-- ║                Ongoing or On-Hold one must stay below the    ║
-- ║                total (finish it instead). A season in        ║
-- ║                progress has no finish date, so any sent for  ║
-- ║                it is ignored.                                ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.edit_series_season(
    p_log_id           INTEGER,
    p_start_date       DATE,
    p_end_date         DATE,
    p_episodes_watched INTEGER,
    p_total_episodes   INTEGER,
    p_watch_type       TEXT,
    p_rating           NUMERIC,
    p_review           TEXT,
    p_device           TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_log     watchlogs.series_log%ROWTYPE;
    v_start   DATE;
    v_end     DATE;
    v_total   INTEGER;
    v_watched INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM app_private.check_device(p_device);
    PERFORM app_private.check_watch_type(p_watch_type);

    SELECT * INTO v_log FROM watchlogs.series_log WHERE log_id = p_log_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;
    IF p_rating IS NOT NULL AND v_log.watch_status <> 'Finished' THEN
        RAISE EXCEPTION 'Only a finished season can have a rating.';
    END IF;

    v_total := app_private.check_episodes(COALESCE(p_total_episodes, v_log.total_episodes));
    v_watched := COALESCE(p_episodes_watched, v_log.episodes_watched);
    IF v_log.watch_status = 'Finished' THEN
        v_watched := v_total;
    ELSIF v_log.watch_status = 'Dropped' THEN
        IF v_watched < 0 OR v_watched > v_total THEN
            RAISE EXCEPTION 'Episodes watched is from 0 to %.', v_total;
        END IF;
    ELSIF v_watched < 0 OR v_watched >= v_total THEN
        RAISE EXCEPTION 'Episodes watched is from 0 to % (finish the season for the last one).',
            v_total - 1;
    END IF;

    v_start := app_private.check_date(COALESCE(p_start_date, v_log.start_date));
    v_end := CASE WHEN v_log.watch_status IN ('Ongoing', 'On-Hold') THEN NULL
                  ELSE app_private.check_date(COALESCE(p_end_date, v_log.end_date)) END;
    IF v_end IS NOT NULL AND v_end < v_start THEN
        RAISE EXCEPTION 'The finish date cannot be before the start date.';
    END IF;

    UPDATE watchlogs.series_log
       SET start_date       = v_start,
           end_date         = v_end,
           total_episodes   = v_total,
           episodes_watched = v_watched,
           watch_type       = COALESCE(p_watch_type, watch_type),
           rating           = app_private.check_rating(p_rating),
           review           = COALESCE(NULLIF(btrim(p_review), ''), 'TBA'),
           device           = COALESCE(p_device, device)
     WHERE log_id = p_log_id;
END;
$$;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.delete_series_season                                    ║
-- ║  Deletes one saved season watch                              ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  TAKES         the log id                                    ║
-- ║  DOES          Deletes that season watch. The trigger keeps  ║
-- ║                a copy in the recycle bin (archive.log_audit).║
-- ║  STOPS WHEN    the season is not found, or no copy reached   ║
-- ║                the recycle bin. Then nothing is deleted.     ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE FUNCTION app.delete_series_season(p_log_id INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    DELETE FROM watchlogs.series_log WHERE log_id = p_log_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That season was not found.';
    END IF;

    -- The delete trigger saves the copy. If it did not, undo the delete.
    IF NOT EXISTS (
        SELECT 1 FROM archive.log_audit
         WHERE log_id = p_log_id AND content_type = 'series'
           AND deleted_at = CURRENT_TIMESTAMP
    ) THEN
        RAISE EXCEPTION 'No copy reached the recycle bin, so nothing was deleted.';
    END IF;
END;
$$;

-- Closed by default. app-login.sql opens these to your login only.
DO $$
DECLARE
    f REGPROCEDURE;
BEGIN
    FOR f IN
        SELECT p.oid::REGPROCEDURE
          FROM pg_catalog.pg_proc AS p
          INNER JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
         WHERE (n.nspname = 'app' AND p.proname IN (
                    'start_movie_watch', 'add_movie_watch', 'finish_movie_watch',
                    'drop_movie_watch', 'edit_movie_watch', 'delete_movie_watch',
                    'start_series_season', 'add_series_season',
                    'update_series_progress', 'hold_series_season',
                    'finish_series_season', 'drop_series_season',
                    'edit_series_season', 'delete_series_season'))
            OR (n.nspname = 'app_private' AND p.proname IN (
                    'require_owner', 'lagos_today', 'check_rating',
                    'check_date', 'check_device', 'check_watch_type',
                    'check_episodes', 'season_label'))
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    END LOOP;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;