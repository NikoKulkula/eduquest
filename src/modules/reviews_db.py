"""
Database functions for course reviews.

Reviews are anonymous to other students: queries that serve other users never
return user ids or names, only a `mine` flag for the requesting user's own review.
"""
from typing import Optional

from DB.connect import get_connect

# A tip reported by this many different students is hidden from everyone but its author
REPORT_HIDE_THRESHOLD = 3

REVIEW_COLUMNS = "id, course_name, difficulty, workload, tip, updated_at"

# Same normalisation as course_key_of() below, done in SQL for completed_courses
SQL_COURSE_KEY = "lower(regexp_replace(trim(course_name), '\\s+', ' ', 'g'))"


def course_key_of(name: str) -> str:
    """Matching key for a course name: case and extra spaces don't matter."""
    return ' '.join(name.split()).lower()


async def has_completed(user_id: int, course_key: str) -> bool:
    conn = await get_connect()
    try:
        return await conn.fetchval(
            f"SELECT EXISTS (SELECT 1 FROM completed_courses WHERE user_id = $1 AND {SQL_COURSE_KEY} = $2)",
            user_id, course_key,
        )
    finally:
        await conn.close()


async def list_mine(user_id: int) -> list[dict]:
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            f"SELECT {REVIEW_COLUMNS} FROM course_reviews WHERE user_id = $1 ORDER BY updated_at DESC",
            user_id,
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def upsert_review(user_id: int, course_name: str, course_key: str, review: dict) -> dict:
    """Creates the user's review of a course or replaces it. An edit clears earlier reports."""
    conn = await get_connect()
    try:
        async with conn.transaction():
            row = await conn.fetchrow(
                f"""
                INSERT INTO course_reviews (user_id, course_name, course_key, difficulty, workload, tip)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (user_id, course_key) DO UPDATE
                SET course_name = EXCLUDED.course_name, difficulty = EXCLUDED.difficulty,
                    workload = EXCLUDED.workload, tip = EXCLUDED.tip, updated_at = CURRENT_TIMESTAMP
                RETURNING {REVIEW_COLUMNS}
                """,
                user_id, course_name, course_key, review['difficulty'], review['workload'], review.get('tip'),
            )
            await conn.execute("DELETE FROM course_review_reports WHERE review_id = $1", row['id'])
            return dict(row)
    finally:
        await conn.close()


async def delete_review(user_id: int, review_id: int) -> bool:
    conn = await get_connect()
    try:
        result = await conn.execute(
            "DELETE FROM course_reviews WHERE id = $1 AND user_id = $2", review_id, user_id,
        )
        return result == 'DELETE 1'
    finally:
        await conn.close()


async def summaries() -> list[dict]:
    """Average ratings per course, for every course with at least one review."""
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            """
            SELECT course_key,
                   (array_agg(course_name ORDER BY updated_at DESC))[1] AS course_name,
                   count(*)::int AS count,
                   round(avg(difficulty), 1)::float AS difficulty,
                   round(avg(workload), 1)::float AS workload
            FROM course_reviews
            GROUP BY course_key
            ORDER BY course_key
            """
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def course_reviews(course_key: str, viewer_id: int, limit: int = 30) -> list[dict]:
    """
    Reviews of one course, newest first. Tips with too many reports are hidden,
    except from their author. No reviewer identity is returned.
    """
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            """
            SELECT r.id, r.difficulty, r.workload, r.updated_at,
                   (r.user_id = $2) AS mine,
                   EXISTS (SELECT 1 FROM course_review_reports x WHERE x.review_id = r.id AND x.user_id = $2) AS reported,
                   CASE WHEN r.user_id = $2 OR
                             (SELECT count(*) FROM course_review_reports x WHERE x.review_id = r.id) < $3
                        THEN r.tip END AS tip
            FROM course_reviews r
            WHERE r.course_key = $1
            ORDER BY r.updated_at DESC
            LIMIT $4
            """,
            course_key, viewer_id, REPORT_HIDE_THRESHOLD, limit,
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def report_review(user_id: int, review_id: int) -> Optional[str]:
    """
    Records a report. Returns None on success (also when already reported),
    'not_found' or 'own' otherwise.
    """
    conn = await get_connect()
    try:
        author = await conn.fetchval("SELECT user_id FROM course_reviews WHERE id = $1", review_id)
        if author is None:
            return 'not_found'
        if author == user_id:
            return 'own'
        await conn.execute(
            "INSERT INTO course_review_reports (review_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            review_id, user_id,
        )
        return None
    finally:
        await conn.close()
