"""XP API tests. The ledger database is faked in memory."""
import asyncio
import os
from datetime import date

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402
from modules import xp  # noqa: E402

client = TestClient(api_module.app)
DAY = date(2026, 12, 3)


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


@pytest.fixture
def ledger(monkeypatch):
    """In-memory xp_events: {(user_id, source_key): xp}."""
    rows: dict = {}

    async def grant(user_id, source, source_key, amount):
        if (user_id, source_key) in rows:
            return False
        rows[(user_id, source_key)] = amount
        return True

    async def quests_done(user_id, day):
        prefix = f'quest:{day.isoformat()}:'
        return {k[len(prefix):] for (u, k) in rows if u == user_id and k.startswith(prefix)}

    async def events_completed_on(user_id, day):
        return sum(1 for (u, k) in rows if u == user_id and k.startswith('event_done:'))

    async def stored_draw(user_id, day):
        prefix = f'draw:{day.isoformat()}:'
        keys = [k for (u, k) in rows if u == user_id and k.startswith(prefix)]
        return keys[0][len(prefix):].split(',') if keys else None

    async def ledger_sum(user_id):
        return sum(v for (u, _), v in rows.items() if u == user_id)

    async def nothing(*_args, **_kwargs):
        return []

    async def no_days(*_args):
        return {DAY}

    async def stats(_user_id):
        return {'credits': 0.0, 'receipts': 0, 'reviews': 0, 'events': 0}

    async def can_review(_user_id, _day):
        return True

    for name, fn in [('grant', grant), ('quests_done', quests_done), ('events_completed_on', events_completed_on),
                     ('ledger_sum', ledger_sum), ('stored_draw', stored_draw), ('recent', nothing), ('active_days', no_days),
                     ('stats', stats), ('can_review', can_review)]:
        monkeypatch.setattr(xp.xp_db, name, fn)
    monkeypatch.setattr(xp, 'today', lambda: DAY)
    return rows


def test_requires_login():
    assert client.get('/xp').status_code == 401


def test_overview_grants_login_once(ledger):
    for _ in range(2):
        r = client.get('/xp', headers=auth(7))
        assert r.status_code == 200
    body = r.json()
    assert {k: v for k, v in ledger.items() if v} == {(7, 'quest:2026-12-03:daily_login'): 5}
    assert body['ledger_xp'] == 5
    assert [q['id'] for q in body['quests']][0] == 'daily_login'
    assert body['quests'][0]['done'] is True and len(body['quests']) == 4
    assert body['streak'] == 1


@pytest.fixture
def drawn(monkeypatch, ledger):
    """Today's quests are fixed so the tests know which actions pay."""
    quests = ['daily_login', 'add_event', 'complete_3_events', 'write_review']
    monkeypatch.setattr(xp, 'draw_quests', lambda *_: quests)
    return ledger


@pytest.fixture
def fake_calendar(monkeypatch):
    from modules import calendar_db

    async def create(user_id, event):
        return {**event, 'id': 1}

    async def update(user_id, event_id, event):
        return {**event, 'id': event_id}

    monkeypatch.setattr(calendar_db, 'create_event', create)
    monkeypatch.setattr(calendar_db, 'update_event', update)


EVENT = {'title': 'Tentti', 'event_date': '2026-12-10', 'event_type': 'exam'}


def test_event_created_twice_grants_quest_once(drawn, fake_calendar):
    for _ in range(2):
        assert client.post('/calendar/events', json=EVENT, headers=auth(7)).status_code == 201
    assert {k: v for k, v in drawn.items() if v} == {(7, 'quest:2026-12-03:add_event'): 10}


def test_complete_toggle_does_not_regrant(drawn, fake_calendar):
    for done in (True, False, True):
        client.put('/calendar/events/5', json={**EVENT, 'completed': done}, headers=auth(7))
    assert {k: v for k, v in drawn.items() if not k[1].startswith('draw:')} == {(7, 'event_done:5'): 0}


def test_three_completed_events_grant_quest(drawn, fake_calendar):
    for event_id in (1, 2, 3):
        client.put(f'/calendar/events/{event_id}', json={**EVENT, 'completed': True}, headers=auth(7))
    assert drawn[(7, 'quest:2026-12-03:complete_3_events')] == 25


def test_quest_not_drawn_today_pays_nothing(drawn, monkeypatch):
    from modules import budget_db

    async def create(user_id, data):
        return {'id': 1}

    monkeypatch.setattr(budget_db, 'create_receipt', create)
    assert asyncio.run(xp.on_action(7, 'receipt_created')) == []
    assert not any(v for v in drawn.values())


def test_xp_failure_does_not_break_calendar_create(monkeypatch, fake_calendar):
    async def broken(*_args):
        raise RuntimeError('database down')

    monkeypatch.setattr(xp.xp_db, 'can_review', broken)
    assert client.post('/calendar/events', json=EVENT, headers=auth(7)).status_code == 201


def test_review_grants_30_once(drawn):
    for _ in range(2):
        asyncio.run(xp.on_action(7, 'review_saved', course_key='ohjelmointi 1'))
    assert drawn[(7, 'review:ohjelmointi 1')] == 30
    assert drawn[(7, 'quest:2026-12-03:write_review')] == 15


def test_bonus_after_all_quests(drawn, fake_calendar):
    asyncio.run(xp.overview(7))  # daily login
    asyncio.run(xp.on_action(7, 'review_saved', course_key='a'))
    client.post('/calendar/events', json=EVENT, headers=auth(7))
    assert (7, 'quest:2026-12-03:bonus') not in drawn
    for event_id in (1, 2, 3):
        client.put(f'/calendar/events/{event_id}', json={**EVENT, 'completed': True}, headers=auth(7))
    assert drawn[(7, 'quest:2026-12-03:bonus')] == 20


def test_bonus_when_login_is_the_last_quest(drawn, fake_calendar):
    asyncio.run(xp.on_action(7, 'review_saved', course_key='a'))
    client.post('/calendar/events', json=EVENT, headers=auth(7))
    for event_id in (1, 2, 3):
        client.put(f'/calendar/events/{event_id}', json={**EVENT, 'completed': True}, headers=auth(7))
    assert (7, 'quest:2026-12-03:bonus') not in drawn
    client.get('/xp', headers=auth(7))
    assert drawn[(7, 'quest:2026-12-03:bonus')] == 20


def test_draw_is_frozen_for_the_day(ledger, monkeypatch):
    first = asyncio.run(xp.overview(7))['quests']

    async def flipped(_user_id, _day):
        return False

    monkeypatch.setattr(xp.xp_db, 'can_review', flipped)
    assert asyncio.run(xp.overview(7))['quests'] == first


def test_editing_old_review_does_not_pay_quest(drawn):
    drawn[(7, 'review:ohjelmointi 1')] = 30  # reviewed on an earlier day
    assert asyncio.run(xp.on_action(7, 'review_saved', course_key='ohjelmointi 1')) == []


def test_same_event_does_not_pay_again_next_day(drawn, fake_calendar, monkeypatch):
    for event_id in (1, 2, 3):
        client.put(f'/calendar/events/{event_id}', json={**EVENT, 'completed': True}, headers=auth(7))
    monkeypatch.setattr(xp, 'today', lambda: date(2026, 12, 4))
    for event_id in (1, 2, 3):
        client.put(f'/calendar/events/{event_id}', json={**EVENT, 'completed': True}, headers=auth(7))
    assert (7, 'quest:2026-12-04:complete_3_events') not in drawn
