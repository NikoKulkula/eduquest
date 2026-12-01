"""Graduation progress for the logged-in student. See modules/progress.py for the calculation."""
import logging
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from API.auth import get_current_user_id
from modules import progress

logger = logging.getLogger(__name__)
router = APIRouter(prefix='/progress', tags=['progress'])


class DegreeSettings(BaseModel):
    """The student's own degree size and start, for classes that aren't in EduQuest."""
    degree_credits: Optional[int] = Field(default=None, ge=60, le=400)
    study_start: Optional[date] = None

    @field_validator('study_start')
    @classmethod
    def plausible_start(cls, value: Optional[date]) -> Optional[date]:
        if value is not None and not (date(1990, 1, 1) <= value <= date(date.today().year + 1, 12, 31)):
            raise ValueError('Start of studies must be between 1990 and next year')
        return value


async def _progress_of(user_id: int) -> dict:
    try:
        class_info, curriculum, completed, settings = await progress.load_progress_data(user_id)
    except Exception as e:
        # The error text can contain course rows, so log only its type
        logger.error('Loading progress failed: %s', type(e).__name__)
        raise HTTPException(status_code=500, detail='Could not load your progress, please try again')
    return progress.compute_progress(class_info, curriculum, completed, date.today(), settings)


@router.get('')
async def my_progress(user_id: int = Depends(get_current_user_id)):
    return await _progress_of(user_id)


@router.put('/settings')
async def save_settings(data: DegreeSettings, user_id: int = Depends(get_current_user_id)):
    """Saves the degree size and start, then returns the progress computed with them."""
    try:
        await progress.save_degree_settings(user_id, data.degree_credits, data.study_start)
    except Exception as e:
        logger.error('Saving degree settings failed: %s', type(e).__name__)
        raise HTTPException(status_code=500, detail='Could not save, please try again')
    return await _progress_of(user_id)
