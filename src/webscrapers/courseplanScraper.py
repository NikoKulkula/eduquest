"""
Webscraper for course plan. (Opintosuunnitelma)

Builds .json file where is all classes and their courses.

```json
#example
{
    classID110: {
        courseID: {
            name: Example Course,
            periods: [15,16],
            ects: 3,
            href: link to detailed info
        },
        nextCourse: {...}
    },
    nextClass: {...}
}
```

This is used to save coursedata into database.

Has all available classes and their courses from https://opinto-opas.kamk.fi/

This should be run annually to update courses db, not implemented as 'scraper API'.

Actual api uses data what this gathers and parses to database.

"""

import requests
from bs4 import BeautifulSoup
import json
import os
import re
from tqdm import tqdm

def parse_courses(url):
    """
    Parses html page to courses.

    Needs url that has course plan for class, like: https://opinto-opas.kamk.fi/68146/fi/68530/68531/635

    ```
    [courseCode: {
        'name': id of course,
        'periods': [list, of, scheduled, periods, (optional if not scheduled)],
        'ects': credist from this course,
        'href': info

    }
    info: {
            "start period": "Syksy 2025",
            "total_ects": 210,
            "duration_years": 3.5
    }]
    ```
    returns dictionary what defined above
    """
    page = get_page(url)
    #save_element(page)
    soup = BeautifulSoup(page.text, 'html.parser')

    course_units = soup.find_all('tr', class_='level-2 COURSE_UNIT')
    starting_dates = soup.find('div',class_='opasotsikot p-3')
    start_term = starting_dates.find_all('div',class_="col-sm-8 col-lg-6")
    texts = [div.get_text(strip=True) for div in start_term]
    duration,start = texts[0],texts[1]
    years = float(re.search(r"(\d+\.?\d*) vuotta", duration).group(1))  # Extract the years as a float
    total_ects = int(re.search(r"\((\d+) op\)", duration).group(1))  # Extract the ECTS as an integer
    class_info = {'start period':start, "total_ects":total_ects, "duration_years":years}
    # Dictionary to hold course information 
    courses_schedule = {'info':class_info}
    optional_courses = {}

    # Iterate through each course unit
    for row in course_units:
        # Extract course code, name ects
        course_code = row.find('td', class_='koodi').get_text(strip=True)
        course_name = row.find('td', class_='nimi').get_text(strip=True)
        course_etcs = row.find('td', class_='laajuus').get_text(strip=True)
        course_info_url = row.find('a').get('href')
        #course_info = get_detail(course_info_url)


        # List to store periods for the current course
        periods = []
        optional = []
        # Iterate through the td elements in the row
        for index, cell in enumerate(row.find_all('td')):
            # Check for the timings_periodOfYear class
            if 'timings_periodOfYear' in cell.get('class', []):
                value = cell.get_text(strip=True)  # Get the text content, stripping whitespace
                if value:  # Only add non-empty values
                    periods.append((index))  # Store index and value
            else:
                value = cell.get_text(strip=True)
                if value and value not in [course_code, course_name, course_etcs]:  # Avoid adding duplicates
                    optional.append(value)

        # Store the course code, name, and planned periods in the dictionary
        if periods:  # Only add courses with planned periods
            courses_schedule[course_code] = {
                'name': course_name,
                'periods': periods,
                'ects': course_etcs,
                'href': course_info_url
            }
        else: # Add optional courses without planned periods
            optional_courses[course_code] = {
                'name': course_name,
                'periods': [0],
                'ects': course_etcs,
                'href': course_info_url

            }
    # Destroy duplicates (Is there a better method?)
    duplicates = courses_schedule.keys()
    for course in duplicates:
        optional_courses.pop(course, None)
    combined_courses = {**courses_schedule, **optional_courses}
    
    return combined_courses
    # Display the results for debug


# def save_json(courses):
#     """
#     Saves to temp_json.json
#     """
#     path = os.path.join('..','..','temp_json.json')

#     with open(path,'w',encoding='utf-8') as f:
#         json.dump(courses,f, ensure_ascii=False, indent=4)
def save_json(courses):
    """
    Saves to temp_json.json
    """
    path = os.path.join('/app', 'temp_json.json')  # Ensure the file is saved in /app
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(courses, f, ensure_ascii=False, indent=4)

def save_element(page):
    """
    Needs request response object, this changes it to response.text object

    Can be used to save html site for inspecting.

    """
    soup = BeautifulSoup(page.text, 'html.parser')
    with open('temp_html.txt','w',) as f:
        f.write(soup.prettify())

def get_links(url):
    """
    Needs url that has every course in it, like: https://opinto-opas.kamk.fi/

    Gets all links to courses what are not 'other' or 'offerings'.

    returns list of links ('href')
    """
    page = get_page(url)
    soup = BeautifulSoup(page.text,"html.parser")
    links = soup.find_all('a',class_="menuItemLink")
    refs = []
    for link in links:
        refs.append(link.get('href'))

    # Remove 'other' and 'offerings', since they dont include groups or classes
    refs = [link for link in refs if 'offerings' not in link.lower() and 'other' not in link.lower()]
    return refs

def get_groups(url):
    """
    Gets class id and course page link where to get all courses belonging to this class.

    Needs url that points to one area of studies where to get all classes, like: https://opinto-opas.kamk.fi/68146/fi/68530/68531

    returns list of dictionaries

    ```[
        classID: href,
        nextClassID: href,
    ]
    ```
    """
    page = get_page(url)
    soup = BeautifulSoup(page.text, 'html.parser')
    suunnitelmat = soup.find_all(id='opetussuunnitelmat')
    #print(suunnitelmat)
    all_links = []
    
    for suunnitelma in suunnitelmat:
        # Find all <a> tags within the suunnitelmat div
        links = suunnitelma.find_all('a')  # Get all <a> tags inside the selected div

        for link_tag in links:
            link = link_tag.get('href')  # Get the href attribute
            classname = link_tag.text.strip()  # Get the text and strip whitespace
            
            # Append the class name and link to the list
            all_links.append({'class': classname, 'href': link})
    return all_links

    #save_element(page)

def get_page(url,timeout=30):
    """
    Uses requests library to get desired page.

    returns 'response' as 'page'

    basicly same as:
    ```
    import requests
    response = requests.get(url)
    ```
    """
    page = requests.get(url,timeout=timeout)
    return page

def exec_scraping(url='https://opinto-opas.kamk.fi/'):
    """
    Runs scraping for courseplans.

    creates json object
    """
    links = get_links(url)  # Get the list of links
    if not links:
        raise RuntimeError(
            f"No course links found at {url}. The site may block automated "
            "requests (it currently shows a JavaScript browser check). "
            "Seed the database instead: python -m modules.populate_db data/seed_courseplans.json"
        )
    data = {}

   
    for link in tqdm(links, desc="Processing links", unit="link"):
        grps = get_groups(link)  # Get the groups for each link

        
        for grp in tqdm(grps, desc="Processing groups", unit="group", leave=False):
            
            data[grp['class']] = parse_courses(grp['href'])

    # Save the collected data to a JSON file
    save_json(data)

def get_detail(url='https://opinto-opas.kamk.fi/68146/fi/68087/68097/455/0/14880'):
    """
    Parses details from site
    """
    page = get_page(url)
    soup = BeautifulSoup(page.text,'html.parser')
    course_unit_div = soup.find(id="courseunitDescriptions")
    return course_unit_div

def remove_duplicates(hrefs):
    unique_hrefs = {frozenset(href.items()): href for href in hrefs}.values()  # Use frozenset for hashability
    return list(unique_hrefs)

def get_info():
    from modules.db_functions import get_hrefs
    import asyncio
    """
    Gets detailed info from courseplan site.

    Saves it in <h4>title</h4>
                <p>text, more text</p>
    to database, so api can fetch full text from db and display it on site.

    This tooks a long time ~1:30h
    """
    hrefs = asyncio.run(get_hrefs())
    hrefs = remove_duplicates(hrefs)
    data = {}
    for item in tqdm(hrefs, desc='Details',unit='detail',leave=False):
        link = item['href']
        course_id = item['course_id']
        info = get_detail(link)

        data[course_id] = str(info)
    save_json(data)



if __name__ == "__main__":
    exec_scraping()
    get_info()