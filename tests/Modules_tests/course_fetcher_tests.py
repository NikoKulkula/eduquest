import logging

import pytest
import requests

from modules.course_fetcher import fetch_completed_courses

SHARE_ID = 'secret-share-id-123'
SHARE_LINK = f'https://opintopolku.fi/koski/opinnot/{SHARE_ID}'
API_URL = f'https://opintopolku.fi/koski/api/opinnot/{SHARE_ID}'

KOSKI_RESPONSE = {
    'opiskeluoikeudet': [{
        'suoritukset': [{
            'osasuoritukset': [
                {
                    'arviointi': [{'hyväksytty': True, 'päivä': '2026-04-28'}],
                    'koulutusmoduuli': {'nimi': {'fi': 'Private Course Name'}, 'laajuus': {'arvo': 3}},
                    'toimipiste': {'nimi': {'fi': 'Some University'}},
                },
                {   # not approved -> skipped
                    'arviointi': [{'hyväksytty': False, 'päivä': '2026-05-01'}],
                    'koulutusmoduuli': {'nimi': {'fi': 'Failed Course'}, 'laajuus': {'arvo': 5}},
                    'toimipiste': {'nimi': {'fi': 'Some University'}},
                },
            ],
        }],
    }],
}


def test_returns_only_approved_courses(requests_mock):
    requests_mock.get(API_URL, json=KOSKI_RESPONSE)
    courses = fetch_completed_courses(SHARE_LINK)
    assert courses == [{
        'course_name': 'Private Course Name',
        'institution': 'Some University',
        'credits': 3.0,
        'completion_date': '2026-04-28',
    }]


def test_does_not_log_share_link_or_course_details(requests_mock, caplog):
    requests_mock.get(API_URL, json=KOSKI_RESPONSE)
    with caplog.at_level(logging.DEBUG):
        fetch_completed_courses(SHARE_LINK)
    # Only our own log lines; the mock library logs the URL itself
    ours = ' | '.join(r.getMessage() for r in caplog.records if r.name.startswith('modules'))
    assert ours, 'expected at least one log line from course_fetcher'
    assert SHARE_ID not in ours
    assert 'Private Course Name' not in ours


def test_timeout_gives_clear_error(requests_mock):
    requests_mock.get(API_URL, exc=requests.exceptions.ReadTimeout)
    with pytest.raises(Exception, match='did not respond in time'):
        fetch_completed_courses(SHARE_LINK)


def test_uses_a_timeout(monkeypatch):
    seen = {}

    def fake_get(url, **kwargs):
        seen.update(kwargs)
        raise requests.exceptions.ConnectionError()

    monkeypatch.setattr(requests, 'get', fake_get)
    with pytest.raises(Exception):
        fetch_completed_courses(SHARE_LINK)
    assert seen.get('timeout')
