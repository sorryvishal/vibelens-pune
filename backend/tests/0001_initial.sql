\set ON_ERROR_STOP on
-- Rebuild in a disposable schema so tests never consume production IDs.
BEGIN;
CREATE SCHEMA vibelens_migration_test;
SET LOCAL search_path = vibelens_migration_test;
\ir ../migrations/0001_initial.sql

CREATE FUNCTION expect_error(command text, expected_state text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
    BEGIN
        EXECUTE command;
    EXCEPTION WHEN OTHERS THEN
        IF SQLSTATE <> expected_state THEN RAISE; END IF;
        RETURN;
    END;
    RAISE EXCEPTION 'Unexpectedly accepted: %', command;
END;
$$;

INSERT INTO venues (name, category, area, source, last_checked_at)
SELECT 'Fixture ' || category, category, 'Test area', 'Test fixture', now()
FROM unnest(ARRAY['cafe','food','movie','hangout']) AS t(category);

INSERT INTO observations (venue_id, observed_at, crowd_level, note)
VALUES (1, '2026-12-12 21:00+05:30', 5, repeat('क', 280));
INSERT INTO observations (venue_id, observed_at, crowd_level, actual_spend_inr)
VALUES (1, '2026-12-12 18:00+05:30', 1, 0);

DO $$
BEGIN
    IF (SELECT count(*) FROM venues WHERE avg_spend_inr IS NULL) <> 4
       OR (SELECT crowd_level FROM observations WHERE venue_id=1 ORDER BY observed_at DESC LIMIT 1) <> 5
       OR NOT EXISTS (SELECT FROM observations WHERE actual_spend_inr IS NULL AND created_at <> observed_at)
       OR NOT EXISTS (SELECT FROM observations WHERE note IS NULL AND actual_spend_inr=0)
    THEN RAISE EXCEPTION 'Observation ordering, timestamps or optional fields failed'; END IF;
    UPDATE venues SET avg_spend_inr=0, updated_at='2000-01-01' WHERE id=1;
    IF NOT EXISTS (SELECT FROM venues WHERE id=1 AND avg_spend_inr=0 AND updated_at >= created_at)
    THEN RAISE EXCEPTION 'Zero spend or update timestamp failed'; END IF;
    IF EXISTS (SELECT FROM information_schema.columns WHERE table_schema=current_schema()
               AND (column_name LIKE '%fare%' OR column_name IN ('noise_level','wifi_usable')))
    THEN RAISE EXCEPTION 'Excluded fields present'; END IF;
    IF to_regclass('venues_area_category_idx') IS NULL
       OR to_regclass('observations_venue_time_idx') IS NULL
    THEN RAISE EXCEPTION 'Missing indexes'; END IF;
END;
$$;

SELECT expect_error(command, expected) FROM (VALUES
    ('UPDATE venues SET avg_spend_inr=-1', '23514'),
    ('UPDATE venues SET category=''shop''', '23514'),
    ('UPDATE venues SET source=''''', '23514'),
    ('UPDATE venues SET last_checked_at=NULL', '23502'),
    ('UPDATE observations SET crowd_level=0', '23514'),
    ('UPDATE observations SET crowd_level=6', '23514'),
    ('UPDATE observations SET crowd_level=NULL', '23502'),
    ('UPDATE observations SET note=repeat(''x'',281)', '23514'),
    ('UPDATE observations SET actual_spend_inr=-1', '23514'),
    ('UPDATE observations SET venue_id=999', '23503'),
    ('INSERT INTO observations (venue_id,crowd_level) VALUES (1,3)', '23502')
) AS cases(command,expected);
ROLLBACK;
\echo Migration checks passed. Test schema rolled back.
