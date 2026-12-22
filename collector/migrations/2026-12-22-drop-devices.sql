-- Drops what approving browsers by email needed: the read key alone opens the data now,
-- and only the portfolio Edge Function holds it. Run once per database, after deploying
-- the Worker that no longer reads these tables:
--   npx wrangler d1 execute portfolio-events --remote --file migrations/2026-12-22-drop-devices.sql
-- A database made from schema.sql after this date never had them.
DROP TABLE IF EXISTS devices;
DROP TABLE IF EXISTS device_emails;
