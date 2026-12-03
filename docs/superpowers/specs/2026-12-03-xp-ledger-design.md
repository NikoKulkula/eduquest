# XP ledger, daily quests and achievements

## Why

Gamification should bring users back to EduQuest more often and get them to log what they do
(calendar events, receipts, course reviews). Today XP is derived only from earned ECTS in the
frontend (`characterStore.ts`), nothing is stored, and the three achievements are hardcoded.

## Goals

- Server-side XP ledger: every rewarded action is stored once, with its reason and time.
- Daily login reward and three daily quests drawn per user per day.
- Streak of active days.
- Achievements computed on the backend.
- Character page shows total XP, today's quests, streak and recent XP history.

## Non-goals

- No XP for asking the assistant questions.
- No budget-goal quest in the first version (it can only be judged after the day ends).
- Skill tree stays as it is.

## Anti-goals

- XP must not be farmable: creating and deleting the same thing again must not pay twice.
- Reviews give XP only for the user's own completed courses, once per course.

## Approaches

- **A. Event ledger (chosen):** `xp_events` table with a unique key per reward. The database
  guarantees each reward is granted once; streaks and history come straight from it.
- B. Derive XP from existing tables on the fly: less code, but daily quests and streaks still
  need per-day records and deleting rows would move XP. Rejected.
- C. Frontend/localStorage only: state is lost and trivially edited. Rejected.

## Design

### Data

Migration `009_xp_events.sql`:

```sql
CREATE TABLE IF NOT EXISTS xp_events (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source TEXT NOT NULL,        -- 'login', 'quest', 'quest_bonus', 'review'
    source_key TEXT NOT NULL,    -- e.g. 'login:2026-12-03', 'review:<course_key>'
    xp INTEGER NOT NULL CHECK (xp >= 0),  -- 0 for bookkeeping rows like 'event_done:<day>:<id>'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, source_key)
);
```

Grants use `INSERT ... ON CONFLICT DO NOTHING`; the unique key is the anti-farming guarantee.
Total XP = ECTS XP (20 per credit, still derived) + `SUM(xp)` from the ledger.

### Rewards

| Action | XP | Key |
|---|---|---|
| Daily login (first authenticated request of the day, or opening the character page) | 5 | `login:<date>` |
| Course review of a completed course | 30 | `review:<course_key>` |
| Each completed daily quest | per quest | `quest:<date>:<quest_id>` |
| All three quests done | 20 | `quest_bonus:<date>` |

Deleting a review or event never removes XP.

### Daily quests

Pool; three drawn per day, deterministically from `hash(user_id, date)`, so nothing is stored:

| id | Quest | XP |
|---|---|---|
| `add_event` | Add a calendar event | 10 |
| `complete_event` | Mark an event done | 15 |
| `complete_3_events` | Mark 3 events done | 25 |
| `add_receipt` | Add a receipt | 10 |
| `plan_tomorrow` | Add an event dated tomorrow | 15 |
| `write_review` | Write a course review (only drawn when the user has an unreviewed completed course) | 15 |

Quest progress is checked in the endpoints that perform the action (calendar create/update,
receipt create, review upsert). Assistant-created events go through `POST /calendar`, so they
count automatically. "Today" uses Europe/Helsinki.

### Streak

A day is active if it has at least one ledger row. Streak = consecutive active days ending today
(or yesterday, so it doesn't reset before the user has logged in today).

### Achievements

Computed on the backend from the ledger and existing tables; existing three kept, plus:
first receipt, 5 reviews, 50 logged events, 7-day streak, 30-day streak.

### API

- `GET /xp` → total XP, level inputs, streak, today's quests with done state, last 20 ledger rows,
  achievements.
- Endpoints that grant XP return the granted rewards so the frontend can show a toast.

### Frontend

`characterStore.ts` reads from `GET /xp` instead of computing XP itself; level curve and titles
stay. Character page gets a "Today" card (quests + streak) and an XP history list. New text goes
through i18n in both languages.

## Left to the builder

- Module layout (suggested `src/modules/xp.py` + `src/API/xp.py`), tests in `tests/`.
- Toast styling and exact placement of the new cards.
- Achievement icons.
