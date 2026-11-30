-- Views for the Stats screen and Year in review.
-- Run in Supabase after the CinePipe files and app-reviews.sql.
-- Safe to run again. It does not change your tables or data.
-- Needs your views watchlogs.v_genre_ratings, v_binge_patterns
-- and v_legacy_lifetime_wrapped.
--
-- WARNING: readable with the public (anon) key until there is a login.
-- When you add the login, remove anon access from these views too.

BEGIN;

CREATE OR REPLACE VIEW app.genre_ratings AS
SELECT media_type, genre, total_rated, avg_rating, lowest, highest
FROM watchlogs.v_genre_ratings;

CREATE OR REPLACE VIEW app.binge_patterns AS
SELECT day_short, binge_count, share_pct
FROM watchlogs.v_binge_patterns;

CREATE OR REPLACE VIEW app.lifetime_totals AS
SELECT media_type, unique_watch, total_logged, rewatches, hours
FROM watchlogs.v_legacy_lifetime_wrapped;

-- Minutes for each finished watch, worked out the same way as your
-- lifetime view: movie runtime, or episodes x average episode length
CREATE OR REPLACE VIEW app.watch_minutes AS
SELECT 'movie'::TEXT AS media_type, ml.log_id, mm.runtime_mins::INTEGER AS minutes
FROM watchlogs.movie_log AS ml
INNER JOIN registry.movie_metadata AS mm ON mm.movie_id = ml.movie_id
WHERE ml.watch_status = 'Finished'
UNION ALL
SELECT 'series'::TEXT, sl.log_id, (sl.total_episodes * sm.avg_runtime)::INTEGER
FROM watchlogs.series_log AS sl
INNER JOIN registry.series_metadata AS sm ON sm.series_id = sl.series_id
WHERE sl.watch_status = 'Finished';

GRANT SELECT ON
    app.genre_ratings, app.binge_patterns, app.lifetime_totals, app.watch_minutes
TO anon, authenticated;

COMMIT;
