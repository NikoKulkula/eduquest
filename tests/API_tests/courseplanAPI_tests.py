"""
API tests. The database and Ollama are replaced with fakes, so these run
without Docker (locally and in CI).
"""
import os
from datetime import datetime, timedelta, timezone

import asyncpg
import bcrypt
import jwt
import pytest
from fastapi.testclient import TestClient

TEST_SECRET = 't' * 32
os.environ['JWT_SECRET'] = TEST_SECRET

import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402

client = TestClient(api_module.app)


def auth_header(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


class FakeConn:
    """Minimal stand-in for an asyncpg connection used by /auth/login."""

    def __init__(self, user=None):
        self.user = user
        self.executed = []

    async def fetchrow(self, query, *args):
        return self.user

    async def execute(self, query, *args):
        self.executed.append(query)

    async def close(self):
        pass


def make_user(password):
    return {
        'id': 1,
        'name': 'Test',
        'email': 'test@example.com',
        'password_hash': bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode(),
        'class_id': 'TTK25SD',
        'course_link': None,
    }


# --- Courses -----------------------------------------------------------------

def test_get_classes(monkeypatch):
    async def fake_get_classes():
        return [{'class_id': 'TTK25SD', 'start_date': 'Syksy 2025', 'total_ects': 210, 'duration': 3.5}]

    monkeypatch.setattr(api_module, 'get_classes', fake_get_classes)
    response = client.get('/classes')
    assert response.status_code == 200
    assert response.json()[0]['class_id'] == 'TTK25SD'


# --- Auth --------------------------------------------------------------------

def test_register_stores_hash_not_password(monkeypatch):
    saved = {}

    async def fake_create_user(user_data):
        saved.update(user_data)
        return {'id': 1, 'name': user_data['name'], 'email': user_data['email'],
                'class_id': user_data['class_id']}

    monkeypatch.setattr(api_module, 'create_user', fake_create_user)
    response = client.post('/auth/register', json={
        'name': 'Test', 'email': 'test@example.com',
        'password': 'secret123', 'classId': 'TTK25SD',
    })
    assert response.status_code == 200
    body = response.json()
    assert body['user']['classId'] == 'TTK25SD'   # camelCase like login
    assert body['token']
    assert 'password' not in saved
    assert bcrypt.checkpw(b'secret123', saved['password_hash'].encode())


def test_login_success_does_not_return_hash(monkeypatch):
    conn = FakeConn(make_user('secret123'))

    async def fake_connect():
        return conn

    monkeypatch.setattr(api_module, 'get_connect', fake_connect)
    response = client.post('/auth/login', json={'email': 'test@example.com', 'password': 'secret123'})
    assert response.status_code == 200
    body = response.json()
    assert body['user']['email'] == 'test@example.com'
    assert 'password_hash' not in response.text

    # The token identifies the logged-in user
    payload = jwt.decode(body['token'], TEST_SECRET, algorithms=['HS256'])
    assert payload['sub'] == '1'


@pytest.mark.parametrize('user,password', [
    (make_user('secret123'), 'wrong'),   # wrong password
    (None, 'secret123'),                 # unknown email
])
def test_login_rejects_bad_credentials(monkeypatch, user, password):
    async def fake_connect():
        return FakeConn(user)

    monkeypatch.setattr(api_module, 'get_connect', fake_connect)
    response = client.post('/auth/login', json={'email': 'test@example.com', 'password': password})
    assert response.status_code == 401


# --- Authorization -----------------------------------------------------------

PROTECTED = [
    ('put', '/users/1', {'name': 'X', 'email': 'x@example.com'}),
    ('get', '/users/1/completed-courses', None),
]


def forged_token():
    return jwt.encode({'sub': '1'}, 'w' * 32, algorithm='HS256')


def expired_token():
    past = datetime.now(timezone.utc) - timedelta(hours=1)
    return jwt.encode({'sub': '1', 'exp': past}, TEST_SECRET, algorithm='HS256')


@pytest.mark.parametrize('method,url,body', PROTECTED)
@pytest.mark.parametrize('headers', [
    {},                                                   # no token
    {'Authorization': 'Bearer not-a-jwt'},                # garbage
    {'Authorization': f'Bearer {forged_token()}'},        # wrong signature
    {'Authorization': f'Bearer {expired_token()}'},       # expired
])
def test_protected_routes_require_valid_token(method, url, body, headers):
    response = client.request(method, url, json=body, headers=headers)
    assert response.status_code == 401


@pytest.mark.parametrize('method,url,body', PROTECTED[:2])
def test_users_cannot_touch_other_users(method, url, body):
    response = client.request(method, url, json=body, headers=auth_header(user_id=2))
    assert response.status_code == 403


def test_user_can_update_own_profile(monkeypatch):
    async def fake_update(user_id, data):
        return {'id': user_id, 'name': data['name'], 'email': data['email'], 'course_link': None}

    monkeypatch.setattr(api_module, 'update_user_profile', fake_update)
    response = client.put('/users/1', json={'name': 'New', 'email': 'x@example.com'},
                          headers=auth_header(user_id=1))
    assert response.status_code == 200
    assert response.json()['name'] == 'New'


# --- Registration errors -----------------------------------------------------

REGISTER_BODY = {'name': 'Test', 'email': 'test@example.com',
                 'password': 'secret123', 'classId': 'TTK25SD'}


@pytest.mark.parametrize('db_error,status,message', [
    (asyncpg.UniqueViolationError, 409, 'An account with this email already exists'),
    (asyncpg.CheckViolationError, 400, 'Invalid email address'),
    (RuntimeError, 500, 'Registration failed, please try again'),
])
def test_register_maps_db_errors_to_safe_messages(monkeypatch, db_error, status, message):
    async def failing_create_user(user_data):
        raise db_error('internal detail: users_class_id_fkey')

    monkeypatch.setattr(api_module, 'create_user', failing_create_user)
    response = client.post('/auth/register', json=REGISTER_BODY)
    assert response.status_code == status
    assert response.json()['detail'] == message
    assert 'users_class_id_fkey' not in response.text   # no DB internals leak out


def test_register_accepts_class_not_in_database_and_normalizes_it(monkeypatch):
    saved = {}

    async def fake_create_user(user_data):
        saved.update(user_data)
        return {'id': 1, 'name': 'Test', 'email': 'test@example.com', 'class_id': user_data['class_id']}

    monkeypatch.setattr(api_module, 'create_user', fake_create_user)
    response = client.post('/auth/register', json={**REGISTER_BODY, 'classId': ' ttv22sai '})
    assert response.status_code == 200
    assert saved['class_id'] == 'TTV22SAI'
    assert response.json()['user']['classId'] == 'TTV22SAI'


@pytest.mark.parametrize('class_id', ['', 'x', 'TTV 22', 'TTV22SAI;DROP', 'A' * 21])
def test_register_rejects_malformed_class_id(class_id):
    response = client.post('/auth/register', json={**REGISTER_BODY, 'classId': class_id})
    assert response.status_code == 422


def test_register_rejects_short_password():
    response = client.post('/auth/register', json={**REGISTER_BODY, 'password': '1'})
    assert response.status_code == 422


def test_token_from_a_slightly_ahead_clock_is_accepted(monkeypatch):
    # Docker Desktop's clock can jump: a fresh token may look issued a minute in the future
    future = datetime.now(timezone.utc) + timedelta(seconds=60)
    token = jwt.encode({'sub': '1', 'iat': future, 'exp': future + timedelta(hours=1)}, TEST_SECRET, algorithm='HS256')

    async def fake_update(user_id, data):
        return {'id': user_id, 'name': data['name'], 'email': data['email'], 'course_link': None}

    monkeypatch.setattr(api_module, 'update_user_profile', fake_update)
    response = client.put('/users/1', json={'name': 'X', 'email': 'x@example.com'},
                          headers={'Authorization': f'Bearer {token}'})
    assert response.status_code == 200


ROW_TEXT = 'Failing row contains (1, x@example.com, $2b$12$secrethash, https://opintopolku.fi/koski/opinnot/secret-code)'


@pytest.mark.parametrize('constraint, message', [
    ('valid_course_link', 'Invalid Opintopolku share link'),
    ('valid_email', 'Invalid email address'),
])
def test_profile_update_check_violation_gives_safe_message(monkeypatch, caplog, constraint, message):
    async def fake_update(user_id, data):
        err = asyncpg.CheckViolationError(f'new row for relation "users" violates check constraint "{constraint}" DETAIL: {ROW_TEXT}')
        err.constraint_name = constraint
        raise err

    monkeypatch.setattr(api_module, 'update_user_profile', fake_update)
    response = client.put('/users/1', json={'name': 'X', 'email': 'x@example.com'}, headers=auth_header(user_id=1))
    assert response.status_code == 400
    assert response.json()['detail'] == message
    # Neither the password hash nor the share link may reach the client or the logs
    for secret in ('secrethash', 'secret-code'):
        assert secret not in response.text
        assert secret not in caplog.text


def test_profile_update_duplicate_email(monkeypatch):
    async def fake_update(user_id, data):
        raise asyncpg.UniqueViolationError(ROW_TEXT)

    monkeypatch.setattr(api_module, 'update_user_profile', fake_update)
    response = client.put('/users/1', json={'name': 'X', 'email': 'taken@example.com'}, headers=auth_header(user_id=1))
    assert response.status_code == 409
    assert 'secrethash' not in response.text
