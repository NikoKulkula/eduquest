# Database

PostgreSQL schema, migrations, connection code and seed data.

| File | Purpose |
|---|---|
| `courseplan_schema.sql` | The full schema. Docker runs it automatically when the database volume is created for the first time |
| `migrations/` | Changes for databases created with an older schema, numbered in the order they must be run |
| `connect.py` | Opens a connection with the `POSTGRES_*` settings from `.env` (no password default) |
| `seed_courseplans.json` | Example course plan data, loaded by `populate.sh` |

## Tables

```mermaid
erDiagram
    classes ||--o{ courses : "has"
    users ||--o{ completed_courses : "imported from Koski"
    users ||--o{ calendar_events : "owns"
    users ||--o{ receipts : "owns"
    receipts ||--|{ receipt_items : "contains"
    users ||--o{ course_reviews : "writes"
    course_reviews ||--o{ course_review_reports : "receives"
    users ||--o{ course_review_reports : "files"

    classes {
        text class_id PK
        text start_date
        int total_ects
        float duration
    }
    courses {
        text course_id PK
        text class_id PK, FK
        text name
        int_array periods
        text ects
        text href
        bool optional "chosen, not required"
    }
    details {
        text course_id PK
        text info
    }
    users {
        serial id PK
        text email UK
        text password_hash
        text name
        text class_id "free text"
        text course_link "Koski share link"
        numeric daily_budget_goal
        smallint degree_credits "when the class is unknown"
        date study_start
        timestamptz last_login
    }
    completed_courses {
        serial id PK
        int user_id FK
        text course_name
        text institution
        float credits
        text completion_date
    }
    calendar_events {
        serial id PK
        int user_id FK
        text title
        date event_date
        text event_type
        bool completed
    }
    receipts {
        serial id PK
        int user_id FK
        text store_name
        date purchase_date
        numeric total
        text payment_method
        text source "manual or ocr"
        text image_path
    }
    receipt_items {
        serial id PK
        int receipt_id FK
        int position
        text name
        numeric quantity
        text unit
        numeric line_total
        text category
    }
    course_reviews {
        serial id PK
        int user_id FK
        text course_name
        text course_key "normalised name"
        smallint difficulty "1-5"
        smallint workload "1-5"
        text tip
    }
    course_review_reports {
        int review_id PK, FK
        int user_id PK, FK
    }
```

| Table | Contents |
|---|---|
| `classes`, `courses`, `details` | Course plans per class: courses with their periods and credits, plus extra course information |
| `users` | Accounts. `class_id` is free text, so a student can sign up before their class's courses are in the database. Email and the Koski share link are checked with a pattern |
| `completed_courses` | Courses imported from the student's Koski records. Deleted and imported again whenever the student saves their profile |
| `calendar_events` | Personal deadlines, exams, assignments and notes |
| `receipts`, `receipt_items` | Budget tracker. Money is `NUMERIC(10,2)`, never a float. Receipt photos are stored outside the database; `image_path` holds only a random file id |
| `course_reviews` | Ratings of completed courses, one per student and course |
| `course_review_reports` | One report per student and review. A tip with three reports is hidden from other students |

Every user-owned table references `users` with `ON DELETE CASCADE`, so deleting an account
removes all of that user's data.

`course_reviews` points to a course by `course_key` (the name in lower case with single
spaces), not by a foreign key: `completed_courses` rows are re-created on every Koski import,
and the same course can appear in several class plans.

## Migrations

New databases get the current schema from `courseplan_schema.sql`. Databases created with an
older version are upgraded automatically: when the API starts, `src/modules/migrations.py` runs
every file in `migrations/` that isn't yet recorded in the `schema_migrations` table, in file-name
order. Each file runs in a transaction and is recorded only if it succeeds. If one fails, the API
does not start, and the log names the file. An advisory lock keeps two API processes from running
the same file at once. Set `DB_MIGRATE=0` to turn this off.

| File | Change |
|---|---|
| `001_users_class_id_free_text.sql` | `users.class_id` no longer has to exist in `classes` |
| `002_calendar_events.sql` | Calendar |
| `003_budget_receipts.sql` | Receipts and their items |
| `004_daily_budget_goal.sql` | Daily spending goal on `users` |
| `005_course_link_category.sql` | Koski share links with a category part |
| `006_course_reviews.sql` | Course reviews and reports |
| `007_degree_settings.sql` | Degree size and start of studies on `users`, for graduation progress |
| `008_optional_courses.sql` | `courses.optional`: courses chosen from an elective module |

To see what has been applied:

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT * FROM schema_migrations"'
```

### Adding a migration

1. Change `courseplan_schema.sql`, so new databases get the change.
2. Add the same change as the next numbered file, for example `007_something.sql`.
3. Write it so it can run more than once (`IF NOT EXISTS`, `IF EXISTS`). New databases
   already have the change from the schema and still run every file once. A test checks this
   for `CREATE TABLE`, `CREATE INDEX`, `ADD COLUMN` and `DROP CONSTRAINT`.
4. Restart the API (`docker compose restart fastapi`); the log shows `Applied database migration 007_something.sql`.
