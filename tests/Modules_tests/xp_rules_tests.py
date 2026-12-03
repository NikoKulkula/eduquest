"""XP rules: pure functions, no database."""
from datetime import date, datetime, timedelta, timezone

from modules.xp_rules import DAILY_LOGIN, QUESTS, achievements, draw_quests, streak, today


def test_draw_is_deterministic_and_distinct():
    a = draw_quests(7, date(2026, 12, 3), True)
    assert a == draw_quests(7, date(2026, 12, 3), True)
    assert a[0] == DAILY_LOGIN
    assert len(a) == 4 and len(set(a)) == 4 and set(a[1:]) <= set(QUESTS)


def test_draw_varies_by_day():
    days = {tuple(draw_quests(7, date(2026, 12, d), True)) for d in range(1, 15)}
    assert len(days) > 1


def test_no_review_quest_without_reviewable_course():
    for d in range(1, 29):
        assert 'write_review' not in draw_quests(7, date(2026, 2, d), False)


def test_today_uses_helsinki():
    utc = datetime(2026, 12, 2, 22, 30, tzinfo=timezone.utc)  # 00:30 in Helsinki
    assert today(utc) == date(2026, 12, 3)


def test_streak():
    d = date(2026, 12, 3)
    assert streak(set(), d) == 0
    assert streak({d, d - timedelta(1), d - timedelta(2)}, d) == 3
    assert streak({d - timedelta(1), d - timedelta(2)}, d) == 2  # today not yet active
    assert streak({d - timedelta(2)}, d) == 0


def test_achievements():
    got = {a['id']: a['done'] for a in achievements(
        {'credits': 30, 'level': 3, 'receipts': 1, 'reviews': 5, 'events': 49, 'streak': 7})}
    assert got == {'first_steps': True, 'knowledge_seeker': True, 'master_student': False,
                   'first_receipt': True, 'five_reviews': True, 'fifty_events': False,
                   'streak_7': True, 'streak_30': False}


def test_level_curve_matches_frontend():
    from modules.xp_rules import level_of
    assert level_of(0) == 1 and level_of(99) == 1 and level_of(100) == 2
    assert level_of(249) == 2 and level_of(250) == 3  # 100 + 150
