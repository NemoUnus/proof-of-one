-- SPDX-License-Identifier: Apache-2.0
-- Decision #85: a second lock of the member's backup. Run ONCE, after a Time Travel bookmark:
--   wrangler d1 time-travel info proof-of-one-enrol
--   wrangler d1 execute proof-of-one-enrol --remote --file reference/enrol-service/scripts/migrate-85.sql
-- A second run fails on the ALTER and changes nothing.
ALTER TABLE members ADD COLUMN backup2 TEXT;
