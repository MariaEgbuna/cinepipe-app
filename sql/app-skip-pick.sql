-- "Not this one" on Today's Pick: titles skipped today stay away until
-- tomorrow. Run on Supabase, after app-daily-pick.sql. It sets its own
-- permissions. Safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS app_private.skipped_pick (
    pick_date  DATE NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'series')),
    code       TEXT NOT NULL,
    PRIMARY KEY (pick_date, media_type, code)
);
ALTER TABLE app_private.skipped_pick ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.skipped_pick FROM PUBLIC, anon, authenticated;

-- What has been skipped today
CREATE OR REPLACE FUNCTION app.skipped_today()
RETURNS TABLE (media_type TEXT, code TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    RETURN QUERY
    SELECT s.media_type, s.code
      FROM app_private.skipped_pick AS s
     WHERE s.pick_date = app_private.lagos_today();
END;
$$;

-- Skips the title on screen. Today's saved pick is cleared only if it is
-- that title, so an out of date screen cannot clear a newer one.
CREATE OR REPLACE FUNCTION app.skip_daily_pick(p_media_type TEXT, p_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();

    INSERT INTO app_private.skipped_pick (pick_date, media_type, code)
    VALUES (app_private.lagos_today(), p_media_type, p_code)
    ON CONFLICT DO NOTHING;

    DELETE FROM app_private.daily_pick AS d
     WHERE d.pick_date = app_private.lagos_today()
       AND d.media_type = p_media_type
       AND d.code = p_code;

    -- earlier days are no longer needed
    DELETE FROM app_private.skipped_pick AS s
     WHERE s.pick_date < app_private.lagos_today();
END;
$$;

REVOKE ALL ON FUNCTION app.skipped_today() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.skip_daily_pick(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.skipped_today() TO authenticated;
GRANT EXECUTE ON FUNCTION app.skip_daily_pick(TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
