import requests
from typing import List, Dict, Any
import json
import logging

logger = logging.getLogger(__name__)

# Koski can be slow; never let one request hang forever
KOSKI_TIMEOUT_SECONDS = 15


class CourseFetchError(Exception):
    """Import failed. The message is safe to show to the user (no link, no course data)."""


def fetch_completed_courses(url: str) -> List[Dict[str, Any]]:
    """
    Fetches completed courses from Opintopolku API for a specific user.

    The share link gives access to the student's records, so neither the
    link nor course details are logged.
    """
    
    try:
        # Extract the unique identifier from the URL
        unique_id = url.split('/')[-1]
        api_url = f"https://opintopolku.fi/koski/api/opinnot/{unique_id}"

        response = requests.get(api_url, timeout=KOSKI_TIMEOUT_SECONDS)
        logger.debug(f"API response status code: {response.status_code}")
        
        if response.status_code != 200:
            logger.error(f"Failed to fetch courses: HTTP {response.status_code}")
            # 404 and friends: the link is wrong, expired or its sharing was turned off
            raise CourseFetchError(
                "Opintopolku did not accept the share link. Check that it is valid and still shared"
                if 400 <= response.status_code < 500 else
                "Opintopolku is not available right now, please try again later"
            )
        
        data = response.json()
        logger.debug("Successfully parsed JSON response")
        
        completed_courses = []
        
        for opiskeluoikeus in data.get('opiskeluoikeudet', []):
            logger.debug(f"Processing opiskeluoikeus: {opiskeluoikeus.get('tyyppi', 'unknown type')}")
            
            for suoritus in opiskeluoikeus.get('suoritukset', []):
                logger.debug(f"Processing suoritus: {suoritus.get('tyyppi', 'unknown type')}")
                
                for osasuoritus in suoritus.get('osasuoritukset', []):
                    arviointi = osasuoritus.get('arviointi', [])
                    if arviointi and arviointi[0].get('hyväksytty', False):
                        koulutusmoduuli = osasuoritus.get('koulutusmoduuli', {})
                        toimipiste = osasuoritus.get('toimipiste', {})
                        
                        course = {
                            'course_name': koulutusmoduuli.get('nimi', {}).get('fi', ''),
                            'institution': toimipiste.get('nimi', {}).get('fi', ''),
                            'credits': float(koulutusmoduuli.get('laajuus', {}).get('arvo', 0)),
                            'completion_date': arviointi[0].get('päivä', ''),
                        }
                        
                        if course['course_name'] and course['credits'] > 0:
                            completed_courses.append(course)
        
        logger.info(f"Successfully fetched {len(completed_courses)} completed courses")
        return completed_courses
        
    # Messages below are shown to the user. They never include str(e): requests puts
    # the request URL, which contains the private share code, into its error text.
    except CourseFetchError:
        raise
    except requests.Timeout:
        logger.error("Opintopolku did not respond within %s s", KOSKI_TIMEOUT_SECONDS)
        raise CourseFetchError("Opintopolku did not respond in time, please try again later")
    except (json.JSONDecodeError, ValueError):
        # requests' JSONDecodeError is a ValueError, and float() raises one for a bad credit value
        logger.error("Invalid response format from Opintopolku")
        raise CourseFetchError("Invalid response format from Opintopolku")
    except requests.RequestException as e:
        logger.error("Network error contacting Opintopolku: %s", type(e).__name__)
        raise CourseFetchError("Could not reach Opintopolku, please try again later")
    except Exception as e:
        logger.error("Error fetching completed courses: %s", type(e).__name__)
        raise CourseFetchError("Could not read your courses from Opintopolku")