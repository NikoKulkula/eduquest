"""Electives API tests. The Opintopolku catalogue and the review summaries are fakes."""
import os

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.electives as electives_module  # noqa: E402
import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402
from modules.moocfi import MoocError  # noqa: E402
from modules.opintopolku import OpintopolkuError  # noqa: E402

client = TestClient(api_module.app)


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


def course(n, name, credits, methods, enrolment_open=False, organiser='Turun yliopisto', fields=()):
    return {'oid': f'1.2.246.562.13.{n}', 'names': {'fi': name, 'en': name + ' EN'},
            'credits_min': credits, 'credits_max': credits, 'organisers': [organiser], 'towns': ['Turku'],
            'implementation_oids': [f'1.2.246.562.17.{n}'], 'methods': methods, 'enrolment_open': enrolment_open,
            'fields': list(fields)}


COURSES = [
    course(1, 'Tilastotiede (avoin yliopisto-opetus)', 5, ['online'], fields=['05']),
    course(2, 'Tekoälyn perusteet', 2, ['online', 'independent'], enrolment_open=True, fields=['06']),
    course(3, 'Johdatus filosofiaan', 2, ['distance'], fields=['02']),
    course(4, 'Ohjelmointi 1', 8, ['online', 'independent'], organiser='Jyväskylän yliopisto', fields=['06', '07']),
]


class FakeCatalogue:
    def __init__(self, courses=COURSES, error=None):
        self._courses, self._error = courses, error

    def courses(self):
        if self._error:
            raise self._error
        return self._courses, 1_800_000_000.0


class FakeReviews:
    course_key_of = staticmethod(lambda n: ' '.join(n.split()).lower())

    async def summaries(self):
        return [{'course_key': 'tilastotiede', 'course_name': 'Tilastotiede', 'count': 3, 'difficulty': 2.3, 'workload': 3.0}]


MOOC = [{**course(9, 'Ohjelmoinnin MOOC 2026', 5, ['online', 'independent'], enrolment_open=True,
                  organiser='University of Helsinki (mooc.fi)', fields=['06']),
         'oid': 'moocfi:ohjelmointi-26', 'source': 'moocfi', 'implementation_oids': [],
         'url': 'https://ohjelmointi-26.mooc.fi/', 'description': 'Opi Pythonia.', 'start_date': '2026-01-15', 'language': 'fi'}]


@pytest.fixture
def fakes(monkeypatch):
    # Both sources are faked: the tests never reach Opintopolku or mooc.fi
    monkeypatch.setattr(electives_module.opintopolku, 'catalogue', FakeCatalogue())
    monkeypatch.setattr(electives_module.moocfi, 'catalogue', FakeCatalogue(courses=[]))
    monkeypatch.setattr(electives_module, 'reviews_db', FakeReviews())


def names(response):
    return [i['name'] for i in response.json()['items']]


def test_quick_credits_puts_self_paced_short_courses_first(fakes):
    r = client.get('/electives', headers=auth())
    assert r.status_code == 200
    assert names(r)[0] == 'Tekoälyn perusteet'
    assert r.json()['total'] == 4
    assert {src['name'] for src in r.json()['sources']} == {'Opintopolku', 'mooc.fi'}


def test_filters(fakes):
    assert names(client.get('/electives', params={'method': 'distance'}, headers=auth())) == ['Johdatus filosofiaan']
    assert set(names(client.get('/electives', params={'credits': '1-3'}, headers=auth()))) == {'Tekoälyn perusteet', 'Johdatus filosofiaan'}
    assert names(client.get('/electives', params={'credits': '6+'}, headers=auth())) == ['Ohjelmointi 1']
    assert names(client.get('/electives', params={'enrolment_open': 'true'}, headers=auth())) == ['Tekoälyn perusteet']
    assert names(client.get('/electives', params={'q': 'jyväskylän'}, headers=auth())) == ['Ohjelmointi 1']
    both = client.get('/electives', params=[('method', 'distance'), ('method', 'independent')], headers=auth())
    assert set(names(both)) == {'Johdatus filosofiaan', 'Tekoälyn perusteet', 'Ohjelmointi 1'}


def test_sorting_and_paging(fakes):
    by_name = names(client.get('/electives', params={'sort': 'name'}, headers=auth()))
    assert by_name == sorted(by_name, key=str.lower)
    page2 = client.get('/electives', params={'sort': 'name', 'size': 2, 'page': 2}, headers=auth()).json()
    assert [i['name'] for i in page2['items']] == by_name[2:4]


def test_language_and_links(fakes):
    item = client.get('/electives', params={'lang': 'en', 'sort': 'name'}, headers=auth()).json()['items'][0]
    assert item['name'].endswith(' EN')
    assert item['url'] == f"https://opintopolku.fi/konfo/en/koulutus/{item['oid']}"


def test_attaches_student_ratings_by_name(fakes):
    items = client.get('/electives', params={'sort': 'name'}, headers=auth()).json()['items']
    rated = {i['name']: i['review'] for i in items}
    # '(avoin yliopisto-opetus)' is ignored when matching names
    assert rated['Tilastotiede (avoin yliopisto-opetus)']['difficulty'] == 2.3
    assert rated['Tekoälyn perusteet'] is None


def test_one_source_down_still_shows_the_other(monkeypatch, fakes):
    monkeypatch.setattr(electives_module.opintopolku, 'catalogue',
                        FakeCatalogue(error=OpintopolkuError('Opintopolku is not reachable right now, please try again later')))
    monkeypatch.setattr(electives_module.moocfi, 'catalogue', FakeCatalogue(courses=MOOC))
    r = client.get('/electives', headers=auth())
    assert r.status_code == 200
    assert names(r) == ['Ohjelmoinnin MOOC 2026']
    assert r.json()['unavailable'] == ['opintopolku']


def test_both_sources_down_gives_503(monkeypatch, fakes):
    monkeypatch.setattr(electives_module.opintopolku, 'catalogue', FakeCatalogue(error=OpintopolkuError('down')))
    monkeypatch.setattr(electives_module.moocfi, 'catalogue', FakeCatalogue(error=MoocError('down')))
    r = client.get('/electives', headers=auth())
    assert r.status_code == 503
    assert 'not available' in r.json()['detail']


def test_mooc_courses_and_source_filter(monkeypatch, fakes):
    monkeypatch.setattr(electives_module.moocfi, 'catalogue', FakeCatalogue(courses=MOOC))
    mooc_only = client.get('/electives', params={'source': 'moocfi'}, headers=auth()).json()
    assert [i['name'] for i in mooc_only['items']] == ['Ohjelmoinnin MOOC 2026']
    item = mooc_only['items'][0]
    assert item['source'] == 'moocfi' and item['url'] == 'https://ohjelmointi-26.mooc.fi/'
    assert item['description'] == 'Opi Pythonia.' and item['implementation_oid'] is None
    everything = client.get('/electives', headers=auth()).json()
    assert everything['total'] == len(COURSES) + 1
    assert client.get('/electives', params={'source': 'coursera'}, headers=auth()).status_code == 422


def test_validation(fakes):
    assert client.get('/electives', params={'method': 'teleport'}, headers=auth()).status_code == 422
    assert client.get('/electives', params={'size': 500}, headers=auth()).status_code == 422
    assert client.get('/electives/implementations/not-an-oid', headers=auth()).status_code == 422


def test_implementation_details(monkeypatch, fakes):
    monkeypatch.setattr(electives_module.opintopolku, 'implementation_details',
                        lambda oid, lang: {'oid': oid, 'start_date': '2026-08-01'})
    r = client.get('/electives/implementations/1.2.246.562.17.2', headers=auth())
    assert r.status_code == 200 and r.json()['start_date'] == '2026-08-01'


def test_requires_login(fakes):
    assert client.get('/electives').status_code == 401
    assert client.get('/electives/implementations/1.2.246.562.17.2').status_code == 401


def test_field_filter(fakes):
    ict = client.get('/electives', params={'field': '06'}, headers=auth())
    assert set(names(ict)) == {'Tekoälyn perusteet', 'Ohjelmointi 1'}
    assert all('06' in i['fields'] for i in ict.json()['items'])
    ict_or_science = client.get('/electives', params=[('field', '06'), ('field', '05')], headers=auth())
    assert set(names(ict_or_science)) == {'Tekoälyn perusteet', 'Ohjelmointi 1', 'Tilastotiede (avoin yliopisto-opetus)'}
    assert client.get('/electives', params={'field': 'xx'}, headers=auth()).status_code == 422


def test_fields_list(fakes):
    listed = client.get('/electives/fields', headers=auth()).json()
    assert {'code': '06', 'name': 'ICT'} in listed
