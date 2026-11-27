"""
Here should be all populating functions for database.
"""

import os
import asyncio
import json
from DB.connect import get_connect

def get_project_root():
    """
    Returns path of root.

    Made to get files from any location (Where this script is run)
    """
    """Returns the absolute path to the root of the project."""
    return os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def get_sql_schema(filename):
    """
    Gets sql query from file.

    Insert its filename, and this will find it under DB folder.

    Retruns query.
    """
    root = get_project_root()
    path = os.path.join(root,'src','DB',filename)
    with open(path,'r') as f:
        query = f.read()
    return query

def read_json_file(filename):
    """
    Reads json file and returns it

    Give filename or path from root dir
    ```#Get file from root folder
    data = read_json_file('file_in_root.json')

    #Get file from src/API
    data = read_json_file('src/API/json_file_under_API_folder.json')
    ```
    Returns json data as dict
    """
    # root = get_project_root()
    # filepath = os.path.join(root,filename)
    # with open(filepath,'r') as f:
    #     data = json.load(f)
    # return data
    filepath = os.path.join('/app', filename)
    with open(filepath, 'r') as f:
        data = json.load(f)
    return data
async def populate_courseplans():
    """
    Reads temp_json.json file what has courseplans made with courseplanScraper

    Creates tables to database, and populates it.

    This deletes old tables if these exists
    """
    conn = await get_connect()

    tables_query = get_sql_schema('courseplan_schema.sql')
    print(tables_query)
    courses_data = read_json_file('temp_json.json')

    insert_class_q = """
                    INSERT INTO classes(class_id,start_date,total_ects,duration)
                    VALUES($1, $2, $3, $4)
    """

    insert_courses_q = """
                    INSERT INTO courses(course_id, class_id, name, periods, ects, href)
                    VALUES($1, $2, $3, $4, $5, $6)
"""
    
    await conn.execute(tables_query)
    print("Tables created, classes, courses")
    for key in courses_data.keys():
        await conn.execute(insert_class_q,key,
                           courses_data[key]['info']['start period'],
                           courses_data[key]['info']['total_ects'],
                           courses_data[key]['info']['duration_years'])
        
        course_entry = courses_data[key]
        for k in course_entry.keys():
            if k == 'info':
                continue
            courses = course_entry[k]
            await conn.execute(insert_courses_q,
                         k,
                         key,
                         courses['name'],
                         courses['periods'],
                         courses['ects'],
                         courses['href'])

    print("All data inserted to database!")
    await conn.close()
    
async def populate_details():
    conn = await get_connect()
    details = read_json_file('temp_json.json')
    q = """
    INSERT INTO details (course_id, info)
    VALUES($1,$2)
    """
    for key in details.keys():
        await conn.execute(q,key,details[key])

if __name__ == "__main__":
    asyncio.run(populate_courseplans())
    asyncio.run(populate_details())