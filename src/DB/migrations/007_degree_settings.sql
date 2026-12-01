-- Graduation progress: the student's own degree size and start of studies, used when
-- their class isn't in the classes table (NULL = not set).
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
ALTER TABLE users ADD COLUMN IF NOT EXISTS degree_credits SMALLINT
    CHECK (degree_credits IS NULL OR degree_credits BETWEEN 60 AND 400);
ALTER TABLE users ADD COLUMN IF NOT EXISTS study_start DATE;
