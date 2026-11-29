"""
Electives: higher-education courses from Opintopolku's open data and mooc.fi,
with student ratings from EduQuest's course reviews where they exist.

Both sources are fetched by the server and cached (modules/opintopolku.py,
modules/moocfi.py); the browser never calls them directly, and a student's search
never causes a request to either site.
"""
import asyncio
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from API.auth import get_current_user_id
from API.rate_limit import limit_electives
from modules import moocfi, opintopolku, reviews_db

router = APIRouter(prefix="/electives", tags=["electives"])

Method = Literal['online', 'distance', 'independent']
CreditsBand = Literal['1-3', '4-5', '6+']
Sort = Literal['quick', 'credits', 'name']
Lang = Literal['fi', 'sv', 'en']
Source = Literal['opintopolku', 'moocfi']

CATALOGUES = {'opintopolku': lambda: opintopolku.catalogue, 'moocfi': lambda: moocfi.catalogue}

CREDIT_BANDS = {'1-3': (0, 3), '4-5': (3.01, 5), '6+': (5.01, 1000)}


def _name(course: dict, lang: str) -> str:
    return opintopolku._text(course['names'], lang)


def _credits_in_band(course: dict, band: Optional[str]) -> bool:
    if not band:
        return True
    low, high = CREDIT_BANDS[band]
    value = course['credits_min']
    return value is not None and low <= value <= high


def _quick_score(course: dict) -> tuple:
    """'Quick credits' order: self-paced online courses with few credits first. Not a difficulty rating."""
    methods = set(course['methods'])
    return (
        0 if 'independent' in methods else 1,
        0 if 'online' in methods else 1,
        course['credits_min'] if course['credits_min'] is not None else 99,
        0 if course['enrolment_open'] else 1,
    )


def select_courses(courses: list[dict], *, q: Optional[str], methods: list[str], credits: Optional[str],
                   enrolment_open: bool, sort: str, lang: str, fields: Optional[list[str]] = None) -> list[dict]:
    needle = (q or '').strip().lower()
    selected = [
        c for c in courses
        if (not methods or set(methods) & set(c['methods']))
        and (not fields or set(fields) & set(c.get('fields', [])))
        and _credits_in_band(c, credits)
        and (not enrolment_open or c['enrolment_open'])
        and (not needle
             or needle in _name(c, lang).lower()
             or any(needle in o.lower() for o in c['organisers']))
    ]
    if sort == 'quick':
        selected.sort(key=lambda c: (_quick_score(c), _name(c, lang).lower()))
    elif sort == 'credits':
        selected.sort(key=lambda c: (c['credits_min'] if c['credits_min'] is not None else 99, _name(c, lang).lower()))
    else:
        selected.sort(key=lambda c: _name(c, lang).lower())
    return selected


def _review_key_candidates(name: str) -> list[str]:
    """Course names often end in '(avoin yliopisto-opetus)' or similar; try with and without it."""
    key = reviews_db.course_key_of(name)
    stripped = reviews_db.course_key_of(name.split(' (')[0]) if ' (' in name else key
    return [key, stripped] if stripped != key else [key]


@router.get("")
async def search_electives(
    q: Optional[str] = Query(default=None, max_length=100),
    method: list[Method] = Query(default=[]),
    field: list[str] = Query(default=[], max_length=10),
    source: list[Source] = Query(default=[]),
    credits: Optional[CreditsBand] = None,
    enrolment_open: bool = False,
    sort: Sort = 'quick',
    lang: Lang = 'fi',
    page: int = Query(default=1, ge=1, le=500),
    size: int = Query(default=20, ge=1, le=50),
    user_id: int = Depends(get_current_user_id),
):
    unknown = [f for f in field if f not in opintopolku.FIELDS]
    if unknown:
        raise HTTPException(status_code=422, detail=f"Unknown field: {', '.join(unknown[:3])}")
    # Each source on its own: if one site is down, the other's courses are still shown
    courses, fetched, unavailable = [], {}, []
    for name in (source or list(CATALOGUES)):
        try:
            listed, fetched_at = await asyncio.to_thread(CATALOGUES[name]().courses)
        except (opintopolku.OpintopolkuError, moocfi.MoocError):
            unavailable.append(name)
            continue
        courses += listed
        fetched[name] = datetime.fromtimestamp(fetched_at, tz=timezone.utc).isoformat()
    if not fetched:
        raise HTTPException(status_code=503, detail="Course data is not available right now, please try again later")

    selected = select_courses(courses, q=q, methods=method, credits=credits, fields=field,
                              enrolment_open=enrolment_open, sort=sort, lang=lang)
    page_items = selected[(page - 1) * size: page * size]

    summaries = {s['course_key']: s for s in await reviews_db.summaries()}
    items = []
    for c in page_items:
        name = _name(c, lang)
        review = next((summaries[k] for k in _review_key_candidates(name) if k in summaries), None)
        items.append({
            'oid': c['oid'],
            'name': name,
            'credits_min': c['credits_min'],
            'credits_max': c['credits_max'],
            'organisers': c['organisers'],
            'towns': c['towns'],
            'methods': c['methods'],
            'fields': c.get('fields', []),
            'enrolment_open': c['enrolment_open'],
            'implementation_oid': c['implementation_oids'][0] if c['implementation_oids'] else None,
            'implementations': len(c['implementation_oids']),
            'url': c.get('url') or opintopolku.course_page_url(c['oid'], lang),
            'source': c.get('source', 'opintopolku'),
            # mooc.fi courses carry their details in the list; Opintopolku details are fetched on demand
            'description': c.get('description'),
            'start_date': c.get('start_date'),
            'language': c.get('language'),
            'review': review,
        })

    return {
        'total': len(selected),
        'page': page,
        'size': size,
        'items': items,
        'fetched_at': fetched,
        'unavailable': unavailable,
        'sources': [
            {'id': 'opintopolku', 'name': 'Opintopolku', 'url': 'https://opintopolku.fi'},
            {'id': 'moocfi', 'name': 'mooc.fi', 'url': 'https://www.mooc.fi'},
        ],
    }


@router.get("/implementations/{oid}")
async def implementation(
    oid: str = Path(max_length=60),
    lang: Lang = 'fi',
    user_id: int = Depends(limit_electives),
):
    # Only Opintopolku oids, so the value can't steer the request anywhere else
    if not opintopolku.OID_PATTERN.match(oid):
        raise HTTPException(status_code=422, detail="Invalid course id")
    try:
        return await asyncio.to_thread(opintopolku.implementation_details, oid, lang)
    except opintopolku.OpintopolkuError as e:
        status = 404 if 'not found' in str(e).lower() else 503
        raise HTTPException(status_code=status, detail=str(e))


@router.get("/fields")
async def fields(user_id: int = Depends(get_current_user_id)):
    """Fields of education the courses can be filtered by: code and English name."""
    return [{'code': code, 'name': name} for code, name in opintopolku.FIELDS.items()]
