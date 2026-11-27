"""
Database functions
"""
import asyncio
from DB.connect import get_connect
import bcrypt

async def get_classes():
    conn = await get_connect()
    data = await conn.fetch("SELECT * FROM classes")
    data = [dict(d) for d in data]
    return data

async def get_course_plan(classID):
    conn = await get_connect()
    q = """
        SELECT * FROM courses WHERE class_id=$1
    """
    data = await conn.fetch(q,classID)
    data = [dict(d) for d in data]
    return data

async def get_class_info(classID):
    conn = await get_connect()
    q = """
        SELECT class_id,start_date,total_ects,duration 
        FROM classes
        WHERE class_id=$1
    """
    data = await conn.fetch(q,classID)
    data = [dict(d) for d in data]
    return data

async def get_info(course_id):
    conn = await get_connect()
    q = """
    SELECT * FROM details
    WHERE course_id = $1
    """
    data = await conn.fetch(q,course_id)
    data = [dict(d) for d in data]
    return data

async def create_user(user_data):
    conn = await get_connect()
    try:
        q = """
        INSERT INTO users (name, email, password_hash, class_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, email, class_id
        """
        result = await conn.fetchrow(
            q,
            user_data['name'],
            user_data['email'],
            user_data['password_hash'],
            user_data['class_id']
        )
        return dict(result)
    finally:
        await conn.close()

async def update_user_profile(user_id: int, user_data: dict):
    conn = await get_connect()
    try:
        q = """
        UPDATE users 
        SET name = $1, email = $2, course_link = $3, updated_at = CURRENT_TIMESTAMP
        WHERE id = $4
        RETURNING id, name, email, course_link
        """
        result = await conn.fetchrow(
            q,
            user_data['name'],
            user_data['email'],
            user_data.get('courseLink'),
            user_id
        )
        if not result:
            raise LookupError("User not found")
        return dict(result)
    # asyncpg errors are passed on unchanged: their text contains the whole row
    # (password hash, share link), so the API maps them to safe messages by type.
    finally:
        await conn.close()

async def save_completed_courses(user_id: int, courses: list):
    conn = await get_connect()
    try:
        # Start a transaction
        async with conn.transaction():
            # First, delete existing completed courses for this user
            await conn.execute("""
                DELETE FROM completed_courses WHERE user_id = $1
            """, user_id)
            
            # Then insert the new completed courses
            for course in courses:
                await conn.execute("""
                    INSERT INTO completed_courses 
                    (user_id, course_name, institution, credits, completion_date)
                    VALUES ($1, $2, $3, $4, $5)
                """, 
                user_id, 
                course['course_name'], 
                course['institution'], 
                course['credits'], 
                course['completion_date']
                )
    # Errors are passed on unchanged: their text can contain course details,
    # so the API logs only the error type and returns a fixed message.
    finally:
        await conn.close()

if __name__ == "__main__":
    d = asyncio.run(get_info('YA00BR53'))
    print(d)
    #d = asyncio.run(get_course_plan('TTV22SAI'))
    #d = asyncio.run(get_hrefs())

