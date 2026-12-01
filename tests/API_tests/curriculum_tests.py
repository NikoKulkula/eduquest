"""Curriculum upload API. The database is faked."""
import os
from pathlib import Path

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.courseplanAPI as api_module  # noqa: E402
import API.curriculum as curriculum_api  # noqa: E402
from API.auth import create_access_token  # noqa: E402

client = TestClient(api_module.app)
SAMPLE = (Path(__file__).parent.parent / 'webscraper_tests' / 'mock_data' / 'mock_courses_page.html').read_bytes()


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


@pytest.fixture
def db(monkeypatch):
    state = {'class': 'TTK25SP', 'saved': None}

    async def class_of(user_id):
        return state['class']

    async def save(parsed):
        state['saved'] = parsed

    monkeypatch.setattr(curriculum_api.curriculum_import, 'class_of', class_of)
    monkeypatch.setattr(curriculum_api.curriculum_import, 'save_curriculum', save)
    return state


def upload(content, user_id=1):
    return client.post('/curriculum/import', files={'file': ('page.html', content, 'text/html')}, headers=auth(user_id))


def test_imports_the_students_own_class(db):
    r = upload(SAMPLE)
    assert r.status_code == 200
    assert r.json() == {'class_id': 'TTK25SP', 'courses': 2, 'total_credits': 210, 'start': 'Syksy 2025'}
    assert db['saved']['class_id'] == 'TTK25SP'


def test_class_code_is_compared_without_case(db):
    db['class'] = 'ttk25sp'
    assert upload(SAMPLE).status_code == 200


def test_another_classs_curriculum_is_refused(db):
    db['class'] = 'TTV22SAI'
    r = upload(SAMPLE)
    assert r.status_code == 422 and 'another class' in r.json()['detail']
    assert db['saved'] is None


def test_other_files_are_refused(db):
    r = upload(b'<html>Tarkistetaan selainta</html>')
    assert r.status_code == 422 and 'browser check' in r.json()['detail']
    assert upload(b'\x89PNG not html').status_code == 422
    assert db['saved'] is None


def test_too_large(db, monkeypatch):
    monkeypatch.setattr(curriculum_api, 'MAX_BYTES', 100)
    assert upload(SAMPLE).status_code == 413


def test_requires_login_and_is_rate_limited(db):
    assert client.post('/curriculum/import', files={'file': ('p.html', SAMPLE, 'text/html')}).status_code == 401
    codes = [upload(SAMPLE, user_id=5).status_code for _ in range(11)]
    assert codes[:10] == [200] * 10 and codes[10] == 429



def test_imports_the_current_page_format(db):
    db['class'] = 'TTV22SAI'
    page = (Path(__file__).parent.parent / 'Modules_tests' / 'data' / 'kamk_curriculum_page.html').read_bytes()
    r = upload(page)
    assert r.status_code == 200
    assert r.json() == {'class_id': 'TTV22SAI', 'courses': 5, 'total_credits': 240, 'start': 'Syksy 2022'}
