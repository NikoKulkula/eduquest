"""Graduation progress calculation: pure function, no database."""
from datetime import date

from modules.progress import compute_progress, course_keys, guess_start, parse_credits, parse_start

CLASS = {'class_id': 'TTK25SD', 'start_date': 'Syksy 2025', 'total_ects': 210, 'duration': 3.5}
CURRICULUM = [
    {'course_id': 'A', 'name': 'Ohjelmointi 1', 'ects': '5', 'periods': [1, 2], 'href': 'https://x/a'},
    {'course_id': 'B', 'name': 'Tietokannat', 'ects': '5', 'periods': [3], 'href': None},
    {'course_id': 'C', 'name': 'Office kunnolla vauhtiin', 'ects': '3', 'periods': [1], 'href': None},
    {'course_id': 'D', 'name': 'Opinnäytetyö', 'ects': '15', 'periods': [], 'href': None},
]


def done(name, credits, when='2026-01-15'):
    return {'course_name': name, 'credits': credits, 'completion_date': when}


def test_parsers():
    assert parse_start('Syksy 2025') == date(2025, 8, 1)
    assert parse_start('Kevät 2026') == date(2026, 1, 1)
    assert parse_start('Autumn 2024') == date(2024, 8, 1)
    assert parse_start('2026-04-28') == date(2026, 4, 28)
    assert parse_start('sometime') is None and parse_start(None) is None
    assert parse_credits('3,5') == 3.5 and parse_credits('3-5') == 3.0 and parse_credits(None) == 0.0
    assert 'tilastotiede' in course_keys('Tilastotiede  (avoin yliopisto-opetus)')


def test_matches_curriculum_and_counts_electives():
    completed = [done('ohjelmointi  1', 5), done('Office kunnolla vauhtiin (avoin)', 3),
                 done('Tekoälyn perusteet', 2)]
    p = compute_progress(CLASS, CURRICULUM, completed, date(2026, 2, 1))
    assert p['earned_credits'] == 10 and p['remaining_credits'] == 200
    assert p['percent'] == round(10 / 210 * 100, 1)
    assert p['curriculum']['done_count'] == 2 and p['curriculum']['planned_credits'] == 28
    # Remaining courses: earliest period first, courses without periods last
    assert [c['name'] for c in p['curriculum']['remaining']] == ['Tietokannat', 'Opinnäytetyö']
    # 210 - 28 planned = 182 free-choice credits; the course outside the plan counts toward them
    assert p['electives'] == {'required': 182, 'earned': 2, 'remaining': 180}


def test_schedule_status():
    today = date(2026, 8, 1)          # one year after the start: 60 credits expected
    behind = compute_progress(CLASS, CURRICULUM, [done('x', 40, '2025-12-01')], today)
    assert behind['schedule']['expected_by_now'] == 60.0
    assert behind['schedule']['status'] == 'behind' and behind['schedule']['difference'] == -20.0
    assert behind['schedule']['planned_end'] == '2029-01-30'
    assert compute_progress(CLASS, CURRICULUM, [done('x', 58)], today)['schedule']['status'] == 'on_track'
    assert compute_progress(CLASS, CURRICULUM, [done('x', 70)], today)['schedule']['status'] == 'ahead'


def test_pace_and_estimated_end():
    today = date(2026, 8, 1)
    p = compute_progress(CLASS, CURRICULUM, [done('x', 60)], today)
    assert 59 <= p['pace']['credits_per_year'] <= 61
    # 150 credits left at about 60 a year: about two and a half years
    assert p['pace']['estimated_end'][:4] == '2029'


def test_short_history_does_not_explode_the_pace():
    p = compute_progress(CLASS, CURRICULUM, [done('x', 10)], date(2025, 8, 15))
    assert p['pace']['credits_per_year'] == 40.0      # 10 credits over the 0.25-year minimum


def test_finished_degree():
    p = compute_progress(CLASS, CURRICULUM, [done('x', 215)], date(2028, 6, 1))
    assert p['percent'] == 100 and p['remaining_credits'] == 0
    assert p['pace']['estimated_end'] == '2028-06-01'


def test_class_not_in_eduquest_and_no_courses():
    p = compute_progress({'class_id': 'NEW26'}, [], [done('x', 5)], date(2026, 3, 1))
    assert p['total_credits'] is None and p['percent'] is None
    assert p['curriculum'] is None and p['electives'] is None and p['schedule'] is None
    # Without a start term, pace uses the first completion
    assert p['pace']['estimated_end'] is None and p['pace']['credits_per_year'] == 20.0
    empty = compute_progress(None, [], [], date(2026, 3, 1))
    assert empty['earned_credits'] == 0 and empty['pace'] is None and empty['completed_count'] == 0


def test_class_data_wins_over_the_students_own_settings():
    p = compute_progress(CLASS, CURRICULUM, [done('x', 10)], date(2026, 2, 1),
                         {'degree_credits': 180, 'study_start': date(2020, 1, 1)})
    assert p['total_credits'] == 210 and p['degree']['source'] == 'class'
    assert p['schedule']['start'] == '2025-08-01'


def test_own_settings_for_an_unknown_class():
    p = compute_progress({'class_id': 'TTV22SAI'}, [], [done('x', 170, '2025-05-01')], date(2026, 8, 1),
                         {'degree_credits': 240, 'study_start': date(2022, 8, 1)})
    assert p['total_credits'] == 240 and p['degree']['source'] == 'user'
    # Four years at 60 credits a year: 240 expected by now, 170 earned
    assert p['schedule']['expected_by_now'] == 240 and p['schedule']['status'] == 'behind'
    assert p['pace']['estimated_end'] is not None
    assert p['electives'] is None                     # no curriculum to compare against


def test_guess_start_from_the_class_code():
    assert guess_start('TTV22SAI') == date(2022, 8, 1)
    assert guess_start('TTK26K') == date(2026, 1, 1)
    assert guess_start('weird') is None and guess_start(None) is None



def test_optional_curriculum_courses_count_as_electives():
    curriculum = CURRICULUM + [
        {'course_id': 'E1', 'name': 'ICT-alan johtaminen', 'ects': '3', 'periods': [0], 'href': None, 'optional': True},
        {'course_id': 'E2', 'name': 'Power BI -perusteet', 'ects': '3', 'periods': [0], 'href': None, 'optional': True},
    ]
    p = compute_progress(CLASS, curriculum, [done('ICT-alan johtaminen', 3)], date(2026, 2, 1))
    # Only the required courses are 'still to do'; the optional ones aren't listed
    assert p['curriculum']['total_count'] == 4 and p['curriculum']['planned_credits'] == 28
    assert {c['name'] for c in p['curriculum']['remaining']} == {c['name'] for c in CURRICULUM}
    # 210 - 28 required = 182 elective credits, and the completed optional course counts toward them
    assert p['electives'] == {'required': 182, 'earned': 3, 'remaining': 179}


def test_unscheduled_courses_are_listed_last():
    curriculum = [{'course_id': 'X', 'name': 'Aaa', 'ects': '5', 'periods': [0], 'href': None},
                  {'course_id': 'Y', 'name': 'Bbb', 'ects': '5', 'periods': [3], 'href': None}]
    p = compute_progress(CLASS, curriculum, [done('x', 1)], date(2026, 2, 1))
    assert [c['name'] for c in p['curriculum']['remaining']] == ['Bbb', 'Aaa']
