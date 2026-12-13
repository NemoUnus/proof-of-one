-- SPDX-License-Identifier: Apache-2.0
-- Review of v0.22, H1: the hash of an iPhone member's commitment. Run ONCE, after a Time Travel bookmark:
--   wrangler d1 time-travel info proof-of-one-enrol
--   wrangler d1 execute proof-of-one-enrol --remote --file reference/enrol-service/scripts/migrate-h1.sql
-- A second run fails on the ALTER and changes nothing. Members enrolled before it keep cmh empty,
-- so an enrolment of theirs without a backup is still left to the coordinator.
-- A coordinator who ever repairs a row by hand must set cmh to NULL in the same step (review L2).
ALTER TABLE members ADD COLUMN cmh TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS members_cmh ON members (cmh);
