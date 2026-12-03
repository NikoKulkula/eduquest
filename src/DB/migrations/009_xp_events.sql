-- XP ledger: every reward a user has earned, once per source_key (e.g. 'login:2026-12-03',
-- 'review:<course_key>', 'quest:2026-12-03:add_event'). The unique key stops the same reward
-- being granted twice. xp is 0 for bookkeeping rows like 'event_done:<day>:<event_id>'.
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
CREATE TABLE IF NOT EXISTS xp_events (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL,
    source_key TEXT NOT NULL,
    xp INTEGER NOT NULL CHECK (xp >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, source_key)
);
