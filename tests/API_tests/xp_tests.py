"""XP API tests. The ledger database is faked in memory."""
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
        return sum(1 for (u, k) in rows if u == user_id and k.startswith(f'event_done:{day.isoformat()}:'))

    async def ledger_sum(user_id):
        return sum(v for (u, _), v in rows.items() if u == user_id)

    async def nothing(*_args, **_kwargs):
        return []

    async def no_days(*_args):
        return {DAY}

    async def stats(_user_id):
        return {'credits': 0.0, 'receipts': 0, 'reviews': 0, 'events': 0}

    async def can_review(_user_id):
        return True

    for name, fn in [('grant', grant), ('quests_done', quests_done), ('events_completed_on', events_completed_on),
                     ('ledger_sum', ledger_sum), ('recent', nothing), ('active_days', no_days),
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
    assert ledger == {(7, 'quest:2026-12-03:daily_login'): 5}
    assert body['ledger_xp'] == 5
    assert [q['id'] for q in body['quests']][0] == 'daily_login'
    assert body['quests'][0]['done'] is True and len(body['quests']) == 4
    assert body['streak'] == 1
