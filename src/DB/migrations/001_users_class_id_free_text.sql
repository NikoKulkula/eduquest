-- users.class_id is free text: a student can register before their class's
-- courses are in the database. Course data for the class is added later.
-- New databases get this from courseplan_schema.sql; run this once on older ones:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < src/DB/migrations/001_users_class_id_free_text.sql
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_class_id_fkey;
