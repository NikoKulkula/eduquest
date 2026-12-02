"""
Graduation progress: how far along the degree a student is.

Combines the student's completed courses (from Koski) with their class's curriculum
(total credits, duration, start term and courses). compute_progress() is a pure
function so it is easy to test; load_progress_data() reads the student's own rows.

When the class isn't in EduQuest, the student can give their degree size and start of
studies themselves (users.degree_credits, users.study_start); the class data wins when it exists.

Curriculum courses are matched to completed courses by name (case, extra spaces and a
trailing "(...)" such as "(avoin yliopisto-opetus)" don't matter). Completed courses that
match no curriculum course count as elective (free-choice) credits. That is an estimate:
EduQuest doesn't know which studies the school will accept.
"""
import re
from datetime import date, timedelta

from DB.connect import get_connect

# Within this many credits of the planned pace counts as on schedule
ON_TRACK_MARGIN = 5.0
# A full-time study year in Finland is 60 credits
CREDITS_PER_YEAR = 60
# Pace is credits per year of study so far; very short histories give wild numbers
MIN_YEARS_FOR_PACE = 0.25
DAYS_PER_YEAR = 365.25

_SUFFIX = re.compile(r'\s*\([^)]*\)\s*$')
# 'Syksy 2025', 'Kevät 2026', 'Autumn 2025', 'Spring 2026' (Finnish academic terms)
_TERM = re.compile(r'^\s*(syksy|kevät|kevat|autumn|fall|spring)\s+(\d{4})\s*$', re.IGNORECASE)
# KAMK class codes carry the start term: TTV22SAI = autumn (syksy) 2022, TTK26K = spring (kevät) 2026
_CLASS_TERM = re.compile(r'^[A-Z]+(\d{2})([SK])', re.IGNORECASE)


def course_keys(name: str) -> set[str]:
    key = ' '.join((name or '').split()).lower()
    return {key, _SUFFIX.sub('', key)} - {''}


def parse_start(value) -> date | None:
    """Start of studies from the class data: a term like 'Syksy 2025' or an ISO date."""
    if not value:
        return None
    if isinstance(value, date):
        return value
    text = str(value)
    term = _TERM.match(text)
    if term:
        season, year = term.group(1).lower(), int(term.group(2))
        return date(year, 8, 1) if season in ('syksy', 'autumn', 'fall') else date(year, 1, 1)
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def guess_start(class_id: str | None) -> date | None:
    """A start term read from the class code. Only a suggestion for the form, never used as data."""
    match = _CLASS_TERM.match(class_id or '')
    if not match:
        return None
    year = 2000 + int(match.group(1))
    return date(year, 8, 1) if match.group(2).upper() == 'S' else date(year, 1, 1)


def parse_credits(value) -> float:
    """Curriculum ects is text: '5', '3,5' or a range like '3-5' (the lower end counts)."""
    if value is None:
        return 0.0
    if isinstance(value, (int, float)):
        return float(value)
    match = re.search(r'\d+(?:[.,]\d+)?', str(value))
    return float(match.group().replace(',', '.')) if match else 0.0


def _add_years(start: date, years: float) -> date:
    return start + timedelta(days=round(years * DAYS_PER_YEAR))


def compute_progress(class_info: dict | None, curriculum: list[dict], completed: list[dict],
                     today: date, settings: dict | None = None) -> dict:
    settings = settings or {}
    earned = round(sum(c.get('credits') or 0 for c in completed), 1)

    completed_keys = set()
    for c in completed:
        completed_keys |= course_keys(c['course_name'])

    # Courses chosen from an elective module (courses.optional) count as electives, not as
    # required courses still to do
    required_courses = [c for c in curriculum if not c.get('optional')]
    done, remaining = [], []
    for course in required_courses:
        item = {
            'course_id': course.get('course_id'),
            'name': course['name'],
            'credits': parse_credits(course.get('ects')),
            'periods': list(course.get('periods') or []),
            'href': course.get('href'),
        }
        (done if course_keys(course['name']) & completed_keys else remaining).append(item)
    # Earliest period first; unscheduled courses (periods [0] or none) last
    remaining.sort(key=lambda c: (min(c['periods']) if c['periods'] and c['periods'] != [0] else 10**6,
                                  c['name'].lower()))

    curriculum_keys = set()
    for course in required_courses:
        curriculum_keys |= course_keys(course['name'])
    elective_earned = sum(c.get('credits') or 0 for c in completed
                          if not course_keys(c['course_name']) & curriculum_keys)

    class_total = class_info.get('total_ects') if class_info else None
    total = class_total or settings.get('degree_credits')
    duration = (class_info.get('duration') if class_total else None) or (total / CREDITS_PER_YEAR if total else None)
    planned_credits = sum(c['credits'] for c in done + remaining)
    electives = None
    if total and curriculum:
        required = max(total - planned_credits, 0)
        electives = {
            'required': round(required, 1),
            'earned': round(elective_earned, 1),
            'remaining': round(max(required - elective_earned, 0), 1),
        }

    # Schedule: compare to a steady pace from the start term to the planned end
    start = (parse_start(class_info.get('start_date')) if class_info else None) or parse_start(settings.get('study_start'))
    first_completion = min((d for d in (parse_start(c.get('completion_date')) for c in completed) if d),
                           default=None)
    pace_start = start or first_completion
    schedule = None
    if start and total and duration:
        elapsed = max((today - start).days / DAYS_PER_YEAR, 0)
        expected = round(total * min(elapsed / duration, 1.0), 1)
        difference = round(earned - expected, 1)
        status = ('ahead' if difference > ON_TRACK_MARGIN
                  else 'behind' if difference < -ON_TRACK_MARGIN else 'on_track')
        schedule = {
            'start': start.isoformat(),
            'planned_end': _add_years(start, duration).isoformat(),
            'expected_by_now': expected,
            'difference': difference,
            'status': status,
        }

    pace = None
    if pace_start and earned > 0:
        years = max((today - pace_start).days / DAYS_PER_YEAR, MIN_YEARS_FOR_PACE)
        per_year = earned / years
        estimated_end = None
        if total:
            left = max(total - earned, 0)
            estimated_end = (today if left == 0 else _add_years(today, left / per_year)).isoformat()
        pace = {'credits_per_year': round(per_year, 1), 'estimated_end': estimated_end}

    study_start = parse_start(settings.get('study_start'))
    class_id = class_info.get('class_id') if class_info else None
    return {
        'class_id': class_id,
        # Where the degree size comes from: the class data, the student's own setting, or nowhere yet
        'degree': {
            'source': 'class' if class_total else 'user' if settings.get('degree_credits') else None,
            'degree_credits': settings.get('degree_credits'),
            'study_start': study_start.isoformat() if study_start else None,
            'suggested_start': (guess_start(class_id) or date(today.year, 8, 1)).isoformat(),
        },
        'total_credits': total,
        'earned_credits': earned,
        'remaining_credits': round(max(total - earned, 0), 1) if total else None,
        'percent': round(min(earned / total * 100, 100), 1) if total else None,
        'completed_count': len(completed),
        'curriculum': {
            'total_count': len(required_courses),
            'done_count': len(done),
            'planned_credits': round(planned_credits, 1),
            'remaining': remaining,
        } if curriculum else None,
        'electives': electives,
        'schedule': schedule,
        'pace': pace,
    }


async def load_progress_data(user_id: int) -> tuple[dict | None, list[dict], list[dict], dict]:
    """The student's class info, the class curriculum, their completed courses and degree settings."""
    conn = await get_connect()
    try:
        user = await conn.fetchrow(
            'SELECT class_id, degree_credits, study_start FROM users WHERE id = $1', user_id)
        class_id = user['class_id'] if user else None
        class_info = curriculum = None
        if class_id:
            class_info = await conn.fetchrow(
                'SELECT class_id, start_date, total_ects, duration FROM classes WHERE class_id = $1', class_id)
            curriculum = await conn.fetch(
                'SELECT course_id, name, ects, periods, href, optional FROM courses WHERE class_id = $1', class_id)
        completed = await conn.fetch(
            'SELECT course_name, credits, completion_date FROM completed_courses WHERE user_id = $1', user_id)
    finally:
        await conn.close()
    if class_info is None and class_id:
        # Class not in EduQuest yet: still show the credits, without totals
        class_info = {'class_id': class_id}
    settings = {'degree_credits': user['degree_credits'], 'study_start': user['study_start']} if user else {}
    return (dict(class_info) if class_info else None,
            [dict(r) for r in curriculum or []],
            [dict(r) for r in completed],
            settings)


async def save_degree_settings(user_id: int, degree_credits: int | None, study_start: date | None) -> None:
    conn = await get_connect()
    try:
        await conn.execute(
            'UPDATE users SET degree_credits = $2, study_start = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
            user_id, degree_credits, study_start)
    finally:
        await conn.close()
