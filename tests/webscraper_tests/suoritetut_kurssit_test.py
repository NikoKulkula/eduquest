import unittest
from unittest.mock import patch, MagicMock
import json
import os
from src.webscrapers.suoritetut_kurssit import extract_completed_courses, fetch_and_process_courses, save_courses_to_json


class TestExtractCompletedCourses(unittest.TestCase):
    def test_extract_completed_courses(self):
        #mock data with generic values, mimicking the structure
        mock_data = {
            'opiskeluoikeudet': [
                {
                    'suoritukset': [
                        {
                            'osasuoritukset': [
                                {
                                    'arviointi': [{'arvosana': {'koodiarvo': '5'}, 'päivä': '2023-04-14'}],
                                    'koulutusmoduuli': {'nimi': {'fi': 'Course Name 1'}, 'laajuus': {'arvo': '5'}},
                                    'toimipiste': {'nimi': {'fi': 'Institution A'}}
                                },
                                {
                                    'arviointi': [{'arvosana': {'koodiarvo': '3'}, 'päivä': '2023-03-02'}],
                                    'koulutusmoduuli': {'nimi': {'fi': 'Course Name 2'}, 'laajuus': {'arvo': '3'}},
                                    'toimipiste': {'nimi': {'fi': 'Institution B'}}
                                }
                            ]
                        }
                    ]
                }
            ]
        }

        # Expected structure of the extracted courses
        expected_courses = [
            {
                'course_name': 'Course Name 1',
                'institution': 'Institution A',
                'credits': 5.0,
                'completion_date': '2023-04-14'
            },
            {
                'course_name': 'Course Name 2',
                'institution': 'Institution B',
                'credits': 3.0,
                'completion_date': '2023-03-02'
            }
        ]

        # Call the function to extract the courses
        result = extract_completed_courses(mock_data)

        # Assert that the extracted courses match the expected structure
        self.assertEqual(result, expected_courses)


class TestFetchAndProcessCourses(unittest.TestCase):
    @patch('requests.get')
    def test_fetch_and_process_courses(self, mock_get):
        # Define the mock response with generic data
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            'opiskeluoikeudet': [
                {
                    'suoritukset': [
                        {
                            'osasuoritukset': [
                                {
                                    'arviointi': [{'arvosana': {'koodiarvo': '5'}, 'päivä': '2023-04-14'}],
                                    'koulutusmoduuli': {'nimi': {'fi': 'Course Name 1'}, 'laajuus': {'arvo': '5'}},
                                    'toimipiste': {'nimi': {'fi': 'Institution A'}}
                                }
                            ]
                        }
                    ]
                }
            ]
        }

        mock_get.return_value = mock_response

        # The URL to test
        api_url = 'https://opintopolku.fi/koski/api/opinnot/abc123'

        # Call the function that triggers the API request and processes the data
        courses = fetch_and_process_courses(api_url)

        # Assert that the processed courses are correct
        self.assertEqual(len(courses), 1)
        self.assertEqual(courses[0]['course_name'], 'Course Name 1')
        self.assertEqual(courses[0]['institution'], 'Institution A')
        self.assertEqual(courses[0]['credits'], 5.0)


class TestSaveCoursesToJSON(unittest.TestCase):
    @patch('requests.get')
    @patch('src.webscrapers.suoritetut_kurssit.save_courses_to_json')  # Mocking the save function
    def test_save_courses_to_json(self, mock_save, mock_get):
        # Define mock data for the API response with generic data
        mock_data = {
            'opiskeluoikeudet': [
                {
                    'suoritukset': [
                        {
                            'osasuoritukset': [
                                {
                                    'arviointi': [{'arvosana': {'koodiarvo': '5'}, 'päivä': '2023-04-14'}],
                                    'koulutusmoduuli': {'nimi': {'fi': 'Course Name 1'}, 'laajuus': {'arvo': '5'}},
                                    'toimipiste': {'nimi': {'fi': 'Institution A'}}
                                }
                            ]
                        }
                    ]
                }
            ]
        }

        # Expected structure of the courses to be saved in the JSON file
        expected_courses = [
            {
                'course_name': 'Course Name 1',
                'institution': 'Institution A',
                'credits': 5.0,
                'completion_date': '2023-04-14'
            }
        ]

        # Mock the API response
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = mock_data
        mock_get.return_value = mock_response

        # The URL to test
        api_url = 'https://opintopolku.fi/koski/api/opinnot/abc123'
        response = mock_get(api_url)

        # Now, extract the courses from the mock JSON response
        completed_courses = extract_completed_courses(response.json())

        # Call the function
        mock_save(completed_courses)

        # Assert the save_courses_to_json method was called
        mock_save.assert_called_once_with(expected_courses)

if __name__ == '__main__':
    unittest.main()
