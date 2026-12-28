-- What visitors are meant to see: title details and my ratings.
-- No reviews, watch dates, statuses, progress or devices.
-- Run on Supabase only, after app-login.sql. Safe to run again. It only adds
-- views: your tables, watch logs and the other views are not changed.

BEGIN;

CREATE OR REPLACE VIEW app.guest_movies AS
SELECT
    movie_code,
    title,
    year_released,
    country,
    director,
    runtime_mins,
    genres,
    poster_path,
    synopsis,
    backdrop_path
FROM registry.movie_metadata;

CREATE OR REPLACE VIEW app.guest_series AS
SELECT
    series_code,
    title,
    year_released,
    country,
    genres,
    platform,
    total_seasons,
    status AS show_status,
    poster_path,
    synopsis,
    backdrop_path
FROM registry.series_metadata;

-- One row per rated movie or season: the latest rating, and the year it was
-- first rated (for the year choice in Rankings). Never the date itself.
CREATE OR REPLACE VIEW app.guest_ratings AS
WITH watches AS (
    SELECT
        'movie'::TEXT AS media_type,
        mm.movie_code::TEXT AS code,
        NULL::SMALLINT AS season_no,
        ml.log_id,
        COALESCE(ml.end_date, ml.start_date) AS watched_on,
        ml.rating,
        NULLIF(ml.score_verdict, 'N/A') AS score_verdict
    FROM watchlogs.movie_log AS ml
    INNER JOIN registry.movie_metadata AS mm ON mm.movie_id = ml.movie_id
    WHERE ml.rating IS NOT NULL

    UNION ALL

    SELECT
        'series'::TEXT,
        sm.series_code::TEXT,
        sl.season_no,
        sl.log_id,
        COALESCE(sl.end_date, sl.start_date),
        sl.rating,
        NULLIF(sl.score_verdict, 'N/A')
    FROM watchlogs.series_log AS sl
    INNER JOIN registry.series_metadata AS sm ON sm.series_id = sl.series_id
    WHERE sl.rating IS NOT NULL
)

SELECT DISTINCT ON (media_type, code, season_no)
    media_type,
    code,
    season_no,
    rating,
    score_verdict,
    EXTRACT(YEAR FROM MIN(watched_on) OVER (PARTITION BY media_type, code, season_no))::INTEGER AS year
FROM watches
ORDER BY media_type, code, season_no, watched_on DESC, log_id DESC;

REVOKE ALL ON app.guest_movies, app.guest_series, app.guest_ratings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON app.guest_movies, app.guest_series, app.guest_ratings TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
