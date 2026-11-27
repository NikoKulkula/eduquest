"""
Calendar API tests. calendar_db is replaced with an in-memory fake that
keeps the same ownership rule as the real SQL (user_id must match).
"""
import os

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.calendar as calendar_module  # noqa: E402
import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402

client = TestClient(api_module.app)
URL = '/calendar/events'


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


class FakeCalendarDB:
    def __init__(self):
        self.rows = {}
        self.next_id = 1

    async def list_events(self, user_id, start=None, end=None):
        return [
            {k: v for k, v in r.items() if k != 'user_id'}
            for r in self.rows.values()
            if r['user_id'] == user_id
            and (start is None or r['event_date'] >= start)
            and (end is None or r['event_date'] <= end)
        ]

    async def create_event(self, user_id, event):
        row = {'id': self.next_id, 'user_id': user_id, **event}
        self.rows[self.next_id] = row
        self.next_id += 1
        return {k: v for k, v in row.items() if k != 'user_id'}

    async def update_event(self, user_id, event_id, event):
        row = self.rows.get(event_id)
        if not row or row['user_id'] != user_id:
            return None
        row.update(event)
        return {k: v for k, v in row.items() if k != 'user_id'}

    async def delete_event(self, user_id, event_id):
        row = self.rows.get(event_id)
        if not row or row['user_id'] != user_id:
            return False
        del self.rows[event_id]
        return True


@pytest.fixture
def db(monkeypatch):
    fake = FakeCalendarDB()
    monkeypatch.setattr(calendar_module, 'calendar_db', fake)
    return fake


EVENT = {'title': 'Database exam', 'event_date': '2026-12-10', 'event_type': 'exam'}


def test_create_and_list(db):
    created = client.post(URL, json=EVENT, headers=auth())
    assert created.status_code == 201
    assert created.json() == {**EVENT, 'id': 1, 'description': None, 'completed': False}

    listed = client.get(URL, headers=auth())
    assert listed.status_code == 200
    assert [e['title'] for e in listed.json()] == ['Database exam']


def test_list_filters_by_date_range(db):
    for d in ['2026-11-30', '2026-12-10', '2027-01-05']:
        client.post(URL, json={**EVENT, 'event_date': d}, headers=auth())
    listed = client.get(URL, params={'start': '2026-12-01', 'end': '2026-12-31'}, headers=auth())
    assert [e['event_date'] for e in listed.json()] == ['2026-12-10']


def test_update_and_toggle_completed(db):
    client.post(URL, json=EVENT, headers=auth())
    updated = client.put(f'{URL}/1', json={**EVENT, 'completed': True}, headers=auth())
    assert updated.status_code == 200
    assert updated.json()['completed'] is True


def test_delete(db):
    client.post(URL, json=EVENT, headers=auth())
    assert client.delete(f'{URL}/1', headers=auth()).status_code == 204
    assert client.get(URL, headers=auth()).json() == []


def test_users_only_see_and_change_their_own_events(db):
    client.post(URL, json=EVENT, headers=auth(user_id=1))

    assert client.get(URL, headers=auth(user_id=2)).json() == []
    # 404, not 403: other users must not learn which ids exist
    assert client.put(f'{URL}/1', json=EVENT, headers=auth(user_id=2)).status_code == 404
    assert client.delete(f'{URL}/1', headers=auth(user_id=2)).status_code == 404
    assert len(db.rows) == 1


@pytest.mark.parametrize('method,url', [('get', URL), ('post', URL), ('put', f'{URL}/1'), ('delete', f'{URL}/1')])
def test_requires_login(db, method, url):
    assert client.request(method, url, json=EVENT).status_code == 401


@pytest.mark.parametrize('bad', [
    {**EVENT, 'title': ''},
    {**EVENT, 'event_date': 'not-a-date'},
    {**EVENT, 'event_type': 'party'},
    {'title': 'missing date'},
])
def test_validates_input(db, bad):
    assert client.post(URL, json=bad, headers=auth()).status_code == 422
