-- One versioned snapshot keeps the saved list, fares and current plan atomic.
CREATE TABLE account_data (
 user_id bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 1, snapshot jsonb NOT NULL
);
-- Missing policy on an existing room preserves anonymous joining.
CREATE TABLE room_permissions (
 room text PRIMARY KEY REFERENCES plan_rooms ON DELETE CASCADE,
 view_code text UNIQUE NOT NULL DEFAULT replace(gen_random_uuid()::text,'-',''),
 access text NOT NULL CHECK(access IN ('view','join'))
);
