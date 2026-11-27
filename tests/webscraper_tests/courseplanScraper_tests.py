from src.webscrapers.courseplanScraper import parse_courses,get_groups, get_links, get_page
from unittest.mock import patch,Mock
from bs4 import BeautifulSoup
import os

def load_mock_html(filename):
    # Adjust the path to locate 'mock_data' relative to this file
    base_path = os.path.dirname(__file__)
    file_path = os.path.join(base_path, filename)  # Remove 'mock_data' from here
    
    with open(file_path, 'r', encoding='utf-8') as f:
        return f.read()



def test_get_page():
    res = get_page("https://opinto-opas.kamk.fi/")

    assert res.status_code == 200

def test_get_links(mocker):
    mock_response = Mock()
    mock_response.text = load_mock_html('mock_data/mock_links_page.html')
    mocker.patch('src.webscrapers.courseplanScraper.get_page',return_value=mock_response)
    links = get_links('https://fake-url.com/')

    assert links == [
        'https://opinto-opas.kamk.fi/68146/fi/68530/68531',
        'https://opinto-opas.kamk.fi/68146/fi/68085/68092',
        'https://opinto-opas.kamk.fi/68146/fi/68084/68090',
        'https://opinto-opas.kamk.fi/68146/fi/68084/68088',
        'https://opinto-opas.kamk.fi/68146/fi/68084/68089',
        'https://opinto-opas.kamk.fi/68146/fi/68087/68098'
    ]

def test_get_groups(mocker):
    mock_response = Mock()
    mock_response.text = load_mock_html('mock_data/mock_groups_page.html')
    mocker.patch('src.webscrapers.courseplanScraper.get_page', return_value=mock_response)
    groups = get_groups('https://fake-url.com/')
    assert groups == [{'class': 'TTK25SD', 'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/635'},
                      {'class': 'TTK25SP', 'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/636'}, 
                      {'class': 'TTK24SD', 'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/554'}, 
                      {'class': 'TTK24SP', 'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/553'}]

def test_parse_course(mocker):
    mock_response = Mock()
    mock_response.text = load_mock_html('mock_data/mock_courses_page.html')
    mocker.patch('src.webscrapers.courseplanScraper.get_page', return_value=mock_response)
    parsed_course = parse_courses('https://fake-url.com/')
    
    assert parsed_course == {'TT00CM42': 
                             {'name': 'Opiskelu ammattikorkeakoulussa ja osaajana kehittyminen', 
                              'periods': [14, 15, 16, 17, 18, 19, 20, 21, 22, 23], 
                              'ects': '3', 
                              'href': 'https://opinto-opas.kamk.fi/68146/fi/68530/68531/635/0/27735'}, 
                            'TT00CM43': 
                            {'name': 'Office kunnolla vauhtiin', 
                             'periods': [14, 15], 
                             'ects': '3', 
                             'href': 
                             'https://opinto-opas.kamk.fi/68146/fi/68530/68531/635/0/27736'},
                             'info':{
                                 'duration_years': 3.5,
                                 'start period': 'Syksy 2025',
                                 'total_ects': 210
                             },
                             
                             }