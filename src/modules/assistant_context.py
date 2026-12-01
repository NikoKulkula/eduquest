"""
What the AI assistant knows about the student, read from the database.

The assistant never takes these facts from the browser: they come from the
user's own records, identified by the JWT.
"""
from datetime import date, timedelta

from DB.connect import get_connect

UPCOMING_DAYS = 14
MAX_COMPLETED = 100
MAX_CURRICULUM = 60
MAX_EVENTS = 20


# Entries the assistant can suggest moving or deleting: recent past and the coming months
CHANGE_WINDOW_PAST = 14
CHANGE_WINDOW_FUTURE = 120
MAX_CHANGE_EVENTS = 40


async def load_calendar_events(user_id: int, today: date) -> list[dict]:
    """The student's own entries around today, nearest first, with ids for a change suggestion."""
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            """
            SELECT id, title, event_date, event_type FROM calendar_events
            WHERE user_id = $1 AND event_date BETWEEN $2 AND $3
            ORDER BY abs(event_date - $4::date), event_date LIMIT $5
            """,
            user_id, today - timedelta(days=CHANGE_WINDOW_PAST), today + timedelta(days=CHANGE_WINDOW_FUTURE),
            today, MAX_CHANGE_EVENTS,
        )
    finally:
        await conn.close()
    return [dict(r) for r in rows]


AGENDA_LOOKAHEAD = 60
MAX_AGENDA_EVENTS = 25


async def load_agenda(user_id: int, start: date, end: date) -> tuple[list[dict], dict | None]:
    """
    The student's entries from start to end (one more than MAX_AGENDA_EVENTS tells there are
    more), and the next unfinished one after end, within two months.
    """
    conn = await get_connect()
    try:
        entries = await conn.fetch(
            """
            SELECT title, event_date, event_type, completed FROM calendar_events
            WHERE user_id = $1 AND event_date BETWEEN $2 AND $3 ORDER BY event_date, title LIMIT $4
            """,
            user_id, start, end, MAX_AGENDA_EVENTS + 1,
        )
        following = await conn.fetchrow(
            """
            SELECT title, event_date, event_type, completed FROM calendar_events
            WHERE user_id = $1 AND NOT completed AND event_date > $2 AND event_date <= $3
            ORDER BY event_date, title LIMIT 1
            """,
            user_id, end, end + timedelta(days=AGENDA_LOOKAHEAD),
        )
    finally:
        await conn.close()
    return [dict(r) for r in entries], dict(following) if following else None


async def load_student_context(user_id: int, today: date | None = None) -> dict:
    today = today or date.today()
    conn = await get_connect()
    try:
        user = await conn.fetchrow("SELECT name, class_id FROM users WHERE id = $1", user_id)
        completed = await conn.fetch(
            """
            SELECT course_name, credits, institution, completion_date
            FROM completed_courses WHERE user_id = $1
            ORDER BY completion_date DESC LIMIT $2
            """,
            user_id, MAX_COMPLETED,
        )
        events = await conn.fetch(
            """
            SELECT title, event_date, event_type FROM calendar_events
            WHERE user_id = $1 AND NOT completed AND event_date BETWEEN $2 AND $3
            ORDER BY event_date LIMIT $4
            """,
            user_id, today, today + timedelta(days=UPCOMING_DAYS), MAX_EVENTS,
        )
        curriculum = []
        if user and user['class_id']:
            curriculum = await conn.fetch(
                """
                SELECT course_id, name, ects, periods FROM courses
                WHERE class_id = $1 ORDER BY periods[1] NULLS LAST, name LIMIT $2
                """,
                user['class_id'], MAX_CURRICULUM,
            )
    finally:
        await conn.close()

    return {
        'today': today,
        'name': user['name'] if user else None,
        'class_id': user['class_id'] if user else None,
        'completed': [dict(r) for r in completed],
        'events': [dict(r) for r in events],
        'curriculum': [dict(r) for r in curriculum],
    }
