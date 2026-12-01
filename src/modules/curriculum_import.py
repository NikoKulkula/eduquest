"""
Curriculum import from a study guide page the student saved in their own browser.

The KAMK study guide (opinto-opas.kamk.fi) shows a browser check to automated clients, so
EduQuest doesn't fetch it. A student opens their curriculum page, saves it (Ctrl+S) and
uploads it on the Profile page; this module reads the courses from it.

The page: a header (div.opasotsikot) with the curriculum code ("Opetussuunitelman tunnus"),
size ("Laajuus 240 op"), duration ("Kesto 4 vuotta (240 op)") and start ("Aloituslukukausi
Syksy 2022"), and tables where each row is a module (tr.STUDY_MODULE) or a course
(tr.COURSE_UNIT) with a level (level-1, level-2...). A module says what to take from it:
"(Valitaan kaikki)" = everything, "(Valitaan yksi)" or "(Valitaan opintopisteitä: 15)" = a
choice. Courses under a choice are optional: they count as electives in graduation progress.
"""
import re

from bs4 import BeautifulSoup

from DB.connect import get_connect

MAX_COURSES = 400
CODE_PATTERN = re.compile(r'^[A-Z0-9-]{2,20}$')
LINK_PREFIX = 'https://opinto-opas.kamk.fi/'

# Labels with or without a colon ('Tunnus: X' in older pages, <dt>Laajuus</dt><dd>240 op</dd> now)
_CLASS_CODE = re.compile(r'(?:tunnus|code)\s*:?\s*([A-Za-z0-9-]{2,20})', re.IGNORECASE)
_DURATION = re.compile(r'(?:kesto|duration)\s*:?\s*([\d.,]+)\s*(?:vuotta|years?)\s*\((\d+)\s*(?:op|ects|cr)',
                       re.IGNORECASE)
_SIZE = re.compile(r'(?:laajuus|scope|extent)\s*:?\s*(\d+)\s*(?:op|ects|cr)', re.IGNORECASE)
_START = re.compile(r'(?:aloituslukukausi|starting semester|start)\s*:?\s*((?:syksy|kevät|autumn|spring)\s+\d{4})',
                    re.IGNORECASE)
_LEVEL = re.compile(r'^level-(\d+)$')
# "(Valitaan kaikki)" / "(Choose all)": every course in the module is required
_ALL = re.compile(r'kaikki|\ball\b', re.IGNORECASE)


class CurriculumError(ValueError):
    """The upload can't be used. The message is shown to the student as is (no page content in it)."""


def _text(cell) -> str:
    return ' '.join(cell.get_text(' ', strip=True).split()) if cell else ''


def _level(row) -> int:
    for cls in row.get('class') or []:
        match = _LEVEL.match(cls)
        if match:
            return int(match.group(1))
    return 1


def parse_curriculum_page(html: str) -> dict:
    """
    {'class_id', 'info': {'start period', 'total_ects', 'duration_years'}, 'courses': {code: {...}}}
    Each course: name, periods (study periods 1, 2, ... or [0] when not scheduled), ects, href, optional.
    Raises CurriculumError when the page isn't a curriculum page.
    """
    if 'Tarkistetaan selainta' in html and 'COURSE_UNIT' not in html:
        raise CurriculumError('The file is the study guide\'s browser check, not the curriculum. '
                              'Save the page again once the curriculum is showing')
    soup = BeautifulSoup(html, 'html.parser')
    header = soup.find(class_='opasotsikot')
    header_text = _text(header) if header else ''

    code = _CLASS_CODE.search(header_text)
    rows = [row for row in soup.find_all('tr')
            if {'COURSE_UNIT', 'STUDY_MODULE'} & set(row.get('class') or [])]
    if not code or not any('COURSE_UNIT' in (row.get('class') or []) for row in rows):
        raise CurriculumError('The file is not a curriculum page from the KAMK study guide')

    duration = _DURATION.search(header_text)
    size = _SIZE.search(header_text)
    start = _START.search(header_text)
    total = int(size.group(1)) if size else int(duration.group(2)) if duration else None
    years = float(duration.group(1).replace(',', '.')) if duration else None
    if total is not None and not 30 <= total <= 400:
        total = None
    if years is not None and not 0.5 <= years <= 8:
        years = None

    courses = {}
    # Whether each open module (by level) requires all of its courses; reset for every table
    required_at: dict[int, bool] = {}
    table = None
    for row in rows:
        if row.find_parent('table') is not table:
            table, required_at = row.find_parent('table'), {}
        level = _level(row)
        classes = row.get('class') or []
        if 'STUDY_MODULE' in classes:
            required_at = {lvl: req for lvl, req in required_at.items() if lvl < level}
            optionality = row.find(class_='optionality')
            required_at[level] = optionality is None or bool(_ALL.search(_text(optionality)))
            continue

        course_code = _text(row.find('td', class_='koodi')).upper()
        name = _text(row.find('td', class_='nimi'))[:200]
        if not CODE_PATTERN.match(course_code) or not name:
            continue
        link = row.find('a')
        href = link.get('href', '') if link else ''
        # Study periods counted from the start: the 1st period column is period 1
        period_cells = [cell for cell in row.find_all('td') if 'timings_periodOfYear' in (cell.get('class') or [])]
        periods = [number for number, cell in enumerate(period_cells, 1) if _text(cell)]
        entry = {
            'name': name,
            'periods': periods or [0],
            'ects': _text(row.find('td', class_='laajuus'))[:10],
            # Only links back to the study guide are kept
            'href': href if href.startswith(LINK_PREFIX) else None,
            'optional': not all(req for lvl, req in required_at.items() if lvl < level),
        }
        # The same course in several tables (timing and structure): keep the scheduled one
        if course_code not in courses or courses[course_code]['periods'] == [0]:
            courses[course_code] = entry
        if len(courses) >= MAX_COURSES:
            break
    if not courses:
        raise CurriculumError('The file is not a curriculum page from the KAMK study guide')

    return {
        'class_id': code.group(1).upper(),
        'info': {'start period': start.group(1).capitalize() if start else None,
                 'total_ects': total, 'duration_years': years},
        'courses': courses,
    }


async def save_curriculum(parsed: dict) -> None:
    """Replaces the class's curriculum: the latest upload is the whole plan."""
    info = parsed['info']
    conn = await get_connect()
    try:
        async with conn.transaction():
            await conn.execute(
                """
                INSERT INTO classes (class_id, start_date, total_ects, duration) VALUES ($1, $2, $3, $4)
                ON CONFLICT (class_id) DO UPDATE SET start_date = EXCLUDED.start_date,
                    total_ects = EXCLUDED.total_ects, duration = EXCLUDED.duration
                """,
                parsed['class_id'], info['start period'], info['total_ects'], info['duration_years'])
            await conn.execute('DELETE FROM courses WHERE class_id = $1', parsed['class_id'])
            await conn.executemany(
                'INSERT INTO courses (course_id, class_id, name, periods, ects, href, optional) '
                'VALUES ($1, $2, $3, $4, $5, $6, $7)',
                [(code, parsed['class_id'], c['name'], c['periods'], c['ects'], c['href'], c['optional'])
                 for code, c in parsed['courses'].items()])
    finally:
        await conn.close()


async def class_of(user_id: int) -> str | None:
    conn = await get_connect()
    try:
        return await conn.fetchval('SELECT class_id FROM users WHERE id = $1', user_id)
    finally:
        await conn.close()
