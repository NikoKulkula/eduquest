from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from typing import Optional, List
import asyncpg
import bcrypt
import logging
import asyncio
import os
import httpx
import re
from pydantic import Field, field_validator
from modules.db_functions import (
    get_course_plan, get_classes, get_class_info, 
    get_info, create_user, update_user_profile,
    save_completed_courses, get_connect
)
from modules.course_fetcher import fetch_completed_courses
from API.auth import create_access_token, get_current_user_id, require_same_user
from API.rate_limit import limit_ai, limit_auth
from API.calendar import router as calendar_router
from API.budget import router as budget_router
# INFO by default; DEBUG only when explicitly asked for (LOG_LEVEL=DEBUG in .env)
logging.basicConfig(level=os.getenv('LOG_LEVEL', 'INFO').upper())
# urllib3 logs full request URLs at DEBUG, which would include Koski share links
logging.getLogger('urllib3').setLevel(logging.WARNING)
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

app.include_router(calendar_router)
app.include_router(budget_router)

class LoginData(BaseModel):
    email: str
    password: str

PASSWORD_MIN_LENGTH = 8
CLASS_ID_PATTERN = re.compile(r'[A-Z0-9-]{2,20}')


class RegisterData(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=254)
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=72)  # bcrypt uses max 72 bytes
    classId: str

    @field_validator('classId')
    @classmethod
    def normalize_class_id(cls, value: str) -> str:
        # ' ttv22sai ' and 'TTV22SAI' must be the same class, or the curriculum won't match later
        value = value.strip().upper()
        if not CLASS_ID_PATTERN.fullmatch(value):
            raise ValueError('Class ID must be 2-20 letters, digits or dashes, e.g. TTV22SAI')
        return value

class UpdateUserData(BaseModel):
    name: str
    email: str
    courseLink: Optional[HttpUrl] = None

class AIChatCourse(BaseModel):
    course_name: str = Field(max_length=200)
    credits: float


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    completedCourses: List[AIChatCourse] = Field(default_factory=list, max_length=300)


OLLAMA_URL = os.getenv('OLLAMA_URL', 'http://localhost:11434')
OLLAMA_MODEL = os.getenv('OLLAMA_MODEL', 'llama3.2')
OLLAMA_TIMEOUT = float(os.getenv('OLLAMA_TIMEOUT', '120'))


def user_response(user: dict) -> dict:
    """Same user shape for login and register (camelCase, as the frontend expects)."""
    return {
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email'],
            'classId': user['class_id'],
            'courseLink': user.get('course_link'),
        },
        'token': create_access_token(user['id']),
    }


def build_ai_prompt(courses: List[AIChatCourse], message: str) -> str:
    """Builds the course assistant prompt on the server so clients cannot change it."""
    courses_list = "\n".join(f"- {c.course_name} ({c.credits} ECTS)" for c in courses) or "- (none yet)"
    return (
        "You are an AI course assistant helping a student with their educational journey.\n"
        "The student has completed the following courses:\n\n"
        f"{courses_list}\n\n"
        "Based on this information, provide personalized advice about their question:\n"
        f"{message}\n\n"
        "Keep your responses friendly, encouraging, and focused on the student's academic growth."
    )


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
@app.post("/ai/chat")
async def ai_chat(data: AIChatRequest, current_user_id: int = Depends(limit_ai)):
    """Proxies a chat message to Ollama. The browser never talks to Ollama directly."""
    payload = {
        'model': OLLAMA_MODEL,
        'prompt': build_ai_prompt(data.completedCourses, data.message),
        'stream': False,
    }
    try:
        async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT) as client:
            response = await client.post(f"{OLLAMA_URL}/api/generate", json=payload)
            response.raise_for_status()
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="AI service timed out")
    except httpx.HTTPError as e:
        logger.error("Ollama request failed: %s", e)
        raise HTTPException(status_code=502, detail="AI service unavailable")
    return {'response': response.json().get('response', '')}


@app.post("/auth/register", dependencies=[Depends(limit_auth)])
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
        return user_response(user)
    # Map database errors to messages that are safe to show to the user
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    except asyncpg.CheckViolationError:
        raise HTTPException(status_code=400, detail="Invalid email address")
    except Exception:
        logger.exception("Registration failed")
        raise HTTPException(status_code=500, detail="Registration failed, please try again")

@app.post("/auth/login", dependencies=[Depends(limit_auth)])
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
        
        # Return user data (excluding password hash) and a signed token
        return user_response(dict(user))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        await conn.close()

@app.put("/users/{user_id}")
async def update_user(user_id: int, data: dict, current_user_id: int = Depends(get_current_user_id)):
    require_same_user(user_id, current_user_id)
    try:
        updated_user = await update_user_profile(user_id, data)
        
        if 'courseLink' in data and data['courseLink']:
            try:
                # requests is blocking: run it in a thread so other API calls keep working
                completed_courses = await asyncio.to_thread(fetch_completed_courses, data['courseLink'])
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
async def get_user_completed_courses(user_id: int, current_user_id: int = Depends(get_current_user_id)):
    require_same_user(user_id, current_user_id)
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