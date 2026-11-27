import requests
from typing import List, Dict, Any
import json
import logging

logger = logging.getLogger(__name__)

# Koski can be slow; never let one request hang forever
KOSKI_TIMEOUT_SECONDS = 15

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
            raise Exception(f"Failed to fetch courses: HTTP {response.status_code}")
        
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
        
    except requests.Timeout:
        logger.error("Opintopolku did not respond within %s s", KOSKI_TIMEOUT_SECONDS)
        raise Exception("Opintopolku did not respond in time, please try again later")
    except requests.RequestException as e:
        logger.error(f"Network error: {str(e)}")
        raise Exception(f"Network error: {str(e)}")
    except json.JSONDecodeError:
        logger.error("Invalid response format from Opintopolku")
        raise Exception("Invalid response format from Opintopolku")
    except Exception as e:
        logger.error(f"Error fetching completed courses: {str(e)}")
        raise Exception(f"Error fetching completed courses: {str(e)}")