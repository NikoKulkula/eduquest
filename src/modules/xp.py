"""
XP: ties the pure rules (xp_rules) to the ledger (xp_db).

overview() is what the character page shows; it also grants the daily login quest.
"""
import logging
from datetime import timedelta

from modules import xp_db
from modules.xp_rules import (
    DAILY_LOGIN, LOGIN_XP, QUESTS, XP_PER_CREDIT, achievements, draw_quests, level_of, streak, today,
)

logger = logging.getLogger(__name__)

QUEST_XP = {**QUESTS, DAILY_LOGIN: LOGIN_XP}


def quest_key(day, quest_id: str) -> str:
    return f'quest:{day.isoformat()}:{quest_id}'


async def overview(user_id: int) -> dict:
    day = today()
    await xp_db.grant(user_id, 'quest', quest_key(day, DAILY_LOGIN), LOGIN_XP)

    drawn = draw_quests(user_id, day, await xp_db.can_review(user_id))
    done = await xp_db.quests_done(user_id, day)
    stats = await xp_db.stats(user_id)
    ledger_xp = await xp_db.ledger_sum(user_id)
    days = await xp_db.active_days(user_id, day - timedelta(days=60))
    current_streak = streak(days, day)
    level = level_of(int(stats['credits'] * XP_PER_CREDIT) + ledger_xp)

    return {
        'ledger_xp': ledger_xp,
        'credits': stats['credits'],
        'streak': current_streak,
        'quests': [{'id': q, 'xp': QUEST_XP[q], 'done': q in done} for q in drawn],
        'bonus_done': 'bonus' in done,
        'recent': await xp_db.recent(user_id),
        'achievements': achievements({**stats, 'level': level, 'streak': current_streak}),
    }
