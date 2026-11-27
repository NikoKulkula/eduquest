-- Drops tables if exists
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS details CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS completed_courses CASCADE;
DROP TABLE IF EXISTS calendar_events CASCADE;

CREATE TABLE classes (
    class_id TEXT PRIMARY KEY,
    start_date TEXT,
    total_ects INT,
    duration FLOAT
);

CREATE TABLE details(
    course_id TEXT PRIMARY KEY,
    info TEXT
);

CREATE TABLE courses (
    course_id TEXT,
    class_id TEXT REFERENCES classes(class_id) ON DELETE CASCADE,
    name TEXT,
    periods INT[],
    ects TEXT,
    href TEXT,
    CONSTRAINT courses_pkey PRIMARY KEY (course_id, class_id)
);

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    -- Free text on purpose: the class's courses may be added to the database later
    class_id TEXT NOT NULL,
    course_link TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP WITH TIME ZONE,
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT valid_course_link CHECK (course_link IS NULL OR course_link ~ '^https://opintopolku\.fi/koski/opinnot/[a-zA-Z0-9-]+$')
);

CREATE TABLE completed_courses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    course_name TEXT NOT NULL,
    institution TEXT,
    credits FLOAT,
    completion_date TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Calendar: users' own tasks and notes (see migrations/002)
CREATE TABLE IF NOT EXISTS calendar_events (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    event_date DATE NOT NULL,
    description TEXT,
    event_type TEXT NOT NULL DEFAULT 'other'
        CHECK (event_type IN ('deadline', 'exam', 'assignment', 'note', 'other')),
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS calendar_events_user_date_idx ON calendar_events (user_id, event_date);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update the updated_at column
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();