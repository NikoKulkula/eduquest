"""Progress API tests. The database loader is faked."""
import os

os.environ.setdefault('JWT_SECRET', 't' * 32)

from fastapi.testclient import TestClient  # noqa: E402

import API.courseplanAPI as api_module  # noqa: E402
import API.progress as progress_api  # noqa: E402
from API.auth import create_access_token  # noqa: E402

client = TestClient(api_module.app)


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


def test_returns_progress_for_the_logged_in_user_only(monkeypatch):
    asked = []

    async def fake_load(user_id):
        asked.append(user_id)
        return ({'class_id': 'TTK25SD', 'start_date': 'Syksy 2025', 'total_ects': 210, 'duration': 3.5},
                [{'course_id': 'A', 'name': 'Ohjelmointi 1', 'ects': '5', 'periods': [1], 'href': None}],
                [{'course_name': 'Ohjelmointi 1', 'credits': 5.0, 'completion_date': '2025-10-01'}],
                {'degree_credits': None, 'study_start': None})

    monkeypatch.setattr(progress_api.progress, 'load_progress_data', fake_load)
    r = client.get('/progress', headers=auth(7))
    assert r.status_code == 200
    assert asked == [7]
    body = r.json()
    assert body['earned_credits'] == 5 and body['total_credits'] == 210
    assert body['curriculum']['done_count'] == 1


def test_requires_login():
    assert client.get('/progress').status_code == 401


def test_database_error_gives_a_safe_message(monkeypatch):
    async def broken(user_id):
        raise RuntimeError('row data: Ohjelmointi 1, user 7')

    monkeypatch.setattr(progress_api.progress, 'load_progress_data', broken)
    r = client.get('/progress', headers=auth())
    assert r.status_code == 500
    assert 'Ohjelmointi' not in r.text


def test_degree_settings_fill_in_for_an_unknown_class(monkeypatch):
    saved = {}

    async def fake_save(user_id, credits, start):
        saved.update(user=user_id, credits=credits, start=start)

    async def fake_load(user_id):
        return ({'class_id': 'TTV22SAI'}, [],
                [{'course_name': 'x', 'credits': 170.0, 'completion_date': '2025-05-01'}],
                {'degree_credits': saved.get('credits'), 'study_start': saved.get('start')})

    monkeypatch.setattr(progress_api.progress, 'save_degree_settings', fake_save)
    monkeypatch.setattr(progress_api.progress, 'load_progress_data', fake_load)
    before = client.get('/progress', headers=auth(3)).json()
    assert before['total_credits'] is None and before['degree']['source'] is None
    assert before['degree']['suggested_start'] == '2022-08-01'     # read from the class code

    r = client.put('/progress/settings', json={'degree_credits': 240, 'study_start': '2022-08-01'}, headers=auth(3))
    assert r.status_code == 200
    assert saved['user'] == 3 and saved['credits'] == 240
    body = r.json()
    assert body['total_credits'] == 240 and body['remaining_credits'] == 70
    assert body['degree']['source'] == 'user'
    assert body['schedule']['planned_end'] == '2026-08-01'          # 240 credits = 4 years


def test_degree_settings_are_validated():
    for bad in ({'degree_credits': 30}, {'degree_credits': 1000}, {'study_start': '1980-01-01'}, {'study_start': 'soon'}):
        assert client.put('/progress/settings', json=bad, headers=auth()).status_code == 422
    assert client.put('/progress/settings', json={'degree_credits': 240}).status_code == 401
