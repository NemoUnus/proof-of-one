-- Decision #83: the name key. Run once in the D1 console of the enrolment service's database,
-- before deploying the service version that uses it. Members enrolled before keep fn empty;
-- the person key may now be empty (interim iPhone path, Decision #82), which needs the
-- members table to be rebuilt (SQLite cannot drop NOT NULL in place).
-- APPLIED on 2 December 2026. Do not run it again: the first ALTER fails on a second run, and an
-- executor that went on past it would copy every name key as NULL (review of v0.19, A6).
ALTER TABLE sessions ADD COLUMN nB TEXT;
ALTER TABLE sessions ADD COLUMN nZ TEXT;
CREATE TABLE members_new (
  fp TEXT UNIQUE,
  fd TEXT NOT NULL UNIQUE,
  fn TEXT,
  issuer INTEGER NOT NULL,
  path INTEGER NOT NULL,
  created INTEGER NOT NULL,
  backup TEXT
);
INSERT INTO members_new (fp, fd, fn, issuer, path, created, backup) SELECT fp, fd, NULL, issuer, path, created, backup FROM members;
DROP TABLE members;
ALTER TABLE members_new RENAME TO members;
CREATE INDEX IF NOT EXISTS members_fn ON members (fn);
