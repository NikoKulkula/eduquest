import requests
import json

# Function to extract completed courses from the API response
def extract_completed_courses(data):
    completed_courses = []
    for opiskeluoikeus in data.get('opiskeluoikeudet', []):
        for suoritus in opiskeluoikeus.get('suoritukset', []):
            for osasuoritus in suoritus.get('osasuoritukset', []):
                arviointi = osasuoritus.get('arviointi', [])
                if arviointi:
                    arvosana = arviointi[0].get('arvosana', {}).get('koodiarvo', '')
                    päivä = arviointi[0].get('päivä', '')
                    koulutusmoduuli = osasuoritus.get('koulutusmoduuli', {})
                    toimipiste = osasuoritus.get('toimipiste', {})
                    completed_courses.append({
                        'course_name': koulutusmoduuli.get('nimi', {}).get('fi', ''),
                        'institution': toimipiste.get('nimi', {}).get('fi', ''),
                        'credits': float(koulutusmoduuli.get('laajuus', {}).get('arvo', 0)),
                        'completion_date': päivä,
                    })
    return completed_courses

# Function to fetch the courses from the API using the provided URL
def fetch_and_process_courses(url):
    response = requests.get(url)
    if response.status_code == 200:
        data = response.json()
        return extract_completed_courses(data)
    else:
        raise ValueError(f"Failed to fetch data from {url}")

# Function to save the courses to a JSON file
def save_courses_to_json(courses, file_path='completed_courses.json'):
    with open(file_path, 'w', encoding='utf-8') as f:
        json.dump(courses, f, ensure_ascii=False, indent=4)

# Main function that handles user input (to be excluded in testing)
def main():
    opintopolku_link = input("Liitä tähän opintopolustasi voimassaoleva jakolinkki: ")
    api_url = f"https://opintopolku.fi/koski/api/opinnot/{opintopolku_link.split('/')[-1]}"
    
    try:
        courses = fetch_and_process_courses(api_url)
        save_courses_to_json(courses)
    except ValueError as e:
        print(f"Error: {e}")

if __name__ == '__main__':
    main()
