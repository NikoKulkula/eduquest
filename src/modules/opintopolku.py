"""
Higher-education courses from Opintopolku's open course offering API.

OPH publishes course offerings as open data and allows third-party services to
show them: https://opintopolku.fi/konfo/fi/sivu/opintopolku-fi-rajapinnat
No authentication is needed.

The search API has no credits filter and pages are capped at 200, so the full
lists of online, distance and independent-study courses are fetched and kept in
memory for CACHE_SECONDS. A refresh is about 40 requests every few hours instead
of one request per student search; filtering and sorting happen here.
Each course is tagged with its teaching methods, fields of education and enrolment status.
"""
import json
import logging
import os
import re
import threading
import time
from pathlib import Path
from typing import Optional

import requests

logger = logging.getLogger(__name__)

BASE_URL = 'https://opintopolku.fi/konfo-backend/external'
COURSE_PAGE_URL = 'https://opintopolku.fi/konfo/{lang}/koulutus/{oid}'
USER_AGENT = 'EduQuest/1.0 (student project; course search)'
TIMEOUT_SECONDS = 30
PAGE_SIZE = 200          # the API's maximum
MAX_PAGES = 20           # safety stop: 4000 courses per list
CACHE_SECONDS = 6 * 60 * 60
DETAIL_CACHE_SECONDS = 6 * 60 * 60
DETAIL_CACHE_MAX = 2000               # entries; the oldest are dropped first
PAUSE_SECONDS = 0.5                   # between requests during a refresh, so it is never a burst
RETRY_AFTER_SECONDS = 15 * 60         # after a failed refresh, wait this long before trying again
CACHE_DIR = os.getenv('CATALOGUE_CACHE_DIR')  # saved lists survive API restarts (see docker-compose.yml)

# Teaching methods (koodisto "opetuspaikkakk")
METHODS = {
    'online': 'opetuspaikkakk_3',       # Verkko-opetus
    'distance': 'opetuspaikkakk_2',     # Etäopetus
    'independent': 'opetuspaikkakk_5',  # Itsenäinen opiskelu
}
COURSE_TYPE = 'kk-opintojakso'          # a single university or UAS course, open university included

# Fields of education, level 1 (koodisto "kansallinenkoulutusluokitus2016koulutusalataso1").
# Search hits don't say which field a course belongs to, so each field's list is fetched once per refresh.
FIELD_CODE_PREFIX = 'kansallinenkoulutusluokitus2016koulutusalataso1_'
FIELDS = {
    '06': 'ICT',
    '07': 'Engineering',
    '05': 'Natural sciences',
    '04': 'Business, administration and law',
    '03': 'Social sciences',
    '02': 'Humanities and arts',
    '01': 'Education',
    '09': 'Health and welfare',
    '10': 'Services',
    '08': 'Agriculture and forestry',
    '00': 'General education',
    '99': 'Other',
}

OID_PATTERN = re.compile(r'^1\.2\.246\.562\.\d{1,3}\.\d{1,30}$')


class OpintopolkuError(Exception):
    """Opintopolku could not be reached or answered unexpectedly. The message is safe to show."""


def _get(path: str, params: Optional[dict] = None) -> dict:
    try:
        response = requests.get(f'{BASE_URL}{path}', params=params, timeout=TIMEOUT_SECONDS,
                                headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'})
    except requests.RequestException as e:
        logger.warning("Opintopolku request failed: %s", type(e).__name__)
        raise OpintopolkuError("Opintopolku is not reachable right now, please try again later")
    if response.status_code == 404:
        raise OpintopolkuError("Course not found in Opintopolku")
    if response.status_code != 200:
        logger.warning("Opintopolku answered HTTP %s for %s", response.status_code, path)
        raise OpintopolkuError("Opintopolku is not available right now, please try again later")
    try:
        return response.json()
    except ValueError:
        raise OpintopolkuError("Unexpected answer from Opintopolku")


def _text(value, lang: str = 'fi') -> str:
    """Picks a language from {'fi': ..., 'sv': ..., 'en': ...}, falling back to any non-empty one."""
    if isinstance(value, str):
        return value
    if not isinstance(value, dict):
        return ''
    for key in (lang, 'fi', 'en', 'sv'):
        if value.get(key):
            return value[key]
    return next((v for v in value.values() if v), '')


def normalise_hit(hit: dict) -> Optional[dict]:
    """One search hit -> the fields EduQuest shows. Returns None for hits without an oid or name."""
    oid = hit.get('oid')
    names = hit.get('nimi') or {}
    if not oid or not _text(names):
        return None
    toteutukset = hit.get('toteutukset') or []
    organisers = sorted({_text(t.get('oppilaitosNimi')) for t in toteutukset} - {''})
    towns = sorted({_text(k.get('nimi')) for t in toteutukset for k in (t.get('kunnat') or [])} - {''})
    credits_min = hit.get('opintojenLaajuusNumeroMin') or hit.get('opintojenLaajuusNumero')
    credits_max = hit.get('opintojenLaajuusNumeroMax') or credits_min
    return {
        'oid': oid,
        'names': {k: v for k, v in names.items() if v},
        'credits_min': float(credits_min) if credits_min is not None else None,
        'credits_max': float(credits_max) if credits_max is not None else None,
        'organisers': organisers,
        'towns': towns,
        'implementation_oids': [t['toteutusOid'] for t in toteutukset if t.get('toteutusOid')],
    }


def _fetch_list(extra: dict) -> list[dict]:
    """Every course matching the filters, page by page."""
    courses, page = [], 1
    while page <= MAX_PAGES:
        data = _get('/search/toteutukset-koulutuksittain', {
            'koulutustyyppi': COURSE_TYPE, 'size': PAGE_SIZE, 'page': page, 'lng': 'fi', **extra,
        })
        hits = data.get('hits') or []
        courses += [c for c in (normalise_hit(h) for h in hits) if c]
        if len(hits) < PAGE_SIZE or page * PAGE_SIZE >= (data.get('total') or 0):
            break
        page += 1
        time.sleep(PAUSE_SECONDS)
    return courses


class CourseCatalogue:
    """
    Cached course list, refreshed at most every `ttl` seconds.

    Kind to the source site:
    - one refresh at a time, and an expired list keeps being served while a new one loads
    - the list is saved to disk, so restarting the API reuses it instead of fetching again
    - after a failed refresh nothing is fetched for RETRY_AFTER_SECONDS, even if every
      request asks for the list (no retry storm while the site is down)
    - requests within a refresh are spaced out by PAUSE_SECONDS
    Subclasses only implement _load().
    """

    name = 'opintopolku'

    def __init__(self, fetch_list=_fetch_list, clock=time.time, background=True, ttl=CACHE_SECONDS,
                 cache_dir=CACHE_DIR, pause=PAUSE_SECONDS):
        self._fetch_list = fetch_list
        self._clock = clock
        self._ttl = ttl
        self._background = background
        self._pause = pause
        self._cache_file = Path(cache_dir) / f'{self.name}.json' if cache_dir else None
        self._lock = threading.Lock()          # one refresh at a time
        self._refreshing = threading.Event()   # set while a background refresh runs
        self._courses: list[dict] = []
        self._fetched_at: Optional[float] = None
        self._failed_at: Optional[float] = None
        self._last_error: Optional[Exception] = None
        self._loaded_from_disk = False

    # --- public ---------------------------------------------------------------

    def courses(self) -> tuple[list[dict], float]:
        """The cached list. Only the very first call (no saved list) waits for the source."""
        self._load_from_disk_once()
        if self._fetched_at is not None and self._clock() - self._fetched_at > self._ttl:
            if self._background:
                self.refresh_in_background()
            elif not self._backing_off():
                with self._lock:
                    self._refresh()
        if self._fetched_at is None:
            with self._lock:
                if self._fetched_at is None:   # another request may have filled it meanwhile
                    if self._backing_off():
                        raise self._last_error
                    self._refresh()
        return self._courses, self._fetched_at

    def refresh_in_background(self) -> None:
        self._load_from_disk_once()
        if self._refreshing.is_set() or self._backing_off():
            return
        if self._fetched_at is not None and self._clock() - self._fetched_at <= self._ttl:
            return  # still fresh (e.g. loaded from disk at start-up)
        self._refreshing.set()

        def run():
            try:
                with self._lock:
                    self._refresh()
            except Exception as e:  # keep serving the previous list; _refresh noted the failure
                logger.warning("Background %s refresh failed: %s", self.name, type(e).__name__)
            finally:
                self._refreshing.clear()

        threading.Thread(target=run, name=f'{self.name}-refresh', daemon=True).start()

    def clear(self) -> None:
        with self._lock:
            self._courses, self._fetched_at, self._failed_at = [], None, None

    # --- internals ------------------------------------------------------------

    def _backing_off(self) -> bool:
        return self._failed_at is not None and self._clock() - self._failed_at < RETRY_AFTER_SECONDS

    def _refresh(self) -> None:
        try:
            courses = self._load()
        except Exception as e:
            self._failed_at, self._last_error = self._clock(), e
            raise
        self._courses, self._fetched_at, self._failed_at = courses, self._clock(), None
        self._save_to_disk()
        logger.info("%s course list refreshed: %s courses", self.name, len(courses))

    def _sleep(self) -> None:
        if self._pause:
            time.sleep(self._pause)

    def _load(self) -> list[dict]:
        merged: dict[str, dict] = {}
        for method, code in METHODS.items():
            for course in self._fetch_list({'opetustapa': code}):
                entry = merged.setdefault(course['oid'], {**course, 'methods': [], 'enrolment_open': False})
                entry['methods'].append(method)
            self._sleep()
        all_methods = ','.join(METHODS.values())
        open_now = {c['oid'] for c in self._fetch_list({'opetustapa': all_methods, 'hakukaynnissa': 'true'})}
        fields_of: dict[str, list[str]] = {}
        for field in FIELDS:
            self._sleep()
            for course in self._fetch_list({'opetustapa': all_methods, 'koulutusala': FIELD_CODE_PREFIX + field}):
                fields_of.setdefault(course['oid'], []).append(field)
        for oid, entry in merged.items():
            entry['source'] = 'opintopolku'
            entry['enrolment_open'] = oid in open_now
            entry['fields'] = fields_of.get(oid, [])
        return list(merged.values())

    def _save_to_disk(self) -> None:
        if not self._cache_file:
            return
        try:
            self._cache_file.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._cache_file.with_suffix('.tmp')
            tmp.write_text(json.dumps({'fetched_at': self._fetched_at, 'courses': self._courses}), encoding='utf-8')
            tmp.replace(self._cache_file)  # never leave a half-written file behind
        except OSError as e:
            logger.warning("Could not save the %s course list: %s", self.name, type(e).__name__)

    def _load_from_disk_once(self) -> None:
        """At start-up, reuse a saved list (fresh or not) instead of fetching right away."""
        if self._loaded_from_disk or not self._cache_file:
            return
        self._loaded_from_disk = True
        try:
            saved = json.loads(self._cache_file.read_text(encoding='utf-8'))
            if isinstance(saved.get('courses'), list) and isinstance(saved.get('fetched_at'), (int, float)):
                self._courses, self._fetched_at = saved['courses'], float(saved['fetched_at'])
                logger.info("Loaded saved %s course list (%s courses)", self.name, len(self._courses))
        except (OSError, ValueError, AttributeError):
            pass  # no saved list yet, or unreadable: fetch normally


catalogue = CourseCatalogue()

_detail_cache: dict[tuple[str, str], tuple[float, dict]] = {}
_detail_lock = threading.Lock()


def implementation_details(oid: str, lang: str = 'fi') -> dict:
    """Start date, enrolment link and price text of one implementation (toteutus)."""
    if not OID_PATTERN.match(oid):
        raise ValueError('invalid oid')
    now = time.time()
    with _detail_lock:
        cached = _detail_cache.get((oid, lang))
        if cached and now - cached[0] < DETAIL_CACHE_SECONDS:
            return cached[1]

    data = _get(f'/toteutus/{oid}')
    metadata = data.get('metadata') or {}
    teaching = metadata.get('opetus') or {}
    start = (teaching.get('koulutuksenAlkamiskausi') or {})
    details = {
        'oid': oid,
        'name': _text(data.get('nimi'), lang),
        'description': _text(metadata.get('kuvaus'), lang),   # HTML from Opintopolku; shown as plain text
        'open_university': bool(metadata.get('isAvoinKorkeakoulutus')),
        'enrolment_open': bool(data.get('hakuAuki')),
        'enrolment_url': _text(metadata.get('hakulomakeLinkki'), lang) or None,
        'start_date': (start.get('koulutuksenAlkamispaivamaara') or '')[:10] or None,
        'end_date': (start.get('koulutuksenPaattymispaivamaara') or '')[:10] or None,
        'price': _text(teaching.get('maksullisuusKuvaus'), lang) or None,
        'teaching_method': _text(teaching.get('opetustapaKuvaus'), lang) or None,
        'organisation': _text((data.get('organisaatio') or {}).get('nimi'), lang) or None,
    }
    with _detail_lock:
        _detail_cache[(oid, lang)] = (now, details)
        while len(_detail_cache) > DETAIL_CACHE_MAX:
            _detail_cache.pop(next(iter(_detail_cache)))   # dicts keep insertion order: oldest first
    return details


def course_page_url(oid: str, lang: str = 'fi') -> str:
    return COURSE_PAGE_URL.format(lang=lang if lang in ('fi', 'sv', 'en') else 'fi', oid=oid)
