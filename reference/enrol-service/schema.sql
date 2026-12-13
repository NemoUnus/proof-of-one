-- SPDX-License-Identifier: Apache-2.0
-- The enrolment service's store (Cloudflare D1). Deleted after the pilot (Decision #57, point 5).
-- Per member only the three keyed fingerprints (Decisions #47, #83), the issuing state, the
-- path, the time and the member's encrypted backup (Decision #59), which only the member's
-- phone can open.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,          -- random, 128 bits
  created INTEGER NOT NULL,     -- unix seconds
  issuer INTEGER NOT NULL,      -- packed three-letter code
  challenge TEXT NOT NULL,
  pB TEXT, dB TEXT, pZ TEXT, dZ TEXT,
  nB TEXT, nZ TEXT,             -- the name key's point and answer (Decision #83)
  state INTEGER NOT NULL DEFAULT 0,  -- 0 new, 1 evaluated, 2 used
  fp TEXT                       -- the person key, once enrolled in this session (for /backup)
);
CREATE TABLE IF NOT EXISTS members (
  fp TEXT UNIQUE,               -- person key (none for the interim iPhone path, Decision #82)
  fd TEXT NOT NULL UNIQUE,      -- document key
  fn TEXT,                      -- name key (Decision #83); not unique: two people with different
                                -- person keys may share it
  issuer INTEGER NOT NULL,
  path INTEGER NOT NULL,
  created INTEGER NOT NULL,
  backup TEXT,                  -- the member's encrypted backup (Decision #59), first lock: the
                                -- password and the person key's OPRF value (Android only)
  backup2 TEXT,                 -- the same, second lock: the password and the document key's OPRF
                                -- value, so that either path can open it (Decision #85)
  cmh TEXT                      -- iPhone path: SHA-256 of the commitment the credential was made for,
                                -- so that an enrolment without its backup can be finished (H1);
                                -- cleared once the second lock is kept
);
CREATE INDEX IF NOT EXISTS members_fn ON members (fn);
CREATE UNIQUE INDEX IF NOT EXISTS members_cmh ON members (cmh);   -- one row per commitment (H1)
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,        -- "evaluations", "enrolments", "sessions:<day>"
  n INTEGER NOT NULL
);
-- The tree of checked signers (design §5): one leaf per document-signer key that the
-- service checked against a CSCA it holds. Public: leaf, suite, and the SHA-256
-- fingerprints of the DSC and of the CSCA (the certificates themselves are not republished).
CREATE TABLE IF NOT EXISTS signers (
  idx INTEGER PRIMARY KEY,      -- position in the tree, from 0
  leaf TEXT NOT NULL UNIQUE,
  suite INTEGER NOT NULL,
  dsc TEXT NOT NULL,            -- SHA-256 of the DSC certificate
  csca TEXT NOT NULL,           -- SHA-256 of the CSCA certificate that signed it
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS roots (
  root TEXT PRIMARY KEY,        -- every root the tree has had (signers are never removed)
  size INTEGER NOT NULL,
  created INTEGER NOT NULL
);
-- Upgrading a database made before Decision #59 (run once in the D1 console):
--   ALTER TABLE sessions ADD COLUMN fp TEXT;
--   ALTER TABLE members ADD COLUMN backup TEXT;
-- Upgrading a database made before Decision #83 (run once in the D1 console; members enrolled
-- before it keep fn empty): see scripts/migrate-83.sql.
