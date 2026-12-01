-- users.class_id is free text: a student can register before their class's
-- courses are in the database. Course data for the class is added later.
-- New databases get this from courseplan_schema.sql; the API applies it to older ones
-- when it starts (src/modules/migrations.py).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_class_id_fkey;
