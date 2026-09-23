CREATE TABLE thread_workspaces (
  user_id TEXT PRIMARY KEY NOT NULL,
  body TEXT NOT NULL CHECK(json_valid(body)),
  revision INTEGER NOT NULL DEFAULT 0,
  sidebar_collapsed INTEGER NOT NULL DEFAULT 0,
  layout TEXT NOT NULL DEFAULT 'list' CHECK(layout IN ('list', 'board'))
);
CREATE TABLE thread_demo_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX thread_demo_sessions_expires ON thread_demo_sessions(expires_at);
