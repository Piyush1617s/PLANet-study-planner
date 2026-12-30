BEGIN;
SELECT pg_advisory_xact_lock(27539201);
CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 name text NOT NULL,
 major text NOT NULL DEFAULT '',
 joined_at timestamptz NOT NULL DEFAULT now(),
 revision bigint NOT NULL DEFAULT 0,
 settings jsonb NOT NULL DEFAULT '{"defaultPomodoroDuration":25,"firstDayOfWeek":"Sunday","weeklyHours":12,"completionTarget":85,"reminderMinutes":30}'
);
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY,
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(account_id);
CREATE TABLE IF NOT EXISTS items (
 account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('tasks','categories','events','subjects','studySessions','notes')),
 id text NOT NULL DEFAULT gen_random_uuid()::text,
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,kind,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_category ON items(account_id,lower(data->>'name')) WHERE kind='categories';
COMMIT;
