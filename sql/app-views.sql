-- ╔══════════════════════════════════════════════════════════════╗
-- ║  App views                                                   ║
-- ║  The only views the website is allowed to see                ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  WHAT THIS IS  A small schema named app. Each view reads     ║
-- ║                from your real views and tables and shows     ║
-- ║                only what the website needs.                  ║
-- ║  NEEDS         The CinePipe database (files 1 to 4).         ║
-- ║  RUN ON        Supabase. Safe to run again: nothing is       ║
-- ║                dropped or deleted.                           ║
-- ║  THEN          ALWAYS run app-login.sql straight after. This ║
-- ║                file has no owner check and no access rules,  ║
-- ║                and running it again removes the check from   ║
-- ║                existing views.                               ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE SCHEMA IF NOT EXISTS app;

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.now_watching_series                                     ║
-- ║  Seasons you are in the middle of right now                  ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_series_watchlist, series_metadata,          ║
-- ║                series_log                                    ║
-- ║  ONE ROW PER   season being watched (Ongoing or On-Hold)     ║
-- ║  SHOWS         progress, percent complete, platform, On-Hold ║
-- ║                or rewatch, poster, synopsis and when it was  ║
-- ║                last updated                                  ║
-- ║  SORTED BY     percent complete, then title                  ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.now_watching_series AS
SELECT
    w.log_id,
    w.series_code,
    w.title,
    sm.year_released,
    sm.country,
    sm.platform,
    w.season_no,
    w.episodes_watched,
    w.season_episodes,
    w.season_percent_complete,
    sl.watch_status,
    sl.is_rewatch,
    sl.start_date,
    w.device,
    sm.poster_path,
    sm.synopsis,
    sl.last_updated,
    sm.backdrop_path
FROM watchlogs.v_series_watchlist AS w
INNER JOIN registry.series_metadata AS sm ON sm.series_id = w.series_id
INNER JOIN watchlogs.series_log AS sl ON sl.log_id = w.log_id
ORDER BY w.season_percent_complete DESC NULLS LAST, w.title;

COMMENT ON VIEW app.now_watching_series IS 'Seasons you are in the middle of right now';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.now_watching_movies                                     ║
-- ║  Movies you are watching right now                           ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_movie_watchlist, movie_metadata, movie_log  ║
-- ║  ONE ROW PER   movie log with the status Ongoing             ║
-- ║  SHOWS         movie code, year, country, runtime, start     ║
-- ║                date, rewatch flag, device, poster, synopsis  ║
-- ║                and when it was last updated                  ║
-- ║  SORTED BY     newest start date, then title                 ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.now_watching_movies AS
SELECT
    w.log_id,
    mm.movie_code,
    w.title,
    mm.year_released,
    mm.country,
    mm.runtime_mins,
    w.start_date,
    w.is_rewatch,
    w.device,
    mm.poster_path,
    mm.synopsis,
    ml.last_updated,
    mm.backdrop_path
FROM watchlogs.v_movie_watchlist AS w
INNER JOIN registry.movie_metadata AS mm ON mm.movie_id = w.movie_id
INNER JOIN watchlogs.movie_log AS ml ON ml.log_id = w.log_id
ORDER BY w.start_date DESC, w.title;

COMMENT ON VIEW app.now_watching_movies IS 'Movies you are watching right now';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.library_series                                          ║
-- ║  Every series and where it stands                            ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_series_status, series_metadata              ║
-- ║  ONE ROW PER   series                                        ║
-- ║  SHOWS         year, country, genres, platform, progress,    ║
-- ║                watch status, season count, show_status,      ║
-- ║                poster, synopsis, tmdb_id and episode count   ║
-- ║  SORTED BY     title                                         ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.library_series AS
SELECT
    ss.series_code,
    ss.title,
    sm.year_released,
    sm.country,
    sm.genres,
    ss.platform,
    ss.progress,
    ss.watch_status,
    sm.total_seasons,
    sm.status AS show_status,
    sm.poster_path,
    sm.synopsis,
    sm.tmdb_id,
    -- added last: CREATE OR REPLACE VIEW can only add columns at the end
    sm.total_episodes,
    sm.backdrop_path
FROM registry.v_series_status AS ss
INNER JOIN registry.series_metadata AS sm ON sm.series_id = ss.series_id
ORDER BY ss.title;

COMMENT ON VIEW app.library_series IS 'Every series and where it stands';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.library_movies                                          ║
-- ║  Every movie and where it stands                             ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    movie_metadata, movie_log                     ║
-- ║  ONE ROW PER   movie                                         ║
-- ║  SHOWS         year, country, director, runtime, genres,     ║
-- ║                watch status, seen_before_logging, poster,    ║
-- ║                synopsis and tmdb_id                          ║
-- ║  NOTE          The watch status comes from the newest log    ║
-- ║                (the highest log id). With no logs: Pre-      ║
-- ║                Watched if watched_pre_log is true, Pending   ║
-- ║                only if log_status is Backlog and             ║
-- ║                watched_pre_log is false.                     ║
-- ║  SORTED BY     title                                         ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.library_movies AS
-- One row per movie: the status of its newest log
WITH newest_log AS (
    SELECT DISTINCT ON (ml.movie_id)
        ml.movie_id,
        ml.watch_status
    FROM watchlogs.movie_log AS ml
    ORDER BY ml.movie_id, ml.log_id DESC
)
SELECT
    mm.movie_code,
    mm.title,
    mm.year_released,
    mm.country,
    mm.director,
    mm.runtime_mins,
    mm.genres,
    CASE
        -- Dropping a rewatch is not a drop: the movie keeps the status
        -- it had before
        WHEN nl.watch_status = 'Dropped' AND EXISTS (
            SELECT 1 FROM watchlogs.movie_log AS done
            WHERE done.movie_id = mm.movie_id AND done.watch_status = 'Finished'
        ) THEN 'Finished'
        WHEN nl.watch_status = 'Dropped' AND mm.watched_pre_log THEN 'Pre-Watched'
        WHEN nl.watch_status IS NOT NULL THEN nl.watch_status
        WHEN mm.watched_pre_log IS TRUE THEN 'Pre-Watched'
        WHEN mm.log_status = 'Backlog' THEN 'Pending'
    END AS watch_status,
    mm.watched_pre_log AS seen_before_logging,
    mm.poster_path,
    mm.synopsis,
    mm.tmdb_id,
    mm.backdrop_path
FROM registry.movie_metadata AS mm
LEFT JOIN newest_log AS nl ON nl.movie_id = mm.movie_id
ORDER BY mm.title;

COMMENT ON VIEW app.library_movies IS 'Every movie and where it stands';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.watch_history                                           ║
-- ║  Every logged watch, with rating and review                  ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    movie_log, series_log and both metadata       ║
-- ║                tables                                        ║
-- ║  ONE ROW PER   movie log or season log                       ║
-- ║  SHOWS         dates, status, rewatch flag, rating, verdict, ║
-- ║                review, episode counts, device, watch type    ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.watch_history AS
SELECT
    'movie'::TEXT AS media_type,
    mm.movie_code::TEXT AS code,
    ml.log_id,
    NULL::SMALLINT AS season_no,
    ml.start_date,
    ml.end_date,
    ml.watch_status,
    ml.is_rewatch,
    ml.rating,
    NULLIF(ml.score_verdict, 'N/A') AS score_verdict,
    NULLIF(NULLIF(TRIM(ml.review), ''), 'TBA') AS review,
    NULL::SMALLINT AS episodes_watched,
    NULL::SMALLINT AS total_episodes,
    ml.device,
    NULL::VARCHAR AS watch_type
FROM watchlogs.movie_log AS ml
INNER JOIN registry.movie_metadata AS mm ON mm.movie_id = ml.movie_id

UNION ALL

SELECT
    'series'::TEXT,
    sm.series_code::TEXT,
    sl.log_id,
    sl.season_no,
    sl.start_date,
    sl.end_date,
    sl.watch_status,
    sl.is_rewatch,
    sl.rating,
    NULLIF(sl.score_verdict, 'N/A'),
    NULLIF(NULLIF(TRIM(sl.review), ''), 'TBA'),
    sl.episodes_watched,
    sl.total_episodes,
    sl.device,
    sl.watch_type
FROM watchlogs.series_log AS sl
INNER JOIN registry.series_metadata AS sm ON sm.series_id = sl.series_id;

COMMENT ON VIEW app.watch_history IS 'Every logged watch, with rating and review';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.watch_minutes                                           ║
-- ║  Minutes spent on each finished watch                        ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    movie_log, series_log and both metadata       ║
-- ║                tables                                        ║
-- ║  ONE ROW PER   finished movie log or season log              ║
-- ║  SHOWS         media type, log id and minutes                ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.watch_minutes AS
SELECT
    'movie'::TEXT AS media_type,
    ml.log_id,
    mm.runtime_mins::INTEGER AS minutes
FROM watchlogs.movie_log AS ml
INNER JOIN registry.movie_metadata AS mm ON mm.movie_id = ml.movie_id
WHERE ml.watch_status = 'Finished'

UNION ALL

SELECT
    'series'::TEXT,
    sl.log_id,
    (sl.total_episodes * sm.avg_runtime)::INTEGER
FROM watchlogs.series_log AS sl
INNER JOIN registry.series_metadata AS sm ON sm.series_id = sl.series_id
WHERE sl.watch_status = 'Finished';

COMMENT ON VIEW app.watch_minutes IS 'Minutes spent on each finished watch';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.rewatch_movies                                          ║
-- ║  How your movie ratings changed on a rewatch                 ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_rewatch_rating_changes, movie_metadata      ║
-- ║  ONE ROW PER   movie rewatch (rated or dropped)              ║
-- ║  SHOWS         old rating, new rating, change, verdict and   ║
-- ║                poster                                        ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.rewatch_movies AS
SELECT
    r.movie_code,
    r.title,
    r.year_released,
    r.rewatch_no,
    r.old_watch,
    r.old_rating,
    r.new_rating,
    r.change,
    r.verdict,
    mm.poster_path
FROM watchlogs.v_rewatch_rating_changes AS r
LEFT JOIN registry.movie_metadata AS mm ON mm.movie_code::TEXT = r.movie_code::TEXT;

COMMENT ON VIEW app.rewatch_movies IS 'How your movie ratings changed on a rewatch';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.rewatch_series                                          ║
-- ║  How each series changed on rewatch, in one row              ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_series_rating_changes, series_metadata      ║
-- ║  ONE ROW PER   series with at least one compared season      ║
-- ║  SHOWS         seasons compared, old and new average,        ║
-- ║                change, verdict and poster                    ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.rewatch_series AS
SELECT
    r.series_code,
    r.title,
    r.seasons_compared,
    r.old_avg,
    r.new_avg,
    r.change,
    r.verdict,
    sm.poster_path
FROM watchlogs.v_series_rating_changes AS r
LEFT JOIN registry.series_metadata AS sm ON sm.series_code::TEXT = r.series_code::TEXT;

COMMENT ON VIEW app.rewatch_series IS 'How each series changed on rewatch, in one row';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.rewatch_seasons                                         ║
-- ║  Season by season detail of a rewatch                        ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_season_rating_changes                       ║
-- ║  ONE ROW PER   season rewatch                                ║
-- ║  SHOWS         old rating, new rating, change and verdict    ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.rewatch_seasons AS
SELECT
    series_code,
    title,
    season_no,
    rewatch,
    old_watch,
    old_rating,
    new_rating,
    change,
    verdict
FROM watchlogs.v_season_rating_changes;

COMMENT ON VIEW app.rewatch_seasons IS 'Season by season detail of a rewatch';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.genre_ratings                                           ║
-- ║  Average rating for each genre                               ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_genre_ratings                               ║
-- ║  ONE ROW PER   media type and genre                          ║
-- ║  SHOWS         number rated, average, lowest and highest     ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.genre_ratings AS
SELECT
    media_type,
    genre,
    total_rated,
    avg_rating,
    lowest,
    highest
FROM watchlogs.v_genre_ratings;

COMMENT ON VIEW app.genre_ratings IS 'Average rating for each genre';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.binge_patterns                                          ║
-- ║  Which days you start your binges                            ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_binge_patterns                              ║
-- ║  ONE ROW PER   day of the week                               ║
-- ║  SHOWS         binge count and share                         ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.binge_patterns AS
SELECT
    day_short,
    binge_count,
    share_pct
FROM watchlogs.v_binge_patterns;

COMMENT ON VIEW app.binge_patterns IS 'Which days you start your binges';

-- ╔══════════════════════════════════════════════════════════════╗
-- ║  app.lifetime_totals                                         ║
-- ║  Lifetime totals for movies and series                       ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  READS FROM    v_legacy_lifetime_wrapped                     ║
-- ║  ONE ROW PER   media type                                    ║
-- ║  SHOWS         unique titles, logs, rewatches and hours      ║
-- ╚══════════════════════════════════════════════════════════════╝

CREATE OR REPLACE VIEW app.lifetime_totals AS
SELECT
    media_type,
    unique_watch,
    total_logged,
    rewatches,
    hours
FROM watchlogs.v_legacy_lifetime_wrapped;

COMMENT ON VIEW app.lifetime_totals IS 'Lifetime totals for movies and series';