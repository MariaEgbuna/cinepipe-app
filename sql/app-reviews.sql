-- app.watch_history: every logged watch, with rating and review.
-- Run in Supabase after the CinePipe files 6 and 7.
-- Safe to run again. It does not change your tables or data.
--
-- WARNING: like your other app views, this is readable with the public
-- (anon) key until there is a login. Keep the app on your own computer.
-- When you add the login, remove anon access from THIS view too.

CREATE OR REPLACE VIEW app.watch_history AS
SELECT
    'movie'::TEXT            AS media_type,
    mm.movie_code::TEXT      AS code,
    ml.log_id,
    NULL::SMALLINT           AS season_no,
    ml.start_date,
    ml.end_date,
    ml.watch_status,
    ml.is_rewatch,
    ml.rating,
    NULLIF(ml.score_verdict, 'N/A')               AS score_verdict,
    NULLIF(NULLIF(TRIM(ml.review), ''), 'TBA')    AS review,
    NULL::SMALLINT           AS episodes_watched,
    NULL::SMALLINT           AS total_episodes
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
    sl.total_episodes
FROM watchlogs.series_log AS sl
INNER JOIN registry.series_metadata AS sm ON sm.series_id = sl.series_id;

COMMENT ON VIEW app.watch_history IS 'Every logged watch, with rating and review';

GRANT SELECT ON app.watch_history TO anon, authenticated;
