-- Drops tables if exists
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS details CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS completed_courses CASCADE;
DROP TABLE IF EXISTS calendar_events CASCADE;
DROP TABLE IF EXISTS receipt_items CASCADE;
DROP TABLE IF EXISTS receipts CASCADE;
DROP TABLE IF EXISTS course_review_reports CASCADE;
DROP TABLE IF EXISTS course_reviews CASCADE;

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
    -- Chosen from an elective module rather than taken by everyone (see migrations/008)
    optional BOOLEAN NOT NULL DEFAULT FALSE,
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
    -- Budget: daily spending goal, NULL = not set (see migrations/004)
    daily_budget_goal NUMERIC(10, 2) CHECK (daily_budget_goal IS NULL OR daily_budget_goal >= 0),
    -- Graduation progress when the class isn't in EduQuest: degree size and start (see migrations/007)
    degree_credits SMALLINT CHECK (degree_credits IS NULL OR degree_credits BETWEEN 60 AND 400),
    study_start DATE,
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    -- Share link, optionally with a category part first (see migrations/005)
    CONSTRAINT valid_course_link CHECK (course_link IS NULL OR course_link ~ '^https://opintopolku\.fi/koski/opinnot/([a-zA-Z0-9_-]+/)?[a-zA-Z0-9_-]+$')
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

-- Budget: receipts and line items (see migrations/003)
CREATE TABLE IF NOT EXISTS receipts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    store_name TEXT NOT NULL,
    store_chain TEXT,
    location TEXT,
    purchase_date DATE NOT NULL,
    purchase_time TIME,
    total NUMERIC(10, 2),
    payment_method TEXT CHECK (payment_method IN ('card', 'cash', 'mobile', 'other')),
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ocr')),
    image_path TEXT,
    ocr_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS receipts_user_date_idx ON receipts (user_id, purchase_date);

CREATE TABLE IF NOT EXISTS receipt_items (
    id SERIAL PRIMARY KEY,
    receipt_id INTEGER NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    quantity NUMERIC(10, 3) NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'pcs' CHECK (unit IN ('pcs', 'kg', 'l')),
    unit_price NUMERIC(10, 2),
    line_total NUMERIC(10, 2) NOT NULL,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'Other',
    vat_rate NUMERIC(4, 1)
);

CREATE INDEX IF NOT EXISTS receipt_items_receipt_idx ON receipt_items (receipt_id);

-- Course reviews for completed courses (see migrations/006)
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

-- XP ledger: one row per earned reward (see migrations/009)
CREATE TABLE IF NOT EXISTS xp_events (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL,
    source_key TEXT NOT NULL,
    xp INTEGER NOT NULL CHECK (xp >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, source_key)
);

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