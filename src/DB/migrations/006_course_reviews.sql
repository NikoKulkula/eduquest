-- Course reviews: students rate courses they have completed (checked against
-- completed_courses, which comes from Koski) and can leave a short tip.
-- Reviews point to a course by a normalised name (course_key = lower-case name with single
-- spaces), because completed_courses rows are re-created on every Koski import.
-- New databases get this from courseplan_schema.sql; run this once on older ones:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < src/DB/migrations/006_course_reviews.sql
CREATE TABLE IF NOT EXISTS course_reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_name TEXT NOT NULL,
    course_key TEXT NOT NULL,
    difficulty SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
    workload SMALLINT NOT NULL CHECK (workload BETWEEN 1 AND 5),
    tip TEXT CHECK (tip IS NULL OR char_length(tip) <= 500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, course_key)
);

CREATE INDEX IF NOT EXISTS course_reviews_course_idx ON course_reviews (course_key);

-- One report per user per review. A tip with enough reports is hidden from others.
CREATE TABLE IF NOT EXISTS course_review_reports (
    review_id INTEGER NOT NULL REFERENCES course_reviews(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (review_id, user_id)
);
