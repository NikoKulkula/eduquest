"""
Active and upcoming courses from mooc.fi, the University of Helsinki's MOOC Centre.

The course list comes from the GraphQL API that mooc.fi's own course page uses
(https://www.mooc.fi/api). It is not documented for other services, so it is used
lightly: one request a day, cached in memory, only public catalogue fields, a
clear User-Agent, and every course links back to mooc.fi.
"""
import logging
import re
from typing import Optional

import requests

from modules.opintopolku import USER_AGENT, CourseCatalogue

logger = logging.getLogger(__name__)

API_URL = 'https://www.mooc.fi/api'
TIMEOUT_SECONDS = 30
CACHE_SECONDS = 24 * 60 * 60
ORGANISER = 'University of Helsinki (mooc.fi)'

# Public catalogue fields only (the schema also has teacher emails and completions; never ask for those)
QUERY = '''{
  courses(language: "en") {
    slug name ects status language hidden link description start_date end_date
    study_modules { slug }
  }
}'''

# Languages students in Finland can take; mooc.fi uses 'se' for Swedish
LANGUAGES = {'fi': 'fi', 'en': 'en', 'se': 'sv', 'sv': 'sv', None: None, '': None}

# Study modules that are ICT, and name keywords for ICT courses outside a module
ICT_MODULES = {'tekoaly-ja-data', 'programming', 'pilvipohjaiset-websovellukset', 'cyber-security'}
ICT_KEYWORDS = re.compile(
    r'programm|ohjelmo|python|java|web|data|\bai\b|tekoäly|artificial|cyber|kyber|internet of things|\biot\b|'
    r'cloud|pilvi|sql|devops|full ?stack|kubernetes|docker|algorit|software|ohjelmisto|tietoturva|security',
    re.IGNORECASE,
)


class MoocError(Exception):
    """mooc.fi could not be reached or answered unexpectedly. The message is safe to show."""


def parse_credits(ects) -> tuple[Optional[float], Optional[float]]:
    """'2' -> (2, 2), '1-3' -> (1, 3), '' or None -> (None, None)."""
    numbers = [float(n) for n in re.findall(r'\d+(?:[.,]\d+)?', str(ects or '').replace(',', '.'))]
    if not numbers:
        return None, None
    return min(numbers), max(numbers)


def normalise_course(course: dict) -> Optional[dict]:
    """A mooc.fi course -> the same shape as an Opintopolku course, or None if it shouldn't be shown."""
    slug, name = course.get('slug'), (course.get('name') or '').strip()
    if not slug or not name or course.get('hidden') or course.get('status') not in ('Active', 'Upcoming'):
        return None
    if course.get('language') not in LANGUAGES:
        return None  # e.g. Elements of AI in Greek or Czech
    link = course.get('link') or ''
    if not link.startswith(('https://', 'http://')):
        link = f'https://www.mooc.fi/en/courses/{slug}'
    credits_min, credits_max = parse_credits(course.get('ects'))
    modules = {m.get('slug') for m in course.get('study_modules') or []}
    is_ict = bool(modules & ICT_MODULES) or bool(ICT_KEYWORDS.search(name))
    return {
        'oid': f'moocfi:{slug}',
        'source': 'moocfi',
        'names': {'fi': name},
        'credits_min': credits_min,
        'credits_max': credits_max,
        'organisers': [ORGANISER],
        'towns': [],
        'implementation_oids': [],
        'methods': ['online', 'independent'],
        'enrolment_open': course.get('status') == 'Active',
        'fields': ['06'] if is_ict else [],
        'url': link,
        'description': (course.get('description') or '').strip(),
        'language': LANGUAGES[course.get('language')],
        'start_date': (course.get('start_date') or '')[:10] or None,
    }


def fetch_courses() -> list[dict]:
    try:
        response = requests.post(API_URL, json={'query': QUERY}, timeout=TIMEOUT_SECONDS,
                                 headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'})
    except requests.RequestException as e:
        logger.warning("mooc.fi request failed: %s", type(e).__name__)
        raise MoocError("mooc.fi is not reachable right now")
    if response.status_code != 200:
        logger.warning("mooc.fi answered HTTP %s", response.status_code)
        raise MoocError("mooc.fi is not available right now")
    try:
        courses = (response.json().get('data') or {}).get('courses')
    except ValueError:
        courses = None
    if not isinstance(courses, list):
        raise MoocError("Unexpected answer from mooc.fi")
    return [c for c in (normalise_course(course) for course in courses) if c]


class MoocCatalogue(CourseCatalogue):
    """Cached mooc.fi course list: one request a day, with the same disk cache and backoff as Opintopolku."""

    name = 'moocfi'

    def __init__(self, fetch=fetch_courses, **kwargs):
        kwargs.setdefault('ttl', CACHE_SECONDS)
        super().__init__(**kwargs)
        self._fetch = fetch

    def _load(self) -> list[dict]:
        return self._fetch()


catalogue = MoocCatalogue()
