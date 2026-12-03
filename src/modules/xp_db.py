"""
Database functions for the XP ledger (xp_events).

grant() is the only writer. Its ON CONFLICT DO NOTHING on (user_id, source_key) is what
stops the same reward from being paid twice, however often an action is repeated.
"""
from datetime import date

from DB.connect import get_connect
from modules.reviews_db import SQL_COURSE_KEY

HELSINKI_DAY = "(created_at AT TIME ZONE 'Europe/Helsinki')::date"


async def grant(user_id: int, source: str, source_key: str, xp: int) -> bool:
    """True when the reward is new, False when it was already granted."""
    conn = await get_connect()
    try:
        row = await conn.fetchval(
            """
            INSERT INTO xp_events (user_id, source, source_key, xp) VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id, source_key) DO NOTHING
            RETURNING id
            """,
            user_id, source, source_key, xp,
        )
        return row is not None
    finally:
        await conn.close()


async def ledger_sum(user_id: int) -> int:
    conn = await get_connect()
    try:
        return await conn.fetchval(
            "SELECT COALESCE(SUM(xp), 0) FROM xp_events WHERE user_id = $1", user_id)
    finally:
        await conn.close()


async def recent(user_id: int, limit: int = 20) -> list[dict]:
    """Latest rewards that actually gave XP (bookkeeping rows are left out)."""
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            """
            SELECT source, source_key, xp, created_at FROM xp_events
            WHERE user_id = $1 AND xp > 0
            ORDER BY created_at DESC, id DESC LIMIT $2
            """,
            user_id, limit,
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def active_days(user_id: int, since: date) -> set[date]:
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            f"SELECT DISTINCT {HELSINKI_DAY} AS day FROM xp_events WHERE user_id = $1 AND {HELSINKI_DAY} >= $2",
            user_id, since,
        )
        return {r['day'] for r in rows}
    finally:
        await conn.close()


async def quests_done(user_id: int, day: date) -> set[str]:
    """Quest ids granted on this day, from keys 'quest:<day>:<id>'."""
    prefix = f'quest:{day.isoformat()}:'
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            "SELECT source_key FROM xp_events WHERE user_id = $1 AND source_key LIKE $2 || '%'",
            user_id, prefix,
        )
        return {r['source_key'][len(prefix):] for r in rows}
    finally:
        await conn.close()


async def events_completed_on(user_id: int, day: date) -> int:
    """Events first completed on this day ('event_done:<id>' rows, one per event ever)."""
    conn = await get_connect()
    try:
        return await conn.fetchval(
            f"SELECT COUNT(*) FROM xp_events WHERE user_id = $1 AND source = 'event_done' AND {HELSINKI_DAY} = $2",
            user_id, day,
        )
    finally:
        await conn.close()


async def stored_draw(user_id: int, day: date) -> list[str] | None:
    """The day's quests as first drawn ('draw:<day>:<id,id,...>'), or None before the first draw."""
    prefix = f'draw:{day.isoformat()}:'
    conn = await get_connect()
    try:
        key = await conn.fetchval(
            "SELECT source_key FROM xp_events WHERE user_id = $1 AND source_key LIKE $2 || '%' ORDER BY id LIMIT 1",
            user_id, prefix,
        )
        return key[len(prefix):].split(',') if key else None
    finally:
        await conn.close()


async def stats(user_id: int) -> dict:
    """Counts the achievements are judged on."""
    conn = await get_connect()
    try:
        row = await conn.fetchrow(
            """
            SELECT
              (SELECT COALESCE(SUM(credits), 0) FROM completed_courses WHERE user_id = $1) AS credits,
              (SELECT COUNT(*) FROM receipts WHERE user_id = $1) AS receipts,
              (SELECT COUNT(*) FROM course_reviews WHERE user_id = $1) AS reviews,
              (SELECT COUNT(*) FROM calendar_events WHERE user_id = $1) AS events
            """,
            user_id,
        )
        return {**dict(row), 'credits': float(row['credits'])}
    finally:
        await conn.close()


async def can_review(user_id: int, day: date) -> bool:
    """Whether the user had a completed course without a review when the day began.

    Reviews written today don't count, so writing one doesn't change today's quest draw.
    """
    conn = await get_connect()
    try:
        return await conn.fetchval(
            f"""
            SELECT EXISTS (
              SELECT 1 FROM completed_courses c
              WHERE c.user_id = $1 AND NOT EXISTS (
                SELECT 1 FROM course_reviews r
                WHERE r.user_id = $1 AND {HELSINKI_DAY.replace('created_at', 'r.created_at')} < $2
                  AND r.course_key = {SQL_COURSE_KEY.replace('course_name', 'c.course_name')}
              )
            )
            """,
            user_id, day,
        )
    finally:
        await conn.close()
