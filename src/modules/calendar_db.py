"""
Database functions for the calendar.

Every query filters by user_id, so a user can never read or change
another user's events, even with a guessed event id.
"""
from datetime import date
from typing import Optional

from DB.connect import get_connect

EVENT_COLUMNS = "id, title, event_date, description, event_type, completed"


async def list_events(user_id: int, start: Optional[date] = None, end: Optional[date] = None) -> list[dict]:
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            f"""
            SELECT {EVENT_COLUMNS} FROM calendar_events
            WHERE user_id = $1
              AND ($2::date IS NULL OR event_date >= $2)
              AND ($3::date IS NULL OR event_date <= $3)
            ORDER BY event_date, id
            """,
            user_id, start, end,
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def create_event(user_id: int, event: dict) -> dict:
    conn = await get_connect()
    try:
        row = await conn.fetchrow(
            f"""
            INSERT INTO calendar_events (user_id, title, event_date, description, event_type, completed)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING {EVENT_COLUMNS}
            """,
            user_id, event['title'], event['event_date'], event.get('description'),
            event['event_type'], event.get('completed', False),
        )
        return dict(row)
    finally:
        await conn.close()


async def update_event(user_id: int, event_id: int, event: dict) -> Optional[dict]:
    """Returns None when the event doesn't exist or belongs to someone else."""
    conn = await get_connect()
    try:
        row = await conn.fetchrow(
            f"""
            UPDATE calendar_events
            SET title = $3, event_date = $4, description = $5, event_type = $6,
                completed = $7, updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND user_id = $2
            RETURNING {EVENT_COLUMNS}
            """,
            event_id, user_id, event['title'], event['event_date'], event.get('description'),
            event['event_type'], event.get('completed', False),
        )
        return dict(row) if row else None
    finally:
        await conn.close()


async def delete_event(user_id: int, event_id: int) -> bool:
    conn = await get_connect()
    try:
        result = await conn.execute(
            "DELETE FROM calendar_events WHERE id = $1 AND user_id = $2",
            event_id, user_id,
        )
        return result == 'DELETE 1'
    finally:
        await conn.close()
