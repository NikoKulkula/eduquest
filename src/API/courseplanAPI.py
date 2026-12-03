from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from typing import Optional, List
import asyncpg
import bcrypt
import logging
import asyncio
import os
import re
from pydantic import Field, field_validator
from modules.db_functions import (
    get_course_plan, get_classes, get_class_info, 
    get_info, create_user, update_user_profile,
    save_completed_courses, get_connect
)
from modules.course_fetcher import CourseFetchError, fetch_completed_courses
from modules import moocfi, opintopolku
from API.auth import create_access_token, get_current_user_id, require_same_user
from API.rate_limit import limit_auth
from API.calendar import router as calendar_router
from API.budget import router as budget_router
from API.assistant import router as assistant_router
from API.reviews import router as reviews_router
from API.electives import router as electives_router
from API.progress import router as progress_router
from API.curriculum import router as curriculum_router
from API.xp import router as xp_router
# INFO by default; DEBUG only when explicitly asked for (LOG_LEVEL=DEBUG in .env)
logging.basicConfig(level=os.getenv('LOG_LEVEL', 'INFO').upper())
# urllib3 logs full request URLs at DEBUG, which would include Koski share links
logging.getLogger('urllib3').setLevel(logging.WARNING)
logger = logging.getLogger(__name__)
from contextlib import asynccontextmanager

from API.assistant import warm_up_model
from modules.migrations import migrate_on_startup


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Bring the database schema up to date before serving requests. A failing migration
    # stops the start-up, so the API never runs against a half-upgraded schema.
    if os.getenv('DB_MIGRATE', '1') == '1':
        await migrate_on_startup()
    # Load the language model in the background so the API is ready at once
    task = asyncio.create_task(warm_up_model())
    # Load the elective course lists in the background too. A list saved on disk is reused,
    # so restarting the API doesn't fetch anything from Opintopolku or mooc.fi while it is fresh.
    if os.getenv('ELECTIVES_WARMUP', '1') == '1':
        opintopolku.catalogue.refresh_in_background()
        moocfi.catalogue.refresh_in_background()
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)

# The app's own addresses: the Docker setup (nginx on port 80) and the Vite dev server
DEFAULT_CORS_ORIGINS = 'http://localhost,http://127.0.0.1,http://localhost:5173,http://127.0.0.1:5173'


def cors_origins() -> list[str]:
    """Browsers may call the API only from these addresses (CORS_ORIGINS in .env, comma-separated)."""
    configured = os.getenv('CORS_ORIGINS') or DEFAULT_CORS_ORIGINS
    return [origin.strip().rstrip('/') for origin in configured.split(',') if origin.strip()]


# The login token travels in the Authorization header, never in a cookie: no credentials needed
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=False,
    allow_methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allow_headers=['Authorization', 'Content-Type'],
)

app.include_router(calendar_router)
app.include_router(budget_router)
app.include_router(assistant_router)
app.include_router(reviews_router)
app.include_router(electives_router)
app.include_router(progress_router)
app.include_router(curriculum_router)
app.include_router(xp_router)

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


class CompletedCourse(BaseModel):
    course_name: str
    institution: str
    credits: float
    completion_date: str

# These are async and await the queries: as plain functions with asyncio.run() each call
# started a new event loop in a worker thread
@app.get("/classes")
async def read_root():
    logger.debug("Fetching all classes")
    data = await get_classes()
    logger.debug(f"Retrieved {len(data)} classes")
    return data

@app.get("/{classID}")
async def read_smth(classID: str):
    logger.debug(f"Fetching courses for class: {classID}")
    data = await get_course_plan(classID)
    logger.debug(f"Retrieved {len(data)} courses for class {classID}")
    return data

@app.get("/{classID}/info")
async def read_class_info(classID: str):
    logger.debug(f"Fetching info for class: {classID}")
    data = await get_class_info(classID)
    logger.debug(f"Retrieved class info: {data}")
    return data

@app.get("/info/{course_id}/")
async def read_course_info(course_id: str):
    logger.debug(f"Fetching info for course: {course_id}")
    data = await get_info(course_id)
    logger.debug(f"Retrieved course info: {data}")
    return data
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
    # Map database errors to messages that are safe to show to the user.
    # Their own text includes the whole row (password hash, share link), so it is never logged or returned.
    try:
        updated_user = await update_user_profile(user_id, data)
    except asyncpg.UniqueViolationError:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    except asyncpg.CheckViolationError as e:
        if getattr(e, 'constraint_name', None) == 'valid_course_link':
            raise HTTPException(status_code=400, detail="Invalid Opintopolku share link")
        raise HTTPException(status_code=400, detail="Invalid email address")
    except LookupError:
        raise HTTPException(status_code=404, detail="User not found")
    except Exception as e:
        logger.error("Error updating user %s: %s", user_id, type(e).__name__)
        raise HTTPException(status_code=500, detail="Could not update the profile, please try again")

    if data.get('courseLink'):
        try:
            # requests is blocking: run it in a thread so other API calls keep working
            completed_courses = await asyncio.to_thread(fetch_completed_courses, data['courseLink'])
        except CourseFetchError as e:
            # Its messages are written to be shown and never include the link
            raise HTTPException(status_code=400, detail=str(e))
        logger.debug(f"Found {len(completed_courses)} completed courses")

        try:
            await save_completed_courses(user_id, completed_courses)
        except Exception as e:
            logger.error("Saving completed courses failed for user %s: %s", user_id, type(e).__name__)
            raise HTTPException(status_code=500, detail="Could not save your courses, please try again")
        logger.debug("Saved completed courses to database")

    return updated_user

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