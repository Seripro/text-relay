CREATE TABLE shares (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE CHECK(length(code) = 6 AND code NOT GLOB '*[^0-9]*'),
  token_hash TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL CHECK(length(CAST(content AS BLOB)) BETWEEN 1 AND 100000),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  one_time INTEGER NOT NULL CHECK(one_time IN (0, 1))
);
CREATE INDEX shares_expires_at ON shares(expires_at);
