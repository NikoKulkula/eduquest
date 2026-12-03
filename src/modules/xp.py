"""
XP: ties the pure rules (xp_rules) to the ledger (xp_db).

overview() is what the character page shows; it also grants the daily login quest.
"""
import logging
from datetime import timedelta

from modules import xp_db
from modules.xp_rules import (
    DAILY_LOGIN, LOGIN_XP, QUEST_BONUS_XP, QUESTS, REVIEW_XP, XP_PER_CREDIT, achievements, draw_quests, level_of, streak, today,
)

logger = logging.getLogger(__name__)

QUEST_XP = {**QUESTS, DAILY_LOGIN: LOGIN_XP}


def quest_key(day, quest_id: str) -> str:
    return f'quest:{day.isoformat()}:{quest_id}'


async def todays_quests(user_id: int, day) -> list[str]:
    """Drawn once per day and stored, so later changes (a new course, a review) don't reshuffle them."""
    stored = await xp_db.stored_draw(user_id, day)
    if stored:
        return stored
    drawn = draw_quests(user_id, day, await xp_db.can_review(user_id, day))
    await xp_db.grant(user_id, 'draw', f"draw:{day.isoformat()}:{','.join(drawn)}", 0)
    return await xp_db.stored_draw(user_id, day) or drawn


async def _grant_bonus_if_all_done(user_id: int, day, drawn: list[str], granted: list[dict]) -> None:
    if set(drawn) <= await xp_db.quests_done(user_id, day):
        if await xp_db.grant(user_id, 'quest_bonus', quest_key(day, 'bonus'), QUEST_BONUS_XP):
            granted.append({'source_key': quest_key(day, 'bonus'), 'xp': QUEST_BONUS_XP})


async def overview(user_id: int) -> dict:
    day = today()
    drawn = await todays_quests(user_id, day)
    if await xp_db.grant(user_id, 'quest', quest_key(day, DAILY_LOGIN), LOGIN_XP):
        await _grant_bonus_if_all_done(user_id, day, drawn, [])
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


async def _grant_quest(user_id: int, day, quest_id: str, drawn: list[str], granted: list[dict]) -> None:
    if quest_id in drawn and await xp_db.grant(user_id, 'quest', quest_key(day, quest_id), QUEST_XP[quest_id]):
        granted.append({'source_key': quest_key(day, quest_id), 'xp': QUEST_XP[quest_id]})


async def on_action(user_id: int, action: str, **ctx) -> list[dict]:
    """Grants the XP an action earns. Never raises: a broken XP write must not fail the action.

    Actions: 'event_created' (event_date), 'event_completed' (event_id), 'receipt_created',
    'review_saved' (course_key). Returns the newly granted rewards.
    """
    try:
        day = today()
        drawn = await todays_quests(user_id, day)
        granted: list[dict] = []

        if action == 'event_created':
            await _grant_quest(user_id, day, 'add_event', drawn, granted)
            if ctx.get('event_date') == day + timedelta(days=1):
                await _grant_quest(user_id, day, 'plan_tomorrow', drawn, granted)
        elif action == 'event_completed':
            # 0-XP row, once per event ever: re-toggling or re-saving an old event pays nothing
            if not await xp_db.grant(user_id, 'event_done', f"event_done:{ctx['event_id']}", 0):
                return []
            await _grant_quest(user_id, day, 'complete_event', drawn, granted)
            if await xp_db.events_completed_on(user_id, day) >= 3:
                await _grant_quest(user_id, day, 'complete_3_events', drawn, granted)
        elif action == 'receipt_created':
            await _grant_quest(user_id, day, 'add_receipt', drawn, granted)
        elif action == 'review_saved':
            key = f"review:{ctx['course_key']}"
            # Only a course's first review pays; editing it later earns nothing
            if not await xp_db.grant(user_id, 'review', key, REVIEW_XP):
                return []
            granted.append({'source_key': key, 'xp': REVIEW_XP})
            await _grant_quest(user_id, day, 'write_review', drawn, granted)

        if granted:
            await _grant_bonus_if_all_done(user_id, day, drawn, granted)
        return granted
    except Exception:
        logger.exception("Granting XP for %s failed", action)
        return []
