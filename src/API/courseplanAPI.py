from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from typing import Optional, List
import bcrypt
import logging
import asyncio
from modules.db_functions import (
    get_course_plan, get_classes, get_class_info, 
    get_info, create_user, update_user_profile,
    save_completed_courses, get_connect
)
from modules.course_fetcher import fetch_completed_courses
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)
app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class LoginData(BaseModel):
    email: str
    password: str

class RegisterData(BaseModel):
    name: str
    email: str
    password: str
    classId: str

class UpdateUserData(BaseModel):
    name: str
    email: str
    courseLink: Optional[HttpUrl] = None

class CompletedCourse(BaseModel):
    course_name: str
    institution: str
    credits: float
    completion_date: str

@app.get("/classes")
def read_root():
    logger.debug("Fetching all classes")
    data = asyncio.run(get_classes())
    logger.debug(f"Retrieved {len(data)} classes")
    return data

@app.get("/{classID}")
def read_smth(classID: str):
    logger.debug(f"Fetching courses for class: {classID}")
    data = asyncio.run(get_course_plan(classID))
    logger.debug(f"Retrieved {len(data)} courses for class {classID}")
    return data

@app.get("/{classID}/info")
def read_class_info(classID: str):
    logger.debug(f"Fetching info for class: {classID}")
    data = asyncio.run(get_class_info(classID))
    logger.debug(f"Retrieved class info: {data}")
    return data

@app.get("/info/{course_id}/")
def read_course_info(course_id: str):
    logger.debug(f"Fetching info for course: {course_id}")
    data = asyncio.run(get_info(course_id))
    logger.debug(f"Retrieved course info: {data}")
    return data
@app.post("/auth/register")
async def register(data: RegisterData):
    try:
        # Hash the password
        password_hash = bcrypt.hashpw(data.password.encode(), bcrypt.gensalt())
        
        # Create user data dictionary
        user_data = {
            'name': data.name,
            'email': data.email,
            'password_hash': password_hash.decode(),
            'class_id': data.classId
        }
        
        # Create user in database
        user = await create_user(user_data)
        return user
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/auth/login")
async def login(data: LoginData):
    try:
        conn = await get_connect()
        # Get user from database
        user = await conn.fetchrow(
            "SELECT * FROM users WHERE email = $1",
            data.email
        )
        
        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        # Verify password
        if not bcrypt.checkpw(data.password.encode(), user['password_hash'].encode()):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        # Update last login
        await conn.execute(
            "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1",
            user['id']
        )
        
        # Return user data (excluding password hash)
        return {
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'classId': user['class_id'],
                'courseLink': user['course_link']
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        await conn.close()

@app.put("/users/{user_id}")
async def update_user(user_id: int, data: dict):
    logger.debug(f"Updating user {user_id} with data: {data}")
    try:
        updated_user = await update_user_profile(user_id, data)
        logger.debug(f"User updated: {updated_user}")
        
        if 'courseLink' in data and data['courseLink']:
            try:
                logger.debug(f"Fetching completed courses from: {data['courseLink']}")
                completed_courses = fetch_completed_courses(data['courseLink'])
                logger.debug(f"Found {len(completed_courses)} completed courses")
                
                await save_completed_courses(user_id, completed_courses)
                logger.debug("Saved completed courses to database")
            except Exception as e:
                logger.error(f"Error processing completed courses: {str(e)}")
                raise HTTPException(status_code=400, detail=str(e))
        
        return updated_user
    except Exception as e:
        logger.error(f"Error updating user: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/users/{user_id}/completed-courses", response_model=List[CompletedCourse])
async def get_user_completed_courses(user_id: int):
    conn = await get_connect()
    try:
        q = """
        SELECT course_name, institution, credits, completion_date
        FROM completed_courses
        WHERE user_id = $1
        ORDER BY completion_date DESC
        """
        data = await conn.fetch(q, user_id)
        return [dict(row) for row in data]
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        await conn.close()