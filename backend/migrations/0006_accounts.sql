CREATE TABLE users (
 id bigserial PRIMARY KEY, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, verified boolean NOT NULL DEFAULT false
);
CREATE TABLE account_identities (
 provider text NOT NULL, subject text NOT NULL,
 user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY(provider,subject), UNIQUE(user_id,provider)
);
CREATE TABLE account_tokens (
 digest bytea PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
 purpose text NOT NULL CHECK(purpose IN ('verify','reset')),
 expires_at timestamptz NOT NULL, UNIQUE(user_id,purpose)
);
CREATE TABLE sessions (
 id bigserial PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
 digest bytea UNIQUE NOT NULL, expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE auth_rate_limits (
 bucket bytea PRIMARY KEY, hits int NOT NULL, expires_at timestamptz NOT NULL
);
