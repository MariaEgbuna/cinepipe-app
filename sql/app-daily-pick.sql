-- Today's Pick, stored once per day so every device shows the same title.
-- Run on Supabase, after app-logging.sql (it uses require_owner and
-- lagos_today). It sets its own permissions. Safe to run again.

BEGIN;

-- One row per day. The primary key stops two picks for the same date.
-- It lives in the private schema, so the website cannot touch it directly.
CREATE TABLE IF NOT EXISTS app_private.daily_pick (
    pick_date  DATE PRIMARY KEY,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'series')),
    code       TEXT NOT NULL
);
ALTER TABLE app_private.daily_pick ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.daily_pick FROM PUBLIC, anon, authenticated;

-- Today's pick (if saved) and the picks from the 14 days before it
CREATE OR REPLACE FUNCTION app.recent_daily_picks()
RETURNS TABLE (pick_date DATE, media_type TEXT, code TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    -- anyone may read these, so visitors see the same pick as you
    SELECT d.pick_date, d.media_type, d.code
      FROM app_private.daily_pick AS d
     WHERE d.pick_date >= app_private.lagos_today() - 14
     ORDER BY d.pick_date;
$$;

-- Offers a title for today and returns whichever title is stored.
-- The first device wins. A stored title is only replaced if it has since
-- been removed from the library.
CREATE OR REPLACE FUNCTION app.save_daily_pick(p_media_type TEXT, p_code TEXT)
RETURNS TABLE (media_type TEXT, code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    INSERT INTO app_private.daily_pick AS d (pick_date, media_type, code)
    VALUES (app_private.lagos_today(), p_media_type, p_code)
    ON CONFLICT (pick_date) DO UPDATE
       SET media_type = EXCLUDED.media_type,
           code = EXCLUDED.code
     WHERE NOT EXISTS (
               SELECT 1 FROM registry.movie_metadata AS m
                WHERE d.media_type = 'movie' AND m.movie_code::TEXT = d.code
           )
       AND NOT EXISTS (
               SELECT 1 FROM registry.series_metadata AS s
                WHERE d.media_type = 'series' AND s.series_code::TEXT = d.code
           );

    RETURN QUERY
    SELECT d.media_type, d.code
      FROM app_private.daily_pick AS d
     WHERE d.pick_date = app_private.lagos_today();
END;
$$;

-- Anyone may read the picks. Signed-in users may call save, and
-- require_owner then allows only you
REVOKE ALL ON FUNCTION app.recent_daily_picks() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.save_daily_pick(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.recent_daily_picks() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION app.save_daily_pick(TEXT, TEXT) TO authenticated;

COMMIT;

-- Tell the Supabase API about the new functions
NOTIFY pgrst, 'reload schema';
