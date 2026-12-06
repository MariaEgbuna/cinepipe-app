-- ╔══════════════════════════════════════════════════════════════╗
-- ║  App logging functions                                       ║
-- ║  The only ways the website may add or change movie watches   ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  WHAT THIS IS  Small functions in the app schema. The        ║
-- ║                website calls them to start, finish, drop,    ║
-- ║                add, edit and delete a movie watch.           ║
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
                    'drop_movie_watch', 'edit_movie_watch', 'delete_movie_watch'))
            OR (n.nspname = 'app_private' AND p.proname IN (
                    'require_owner', 'lagos_today', 'check_rating',
                    'check_date', 'check_device'))
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    END LOOP;
END
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;