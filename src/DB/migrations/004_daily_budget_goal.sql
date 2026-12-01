-- Budget: user's own daily spending goal (NULL = no goal set).
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_budget_goal NUMERIC(10, 2)
    CHECK (daily_budget_goal IS NULL OR daily_budget_goal >= 0);
