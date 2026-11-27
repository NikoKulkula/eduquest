"""
API tests. The database and Ollama are replaced with fakes, so these run
without Docker (locally and in CI).
"""
import bcrypt
import httpx
import pytest
from fastapi.testclient import TestClient

import API.courseplanAPI as api_module

client = TestClient(api_module.app)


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
    assert 'password' not in saved
    assert bcrypt.checkpw(b'secret123', saved['password_hash'].encode())


def test_login_success_does_not_return_hash(monkeypatch):
    conn = FakeConn(make_user('secret123'))

    async def fake_connect():
        return conn

    monkeypatch.setattr(api_module, 'get_connect', fake_connect)
    response = client.post('/auth/login', json={'email': 'test@example.com', 'password': 'secret123'})
    assert response.status_code == 200
    assert response.json()['user']['email'] == 'test@example.com'
    assert 'password_hash' not in response.text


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


# --- AI proxy ----------------------------------------------------------------

class FakeAsyncClient:
    """Replaces httpx.AsyncClient; records the request and returns a canned reply."""
    last_request = None
    error = None

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def post(self, url, json):
        FakeAsyncClient.last_request = {'url': url, 'json': json}
        if FakeAsyncClient.error:
            raise FakeAsyncClient.error
        return httpx.Response(200, json={'response': 'Hello student'},
                              request=httpx.Request('POST', url))


@pytest.fixture
def fake_ollama(monkeypatch):
    FakeAsyncClient.last_request = None
    FakeAsyncClient.error = None
    monkeypatch.setattr(api_module.httpx, 'AsyncClient', FakeAsyncClient)
    return FakeAsyncClient


def test_ai_chat_builds_prompt_on_server(fake_ollama):
    response = client.post('/ai/chat', json={
        'message': 'What next?',
        'completedCourses': [{'course_name': 'Python basics', 'credits': 5}],
    })
    assert response.status_code == 200
    assert response.json() == {'response': 'Hello student'}

    sent = fake_ollama.last_request
    assert sent['url'].endswith('/api/generate')
    assert sent['json']['model'] == api_module.OLLAMA_MODEL
    assert 'Python basics (5.0 ECTS)' in sent['json']['prompt']
    assert 'What next?' in sent['json']['prompt']


@pytest.mark.parametrize('body', [
    {'message': ''},
    {'message': 'x' * 2001},
    {'message': 'hi', 'model': 'something-else', 'completedCourses': 'not a list'},
])
def test_ai_chat_validates_input(fake_ollama, body):
    response = client.post('/ai/chat', json=body)
    assert response.status_code == 422
    assert fake_ollama.last_request is None


@pytest.mark.parametrize('error,status', [
    (httpx.ConnectError('down'), 502),
    (httpx.ReadTimeout('slow'), 504),
])
def test_ai_chat_reports_ollama_errors(fake_ollama, error, status):
    fake_ollama.error = error
    response = client.post('/ai/chat', json={'message': 'hi'})
    assert response.status_code == status
