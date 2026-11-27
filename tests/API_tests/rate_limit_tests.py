import os

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.courseplanAPI as api_module  # noqa: E402
import API.rate_limit as rate_limit  # noqa: E402
from API.auth import create_access_token  # noqa: E402
from API.rate_limit import RateLimiter  # noqa: E402

client = TestClient(api_module.app)


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


@pytest.fixture
def clock(monkeypatch):
    fake = FakeClock()
    monkeypatch.setattr(rate_limit.time, 'monotonic', fake)
    return fake


def test_allows_up_to_limit_then_blocks(clock):
    limiter = RateLimiter(max_requests=3, window_seconds=60)
    for _ in range(3):
        limiter.hit('a')
    with pytest.raises(HTTPException) as exc:
        limiter.hit('a')
    assert exc.value.status_code == 429
    assert exc.value.headers['Retry-After'] == '61'


def test_window_slides(clock):
    limiter = RateLimiter(max_requests=2, window_seconds=60)
    limiter.hit('a')
    clock.now += 30
    limiter.hit('a')
    clock.now += 31          # first hit is now older than 60 s
    limiter.hit('a')         # allowed again
    with pytest.raises(HTTPException):
        limiter.hit('a')     # second and third hit still inside the window


def test_keys_are_independent(clock):
    limiter = RateLimiter(max_requests=1, window_seconds=60)
    limiter.hit('a')
    limiter.hit('b')         # other key, not blocked
    with pytest.raises(HTTPException):
        limiter.hit('a')


def test_login_is_rate_limited(monkeypatch):
    class NoUserConn:
        async def fetchrow(self, *args):
            return None

        async def close(self):
            pass

    async def fake_connect():
        return NoUserConn()

    monkeypatch.setattr(api_module, 'get_connect', fake_connect)
    monkeypatch.setattr(rate_limit.auth_limiter, 'max_requests', 3)

    body = {'email': 'test@example.com', 'password': 'wrong'}
    codes = [client.post('/auth/login', json=body).status_code for _ in range(4)]
    assert codes == [401, 401, 401, 429]


def test_ai_limit_is_per_user(monkeypatch):
    monkeypatch.setattr(rate_limit.ai_limiter, 'max_requests', 1)

    # Body is invalid on purpose (422): the limit is checked without calling Ollama
    def post(user_id):
        headers = {'Authorization': f'Bearer {create_access_token(user_id)}'}
        return client.post('/ai/chat', json={'message': ''}, headers=headers).status_code

    assert post(1) == 422
    assert post(1) == 429    # user 1 is over the limit
    assert post(2) == 422    # user 2 has its own counter
