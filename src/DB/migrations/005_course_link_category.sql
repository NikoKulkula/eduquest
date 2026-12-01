-- Newer Koski share links have a category part before the share code, e.g.
--   https://opintopolku.fi/koski/opinnot/aktiiviset-ja-paattyneet-opinnot/<code>
-- The old check allowed only .../opinnot/<code>. The API uses the last part either way.
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
BEGIN;
ALTER TABLE users DROP CONSTRAINT IF EXISTS valid_course_link;
ALTER TABLE users ADD CONSTRAINT valid_course_link CHECK (
    course_link IS NULL
    OR course_link ~ '^https://opintopolku\.fi/koski/opinnot/([a-zA-Z0-9_-]+/)?[a-zA-Z0-9_-]+$'
);
COMMIT;
