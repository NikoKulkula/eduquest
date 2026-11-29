"""mooc.fi course list tests. HTTP is mocked, so no network is needed."""
import pytest

from modules import moocfi
from modules.moocfi import MoocCatalogue, MoocError, normalise_course, parse_credits


def course(**overrides):
    base = {'slug': 'python-2026', 'name': 'Ohjelmoinnin MOOC 2026', 'ects': '5', 'status': 'Active',
            'language': 'fi', 'hidden': False, 'link': 'https://ohjelmointi-26.mooc.fi/',
            'description': 'Opi ohjelmoimaan Pythonilla.', 'start_date': '2026-01-15T00:00:00.000Z',
            'study_modules': [{'slug': 'programming'}]}
    return {**base, **overrides}


@pytest.mark.parametrize('ects, expected', [('2', (2, 2)), ('1-3', (1, 3)), ('5-14', (5, 14)), ('', (None, None)), (None, (None, None))])
def test_parse_credits(ects, expected):
    assert parse_credits(ects) == expected


def test_normalise_course():
    c = normalise_course(course())
    assert c['oid'] == 'moocfi:python-2026' and c['source'] == 'moocfi'
    assert c['credits_min'] == 5 and c['fields'] == ['06'] and c['enrolment_open'] is True
    assert c['url'] == 'https://ohjelmointi-26.mooc.fi/' and c['start_date'] == '2026-01-15'
    assert c['methods'] == ['online', 'independent']


@pytest.mark.parametrize('overrides', [
    {'status': 'Ended'}, {'hidden': True}, {'language': 'el'}, {'name': ''}, {'slug': None},
])
def test_skips_courses_that_should_not_be_shown(overrides):
    assert normalise_course(course(**overrides)) is None


def test_ict_by_keyword_and_not_for_other_topics():
    assert normalise_course(course(name='Introduction to the Internet of Things', study_modules=[]))['fields'] == ['06']
    assert normalise_course(course(name='Minä ja koirani', study_modules=[]))['fields'] == []


def test_upcoming_is_not_open_and_bad_links_fall_back_to_mooc_fi():
    c = normalise_course(course(status='Upcoming', link='javascript:alert(1)'))
    assert c['enrolment_open'] is False
    assert c['url'] == 'https://www.mooc.fi/en/courses/python-2026'


def test_fetch_courses_sends_one_request_with_public_fields_only(requests_mock):
    requests_mock.post(moocfi.API_URL, json={'data': {'courses': [course(), course(slug='old', status='Ended')]}})
    courses = moocfi.fetch_courses()
    assert [c['oid'] for c in courses] == ['moocfi:python-2026']
    assert requests_mock.call_count == 1
    query = requests_mock.request_history[0].json()['query']
    assert 'email' not in query and 'completions' not in query
    assert requests_mock.request_history[0].headers['User-Agent'].startswith('EduQuest')


def test_errors_become_safe_messages(requests_mock):
    requests_mock.post(moocfi.API_URL, status_code=502)
    with pytest.raises(MoocError, match='not available'):
        moocfi.fetch_courses()


def test_catalogue_fetches_at_most_once_a_day():
    calls, now = [], [1000.0]
    catalogue = MoocCatalogue(fetch=lambda: calls.append(1) or [normalise_course(course())],
                              clock=lambda: now[0], background=False)
    for _ in range(50):
        catalogue.courses()
    assert len(calls) == 1
    now[0] += moocfi.CACHE_SECONDS + 1
    catalogue.courses()
    assert len(calls) == 2
