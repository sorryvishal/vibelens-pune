CREATE TABLE venues (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    category text NOT NULL CHECK (category IN ('cafe', 'food', 'movie', 'hangout')),
    area text NOT NULL CHECK (btrim(area) <> ''),
    address text,
    maps_url text,
    -- NULL means unknown. The user's round-trip fare stays in the browser.
    avg_spend_inr integer CHECK (avg_spend_inr >= 0),
    nearest_bus_stop text,
    source text NOT NULL CHECK (btrim(source) <> ''),
    last_checked_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION touch_venue_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := statement_timestamp();
    RETURN NEW;
END;
$$;

CREATE TRIGGER venues_before_update
BEFORE UPDATE ON venues
FOR EACH ROW EXECUTE FUNCTION touch_venue_updated_at();

CREATE TABLE observations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    venue_id bigint NOT NULL REFERENCES venues(id),
    observed_at timestamptz NOT NULL,
    crowd_level smallint NOT NULL CHECK (crowd_level BETWEEN 1 AND 5),
    actual_spend_inr integer CHECK (actual_spend_inr >= 0),
    note text CHECK (char_length(note) <= 280),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX venues_area_category_idx ON venues (area, category);
CREATE INDEX observations_venue_time_idx ON observations (venue_id, observed_at DESC);
