-- ╔══════════════════════════════════════════════════════════════╗
-- ║  Lists                                                       ║
-- ║  My own lists of movies and series, such as Marvel           ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║  RUN ON        Supabase, after app-views.sql and             ║
-- ║                app-logging.sql (it uses require_owner), then ║
-- ║                run app-login.sql again. Safe to run again:   ║
-- ║                nothing is dropped or deleted.                ║
-- ║  TABLES        app_private.list and app_private.list_item    ║
-- ║                (the website cannot touch them directly)      ║
-- ║  VIEWS         app.lists and app.list_items, readable by     ║
-- ║                the owner only, after app-login.sql           ║
-- ║  FUNCTIONS     create, rename and delete a list, and add or  ║
-- ║                remove or move a title. Only the owner can    ║
-- ║                run them.                                     ║
-- ║  FAVORITES     One list called Favorites always exists. It   ║
-- ║                cannot be renamed or deleted.                 ║
-- ╚══════════════════════════════════════════════════════════════╝

BEGIN;

CREATE TABLE IF NOT EXISTS app_private.list (
    list_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         TEXT NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 60),
    is_favorites BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- one Favorites list, and no two lists with the same name
CREATE UNIQUE INDEX IF NOT EXISTS list_one_favorites
    ON app_private.list (is_favorites) WHERE is_favorites;
CREATE UNIQUE INDEX IF NOT EXISTS list_name_unique
    ON app_private.list (lower(btrim(name)));

-- A title is in a list once. position is its place in the list, from 1.
-- It points at the title by type and code, as Today's Pick does.
CREATE TABLE IF NOT EXISTS app_private.list_item (
    list_id    BIGINT NOT NULL REFERENCES app_private.list (list_id) ON DELETE CASCADE,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'series')),
    code       TEXT NOT NULL,
    position   INTEGER NOT NULL CHECK (position >= 1),
    added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (list_id, media_type, code)
);

ALTER TABLE app_private.list ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.list_item ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.list, app_private.list_item FROM PUBLIC, anon, authenticated;

-- The Favorites list, made once
INSERT INTO app_private.list (name, is_favorites)
SELECT 'Favorites', TRUE
WHERE NOT EXISTS (SELECT 1 FROM app_private.list WHERE is_favorites);

-- What the app reads. The favorites list comes first, then the rest by
-- name. A title that has been removed from the library is ignored by the app.
CREATE OR REPLACE VIEW app.lists AS
SELECT l.list_id, l.name, l.is_favorites, l.created_at
FROM app_private.list AS l
ORDER BY l.is_favorites DESC, lower(l.name);

CREATE OR REPLACE VIEW app.list_items AS
SELECT i.list_id, i.media_type, i.code, i.position
FROM app_private.list_item AS i
ORDER BY i.list_id, i.position;

COMMENT ON VIEW app.lists IS 'My lists, Favorites first';
COMMENT ON VIEW app.list_items IS 'The titles in each list, in order';

-- Makes a list and returns its id
CREATE OR REPLACE FUNCTION app.create_list(p_name TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_id BIGINT;
BEGIN
    PERFORM app_private.require_owner();
    IF COALESCE(btrim(p_name), '') = '' THEN
        RAISE EXCEPTION 'A list needs a name.';
    END IF;
    IF char_length(btrim(p_name)) > 60 THEN
        RAISE EXCEPTION 'Keep the name to 60 letters or fewer.';
    END IF;
    IF EXISTS (SELECT 1 FROM app_private.list WHERE lower(btrim(name)) = lower(btrim(p_name))) THEN
        RAISE EXCEPTION 'You already have a list with that name.';
    END IF;
    INSERT INTO app_private.list (name) VALUES (btrim(p_name)) RETURNING list_id INTO v_id;
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION app.rename_list(p_list_id BIGINT, p_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();
    IF COALESCE(btrim(p_name), '') = '' THEN
        RAISE EXCEPTION 'A list needs a name.';
    END IF;
    IF char_length(btrim(p_name)) > 60 THEN
        RAISE EXCEPTION 'Keep the name to 60 letters or fewer.';
    END IF;
    IF EXISTS (SELECT 1 FROM app_private.list WHERE list_id = p_list_id AND is_favorites) THEN
        RAISE EXCEPTION 'Favorites cannot be renamed.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM app_private.list
         WHERE lower(btrim(name)) = lower(btrim(p_name)) AND list_id <> p_list_id
    ) THEN
        RAISE EXCEPTION 'You already have a list with that name.';
    END IF;
    UPDATE app_private.list SET name = btrim(p_name) WHERE list_id = p_list_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That list does not exist.';
    END IF;
END;
$$;

-- Deletes a list and what is in it. The titles themselves are untouched.
CREATE OR REPLACE FUNCTION app.delete_list(p_list_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();
    IF EXISTS (SELECT 1 FROM app_private.list WHERE list_id = p_list_id AND is_favorites) THEN
        RAISE EXCEPTION 'Favorites cannot be deleted.';
    END IF;
    DELETE FROM app_private.list WHERE list_id = p_list_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That list does not exist.';
    END IF;
END;
$$;

-- Adds a title from the library at the end of a list. Adding it twice does
-- nothing.
CREATE OR REPLACE FUNCTION app.add_to_list(p_list_id BIGINT, p_media_type TEXT, p_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();
    IF p_media_type NOT IN ('movie', 'series') THEN
        RAISE EXCEPTION 'Type must be movie or series.';
    END IF;
    -- one at a time per list, so two quick taps cannot share a position
    PERFORM 1 FROM app_private.list WHERE list_id = p_list_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That list does not exist.';
    END IF;
    IF NOT (
        (p_media_type = 'movie' AND EXISTS (
            SELECT 1 FROM registry.movie_metadata AS m WHERE m.movie_code::TEXT = p_code))
        OR
        (p_media_type = 'series' AND EXISTS (
            SELECT 1 FROM registry.series_metadata AS s WHERE s.series_code::TEXT = p_code))
    ) THEN
        RAISE EXCEPTION 'That title is not in your library.';
    END IF;

    INSERT INTO app_private.list_item (list_id, media_type, code, position)
    SELECT p_list_id, p_media_type, p_code,
           COALESCE(MAX(i.position), 0) + 1
      FROM app_private.list_item AS i
     WHERE i.list_id = p_list_id
    ON CONFLICT DO NOTHING;
END;
$$;

-- Takes a title out of a list and closes the gap in the order
CREATE OR REPLACE FUNCTION app.remove_from_list(p_list_id BIGINT, p_media_type TEXT, p_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM app_private.require_owner();
    PERFORM 1 FROM app_private.list WHERE list_id = p_list_id FOR UPDATE;
    DELETE FROM app_private.list_item
     WHERE list_id = p_list_id AND media_type = p_media_type AND code = p_code;
    UPDATE app_private.list_item AS i
       SET position = r.n
      FROM (
          SELECT media_type, code,
                 row_number() OVER (ORDER BY position) AS n
            FROM app_private.list_item
           WHERE list_id = p_list_id
      ) AS r
     WHERE i.list_id = p_list_id
       AND i.media_type = r.media_type
       AND i.code = r.code
       AND i.position <> r.n;
END;
$$;

-- Moves a title to a new place in a list (1 is the top). The titles in
-- between shuffle along by one. A place past the end means the end.
CREATE OR REPLACE FUNCTION app.move_in_list(
    p_list_id BIGINT, p_media_type TEXT, p_code TEXT, p_new_position INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_old INTEGER;
    v_count INTEGER;
    v_new INTEGER;
BEGIN
    PERFORM app_private.require_owner();
    PERFORM 1 FROM app_private.list WHERE list_id = p_list_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That list does not exist.';
    END IF;
    SELECT position INTO v_old
      FROM app_private.list_item
     WHERE list_id = p_list_id AND media_type = p_media_type AND code = p_code;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'That title is not in this list.';
    END IF;
    SELECT COUNT(*) INTO v_count FROM app_private.list_item WHERE list_id = p_list_id;
    v_new := GREATEST(1, LEAST(COALESCE(p_new_position, 1), v_count));
    IF v_new = v_old THEN
        RETURN;
    END IF;
    IF v_new < v_old THEN
        UPDATE app_private.list_item
           SET position = position + 1
         WHERE list_id = p_list_id AND position >= v_new AND position < v_old;
    ELSE
        UPDATE app_private.list_item
           SET position = position - 1
         WHERE list_id = p_list_id AND position > v_old AND position <= v_new;
    END IF;
    UPDATE app_private.list_item
       SET position = v_new
     WHERE list_id = p_list_id AND media_type = p_media_type AND code = p_code;
END;
$$;

-- Signed-in users may call the functions, and require_owner then allows only
-- me. app-login.sql adds the owner check to the two views.
REVOKE ALL ON FUNCTION app.create_list(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.rename_list(BIGINT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.delete_list(BIGINT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.add_to_list(BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.remove_from_list(BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app.move_in_list(BIGINT, TEXT, TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app.create_list(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION app.rename_list(BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION app.delete_list(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION app.add_to_list(BIGINT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION app.remove_from_list(BIGINT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION app.move_in_list(BIGINT, TEXT, TEXT, INTEGER) TO authenticated;
GRANT SELECT ON app.lists, app.list_items TO authenticated;

COMMIT;

-- Tell the Supabase API about the new views and functions
NOTIFY pgrst, 'reload schema';
