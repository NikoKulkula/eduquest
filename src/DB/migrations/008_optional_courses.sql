-- Curriculum courses the student chooses from (an elective module, "Valitaan yksi",
-- "Valitaan opintopisteitä: 15") rather than courses everyone takes. Graduation progress
-- counts them as elective credits instead of required courses.
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
ALTER TABLE courses ADD COLUMN IF NOT EXISTS optional BOOLEAN NOT NULL DEFAULT FALSE;
