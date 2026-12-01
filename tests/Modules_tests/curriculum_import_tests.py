"""Curriculum page parser: a saved study guide page, no network."""
from pathlib import Path

import pytest

from modules.curriculum_import import CurriculumError, parse_curriculum_page

SAMPLE = (Path(__file__).parent.parent / 'webscraper_tests' / 'mock_data' / 'mock_courses_page.html').read_text(encoding='utf-8')
# The current page format (2026): <dt>/<dd> header, "Opetussuunitelman tunnus", modules with choices
CURRENT = (Path(__file__).parent / 'data' / 'kamk_curriculum_page.html').read_text(encoding='utf-8')


def test_reads_the_class_info_and_courses():
    parsed = parse_curriculum_page(SAMPLE)
    assert parsed['class_id'] == 'TTK25SP'
    assert parsed['info'] == {'start period': 'Syksy 2025', 'total_ects': 210, 'duration_years': 3.5}
    # Periods are study periods counted from the start (the scraper used table column numbers)
    assert parsed['courses']['TT00CM42'] == {
        'name': 'Opiskelu ammattikorkeakoulussa ja osaajana kehittyminen',
        'periods': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'ects': '3',
        'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/635/0/27735', 'optional': False}
    assert parsed['courses']['TT00CM43']['periods'] == [1, 2]


def test_reads_the_current_page_format():
    parsed = parse_curriculum_page(CURRENT)
    assert parsed['class_id'] == 'TTV22SAI'
    assert parsed['info'] == {'start period': 'Syksy 2022', 'total_ects': 240, 'duration_years': 4.0}
    courses = parsed['courses']
    assert set(courses) == {'TT00CC51', 'TT00CC53', 'TT00BF53', 'TTHH001', 'TYW165'}
    # Listed twice (timing and structure tables): the scheduled one is kept
    assert courses['TT00CC51']['periods'] == [1, 2]
    assert courses['TT00CC53']['periods'] == [3, 4]
    assert courses['TTHH001']['periods'] == [0] and courses['TTHH001']['ects'] == '30'


def test_courses_under_a_choice_are_optional():
    courses = parse_curriculum_page(CURRENT)['courses']
    assert courses['TT00CC51']['optional'] is False      # (Valitaan kaikki)
    assert courses['TTHH001']['optional'] is False
    assert courses['TT00BF53']['optional'] is True       # all of a module inside (Valitaan yksi)
    assert courses['TYW165']['optional'] is True         # (Valitaan opintopisteitä: 15)


def test_links_elsewhere_are_dropped():
    html = SAMPLE.replace('https://opinto-opas.kamk.fi/68146/fi/68530/68531/635/0/27735', 'javascript:alert(1)')
    assert parse_curriculum_page(html)['courses']['TT00CM42']['href'] is None


@pytest.mark.parametrize('html,message', [
    ('<html><body><p id="m">Tarkistetaan selainta</p></body></html>', 'browser check'),
    ('<html><body><h1>Some other page</h1></body></html>', 'not a curriculum page'),
    ('<html><body><div class="opasotsikot">Tunnus: TTV22SAI</div><table></table></body></html>', 'not a curriculum page'),
])
def test_other_pages_are_refused(html, message):
    with pytest.raises(CurriculumError, match=message):
        parse_curriculum_page(html)


def test_missing_header_values_are_left_empty():
    html = ('<div class="opasotsikot">Tunnus: TTV22SAI Kesto: 99 vuotta (9999 op)</div>'
            '<table><tr class="level-2 COURSE_UNIT"><td class="koodi">TT1</td><td class="nimi">Kurssi</td>'
            '<td class="laajuus">5</td></tr></table>')
    parsed = parse_curriculum_page(html)
    assert parsed['class_id'] == 'TTV22SAI'
    assert parsed['info'] == {'start period': None, 'total_ects': None, 'duration_years': None}   # out of range
    assert parsed['courses']['TT1']['periods'] == [0]                                              # not scheduled
