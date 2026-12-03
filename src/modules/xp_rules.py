"""
XP rules without a database: reward amounts, the daily quest draw, streaks and achievements.

Everything here is a pure function so it can be tested with plain values. xp_db.py stores
the rewards and xp.py ties the two together.
"""
import random
from datetime import date, datetime, timedelta
from typing import Optional
from zoneinfo import ZoneInfo

HELSINKI = ZoneInfo('Europe/Helsinki')

XP_PER_CREDIT = 20
LOGIN_XP = 5
DAILY_LOGIN = 'daily_login'  # always the first quest of the day, granted by GET /xp
REVIEW_XP = 30
QUEST_BONUS_XP = 20
QUESTS_PER_DAY = 3

# Daily quest pool: id -> XP
QUESTS: dict[str, int] = {
    'add_event': 10,
    'complete_event': 15,
    'complete_3_events': 25,
    'add_receipt': 10,
    'plan_tomorrow': 15,
    'write_review': 15,
}


def today(now: Optional[datetime] = None) -> date:
    """The current date in Finland; the day changes at Helsinki midnight, not UTC."""
    return (now or datetime.now(HELSINKI)).astimezone(HELSINKI).date()


def draw_quests(user_id: int, day: date, can_review: bool) -> list[str]:
    """The fixed daily login quest plus QUESTS_PER_DAY random ones.

    Seeded by user and day so a page reload doesn't reshuffle them.
    'write_review' is left out when the user has no completed course to review.
    """
    pool = [q for q in QUESTS if can_review or q != 'write_review']
    return [DAILY_LOGIN] + random.Random(f'{user_id}:{day.isoformat()}').sample(pool, QUESTS_PER_DAY)


def level_of(total_xp: int) -> int:
    """Same curve as characterStore.ts: 100 XP for level 2, each next level 1.5x more."""
    level, required = 1, 100
    while total_xp >= required:
        total_xp -= required
        level += 1
        required = int(100 * 1.5 ** (level - 1))
    return level


def streak(active_days: set[date], day: date) -> int:
    """Consecutive active days ending today, or yesterday when today has no activity yet."""
    current = day if day in active_days else day - timedelta(days=1)
    count = 0
    while current in active_days:
        count += 1
        current -= timedelta(days=1)
    return count


# id -> (stat name, threshold); level counts from the frontend curve, see xp.py
ACHIEVEMENTS: dict[str, tuple[str, float]] = {
    'first_steps': ('credits', 0.1),
    'knowledge_seeker': ('credits', 30),
    'master_student': ('level', 10),
    'first_receipt': ('receipts', 1),
    'five_reviews': ('reviews', 5),
    'fifty_events': ('events', 50),
    'streak_7': ('streak', 7),
    'streak_30': ('streak', 30),
}


def achievements(stats: dict) -> list[dict]:
    return [{'id': key, 'done': stats.get(stat, 0) >= threshold}
            for key, (stat, threshold) in ACHIEVEMENTS.items()]
