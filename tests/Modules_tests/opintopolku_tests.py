"""Opintopolku client tests. HTTP is mocked with requests-mock, so no network is needed."""
import re

import pytest
import requests

from modules import opintopolku
from modules.opintopolku import CourseCatalogue, OpintopolkuError, normalise_hit

SEARCH = re.compile(r'https://opintopolku\.fi/konfo-backend/external/search/toteutukset-koulutuksittain.*')


def hit(n, credits=3.0):
    return {
        'oid': f'1.2.246.562.13.{n}',
        'nimi': {'fi': f'Kurssi {n}', 'en': f'Course {n}'},
        'opintojenLaajuusNumeroMin': credits, 'opintojenLaajuusNumeroMax': credits,
        'toteutukset': [{'toteutusOid': f'1.2.246.562.17.{n}', 'oppilaitosNimi': {'fi': 'Turun yliopisto'},
                         'kunnat': [{'nimi': {'fi': 'Turku'}}]}],
    }


def test_normalise_hit_picks_the_fields_we_show():
    course = normalise_hit(hit(1))
    assert course == {
        'oid': '1.2.246.562.13.1', 'names': {'fi': 'Kurssi 1', 'en': 'Course 1'},
        'credits_min': 3.0, 'credits_max': 3.0, 'organisers': ['Turun yliopisto'], 'towns': ['Turku'],
        'implementation_oids': ['1.2.246.562.17.1'],
    }


def test_normalise_hit_skips_broken_entries():
    assert normalise_hit({'nimi': {'fi': 'No oid'}}) is None
    assert normalise_hit({'oid': '1.2.246.562.13.1', 'nimi': {}}) is None


def test_fetch_list_follows_pages(requests_mock, monkeypatch):
    monkeypatch.setattr(opintopolku, 'PAGE_SIZE', 2)
    monkeypatch.setattr(opintopolku, 'PAUSE_SECONDS', 0)
    requests_mock.get(SEARCH, [
        {'json': {'total': 3, 'hits': [hit(1), hit(2)]}},
        {'json': {'total': 3, 'hits': [hit(3)]}},
    ])
    courses = opintopolku._fetch_list({'opetustapa': 'opetuspaikkakk_3'})
    assert [c['oid'] for c in courses] == ['1.2.246.562.13.1', '1.2.246.562.13.2', '1.2.246.562.13.3']
    assert requests_mock.call_count == 2
    assert requests_mock.request_history[0].qs['page'] == ['1']
    assert requests_mock.request_history[0].headers['User-Agent'].startswith('EduQuest')


def test_errors_become_safe_messages(requests_mock):
    requests_mock.get(SEARCH, status_code=500)
    with pytest.raises(OpintopolkuError, match='not available'):
        opintopolku._fetch_list({})
    requests_mock.get(SEARCH, exc=requests.exceptions.ConnectTimeout)
    with pytest.raises(OpintopolkuError, match='not reachable'):
        opintopolku._fetch_list({})


def test_catalogue_merges_methods_and_caches():
    calls = []

    def fake_fetch(params):
        calls.append(params)
        if params.get('hakukaynnissa'):
            return [normalise_hit(hit(1))]
        if 'koulutusala' in params:
            return {
                opintopolku.FIELD_CODE_PREFIX + '06': [normalise_hit(hit(1)), normalise_hit(hit(2))],
                opintopolku.FIELD_CODE_PREFIX + '05': [normalise_hit(hit(2))],
            }.get(params['koulutusala'], [])
        return {
            'opetuspaikkakk_3': [normalise_hit(hit(1)), normalise_hit(hit(2))],
            'opetuspaikkakk_2': [normalise_hit(hit(2))],
            'opetuspaikkakk_5': [normalise_hit(hit(1))],
        }[params['opetustapa']]

    now = [1000.0]
    catalogue = CourseCatalogue(fetch_list=fake_fetch, clock=lambda: now[0], background=False, pause=0)
    courses, _ = catalogue.courses()
    by_oid = {c['oid']: c for c in courses}
    assert by_oid['1.2.246.562.13.1']['methods'] == ['online', 'independent']
    assert by_oid['1.2.246.562.13.2']['methods'] == ['online', 'distance']
    assert by_oid['1.2.246.562.13.1']['enrolment_open'] is True
    assert by_oid['1.2.246.562.13.2']['enrolment_open'] is False
    assert by_oid['1.2.246.562.13.1']['fields'] == ['06']
    assert by_oid['1.2.246.562.13.2']['fields'] == ['06', '05']
    per_refresh = len(opintopolku.METHODS) + 1 + len(opintopolku.FIELDS)
    assert len(calls) == per_refresh

    catalogue.courses()                       # cached
    assert len(calls) == per_refresh
    now[0] += opintopolku.CACHE_SECONDS + 1   # expired
    catalogue.courses()
    assert len(calls) == 2 * per_refresh


def test_implementation_details(requests_mock):
    opintopolku._detail_cache.clear()
    requests_mock.get('https://opintopolku.fi/konfo-backend/external/toteutus/1.2.246.562.17.42', json={
        'nimi': {'fi': 'Tekoäly'}, 'hakuAuki': True, 'organisaatio': {'nimi': {'fi': 'Turun yliopisto'}},
        'metadata': {
            'kuvaus': {'fi': '<p>Kuvaus</p>'}, 'isAvoinKorkeakoulutus': True,
            'hakulomakeLinkki': {'fi': 'https://example.org/ilmoittaudu'},
            'opetus': {'koulutuksenAlkamiskausi': {'koulutuksenAlkamispaivamaara': '2026-08-01T00:00'},
                       'maksullisuusKuvaus': {'fi': 'Maksuton'}},
        },
    })
    details = opintopolku.implementation_details('1.2.246.562.17.42')
    assert details['open_university'] is True and details['enrolment_open'] is True
    assert details['start_date'] == '2026-08-01'
    assert details['enrolment_url'] == 'https://example.org/ilmoittaudu'
    assert details['price'] == 'Maksuton'
    opintopolku.implementation_details('1.2.246.562.17.42')
    assert requests_mock.call_count == 1      # cached


@pytest.mark.parametrize('bad', ['../../etc', '1.2.246.562.17.1/../x', 'http://evil', '1.2.3'])
def test_implementation_details_rejects_odd_ids(bad):
    with pytest.raises(ValueError):
        opintopolku.implementation_details(bad)


def test_expired_list_is_served_while_refreshing_in_background():
    import threading
    release = threading.Event()
    calls = []

    def slow_fetch(params):
        calls.append(params)
        if len(calls) > len(opintopolku.METHODS) + 1 + len(opintopolku.FIELDS):  # the second refresh waits
            release.wait(5)
        return [normalise_hit(hit(1))]

    now = [1000.0]
    catalogue = CourseCatalogue(fetch_list=slow_fetch, clock=lambda: now[0], pause=0)
    _, first = catalogue.courses()
    now[0] += opintopolku.CACHE_SECONDS + 1
    courses, fetched_at = catalogue.courses()     # returns at once with the old list
    assert fetched_at == first and len(courses) == 1
    release.set()


# --- Being kind to the source -----------------------------------------------------------

def counting_fetch(calls, fail=False):
    def fetch(params):
        calls.append(params)
        if fail:
            raise OpintopolkuError('Opintopolku is not available right now, please try again later')
        return [normalise_hit(hit(1))]
    return fetch


def test_restart_reuses_the_saved_list_instead_of_fetching(tmp_path):
    calls = []
    first = CourseCatalogue(fetch_list=counting_fetch(calls), background=False, pause=0, cache_dir=tmp_path)
    first.courses()
    fetched = len(calls)
    assert (tmp_path / 'opintopolku.json').exists()

    after_restart = CourseCatalogue(fetch_list=counting_fetch(calls), background=False, pause=0, cache_dir=tmp_path)
    courses, _ = after_restart.courses()
    assert len(courses) == 1
    assert len(calls) == fetched          # nothing fetched again
    after_restart.refresh_in_background()  # start-up warm-up: still fresh, so no thread, no requests
    assert len(calls) == fetched


def test_no_retry_storm_while_the_source_is_down():
    calls, now = [], [1000.0]
    catalogue = CourseCatalogue(fetch_list=counting_fetch(calls, fail=True), clock=lambda: now[0],
                                background=False, pause=0)
    for _ in range(20):                    # twenty students open the tab during an outage
        with pytest.raises(OpintopolkuError):
            catalogue.courses()
    assert len(calls) == 1                 # only the first one reached Opintopolku

    now[0] += opintopolku.RETRY_AFTER_SECONDS + 1
    with pytest.raises(OpintopolkuError):
        catalogue.courses()
    assert len(calls) == 2                 # tried again only after the wait


def test_refresh_pauses_between_requests(monkeypatch):
    sleeps = []
    monkeypatch.setattr(opintopolku.time, 'sleep', lambda s: sleeps.append(s))
    catalogue = CourseCatalogue(fetch_list=counting_fetch([]), background=False, pause=0.5)
    catalogue.courses()
    assert len(sleeps) >= len(opintopolku.METHODS) + len(opintopolku.FIELDS) - 1
    assert all(s == 0.5 for s in sleeps)


def test_detail_cache_is_bounded(requests_mock, monkeypatch):
    opintopolku._detail_cache.clear()
    monkeypatch.setattr(opintopolku, 'DETAIL_CACHE_MAX', 3)
    requests_mock.get(re.compile(r'.*/external/toteutus/.*'), json={'nimi': {'fi': 'x'}, 'metadata': {}})
    for n in range(5):
        opintopolku.implementation_details(f'1.2.246.562.17.{n}')
    assert len(opintopolku._detail_cache) == 3
    assert ('1.2.246.562.17.0', 'fi') not in opintopolku._detail_cache   # oldest dropped
