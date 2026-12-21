CREATE TABLE plan_rooms (
 code text PRIMARY KEY CHECK (code ~ '^[a-f0-9]{32}$'),
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '48 hours'
);
CREATE INDEX plan_expiry ON plan_rooms(expires_at);
CREATE TABLE plan_members (
 room text REFERENCES plan_rooms ON DELETE CASCADE,
 member_key text NOT NULL CHECK (member_key ~ '^[a-f0-9]{32}$'),
 nickname text NOT NULL CHECK (length(nickname) BETWEEN 1 AND 24),
 budget integer NOT NULL CHECK (budget >= 0),
 area text NOT NULL CHECK(length(area)<=50),
 category text NOT NULL CHECK(category IN ('','food','cafe','movie','hangout')),
 vibe text NOT NULL CHECK(vibe IN ('','Quiet','Lively','Loud')),
 vote bigint REFERENCES venues,
 PRIMARY KEY(room,member_key)
);
