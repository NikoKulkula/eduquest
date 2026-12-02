"""CORS: browsers may call the API only from the app's own addresses."""
import os

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.courseplanAPI as api_module  # noqa: E402

client = TestClient(api_module.app)


def preflight(origin, method='POST', headers='authorization,content-type'):
    return client.options('/ai/chat', headers={
        'Origin': origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': headers,
    })


@pytest.mark.parametrize('origin', ['http://localhost', 'http://localhost:5173', 'http://127.0.0.1'])
def test_the_apps_own_addresses_are_allowed(origin):
    response = preflight(origin)
    assert response.status_code == 200
    assert response.headers['access-control-allow-origin'] == origin
    assert 'access-control-allow-credentials' not in response.headers   # the token is a header, not a cookie


@pytest.mark.parametrize('origin', ['https://evil.example', 'http://localhost:3000', 'null'])
def test_other_sites_are_refused(origin):
    response = preflight(origin)
    assert response.status_code == 400
    assert 'access-control-allow-origin' not in response.headers


def test_a_simple_request_from_another_site_gets_no_cors_header():
    # The browser then hides the answer from the other site's page
    response = client.get('/openapi.json', headers={'Origin': 'https://evil.example'})
    assert 'access-control-allow-origin' not in response.headers


def test_only_the_headers_the_app_uses_are_allowed():
    assert preflight('http://localhost', headers='x-custom').status_code == 400


def test_origins_come_from_the_environment(monkeypatch):
    monkeypatch.setenv('CORS_ORIGINS', ' https://eduquest.example.fi/ , http://localhost ')
    assert api_module.cors_origins() == ['https://eduquest.example.fi', 'http://localhost']
    monkeypatch.delenv('CORS_ORIGINS')
    assert 'http://localhost' in api_module.cors_origins()
    assert '*' not in api_module.cors_origins()
