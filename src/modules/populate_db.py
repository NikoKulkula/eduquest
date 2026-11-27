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


def read_json_file(filename):
    """
    Reads a JSON file and returns it as a dict.

    `filename` may be absolute or relative to the project root
    (/app inside the Docker container).
    """
    filepath = filename if os.path.isabs(filename) else os.path.join(get_project_root(), filename)
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)


async def populate_courseplans(filename='temp_json.json'):
    """
    Upserts classes and courses from a courseplan JSON file
    (made by courseplanScraper, or data/seed_courseplans.json).

    Tables are NOT dropped: the schema is created once by PostgreSQL's
    docker-entrypoint-initdb.d, so users and their data survive a re-populate.
    """
    courses_data = read_json_file(filename)
    if not courses_data:
        raise ValueError(f"{filename} contains no classes, nothing to populate")

    insert_class_q = """
        INSERT INTO classes(class_id, start_date, total_ects, duration)
        VALUES($1, $2, $3, $4)
        ON CONFLICT (class_id) DO UPDATE
        SET start_date = EXCLUDED.start_date,
            total_ects = EXCLUDED.total_ects,
            duration = EXCLUDED.duration
    """
    insert_courses_q = """
        INSERT INTO courses(course_id, class_id, name, periods, ects, href)
        VALUES($1, $2, $3, $4, $5, $6)
        ON CONFLICT (course_id, class_id) DO UPDATE
        SET name = EXCLUDED.name, periods = EXCLUDED.periods,
            ects = EXCLUDED.ects, href = EXCLUDED.href
    """

    conn = await get_connect()
    try:
        async with conn.transaction():
            for class_id, entry in courses_data.items():
                info = entry['info']
                await conn.execute(insert_class_q, class_id, info['start period'],
                                   info['total_ects'], info['duration_years'])
                for course_id, course in entry.items():
                    if course_id == 'info':
                        continue
                    await conn.execute(insert_courses_q, course_id, class_id,
                                       course['name'], course['periods'],
                                       course['ects'], course['href'])
    finally:
        await conn.close()
    print(f"Upserted {len(courses_data)} classes from {filename}")


async def populate_details(filename='temp_json.json'):
    conn = await get_connect()
    details = read_json_file(filename)
    q = """
        INSERT INTO details (course_id, info) VALUES($1, $2)
        ON CONFLICT (course_id) DO UPDATE SET info = EXCLUDED.info
    """
    try:
        for key, info in details.items():
            await conn.execute(q, key, info)
    finally:
        await conn.close()


if __name__ == "__main__":
    # Seed the database from a JSON file without scraping:
    #   python -m modules.populate_db data/seed_courseplans.json
    import sys
    asyncio.run(populate_courseplans(sys.argv[1] if len(sys.argv) > 1 else 'temp_json.json'))
