-- Budget: user's own daily spending goal (NULL = no goal set).
-- New databases get this from courseplan_schema.sql; run this once on older ones:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < src/DB/migrations/004_daily_budget_goal.sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_budget_goal NUMERIC(10, 2)
    CHECK (daily_budget_goal IS NULL OR daily_budget_goal >= 0);
