CREATE TABLE public_checkins (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 venue_id bigint NOT NULL REFERENCES venues(id),
 reported_at timestamptz NOT NULL DEFAULT now(),
 seating text NOT NULL CHECK (seating IN ('Empty','Comfortable','Packed')),
 conversation text CHECK (conversation IN ('Quiet','Lively','Loud')),
 outdoor_quieter boolean,
 spend integer CHECK (spend >= 0)
);
CREATE INDEX public_checkins_time ON public_checkins (venue_id,reported_at DESC);
