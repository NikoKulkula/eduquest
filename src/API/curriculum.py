"""
Curriculum upload: a student imports their class's curriculum from a study guide page they
saved in their browser. See modules/curriculum_import.py.
"""
import logging

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from API.rate_limit import limit_curriculum
from modules import curriculum_import
from modules.curriculum_import import CurriculumError

logger = logging.getLogger(__name__)
router = APIRouter(prefix='/curriculum', tags=['curriculum'])

MAX_BYTES = 5 * 1024 * 1024


@router.post('/import')
async def import_curriculum(file: UploadFile = File(...), user_id: int = Depends(limit_curriculum)):
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail='The file is too large (max 5 MB)')
    try:
        parsed = curriculum_import.parse_curriculum_page(data.decode('utf-8', errors='replace'))
    except CurriculumError as e:
        raise HTTPException(status_code=422, detail=str(e))

    # Only the student's own class: nobody can replace another class's curriculum
    own_class = (await curriculum_import.class_of(user_id) or '').upper()
    if parsed['class_id'] != own_class:
        raise HTTPException(status_code=422, detail='This curriculum page is for another class than yours')

    try:
        await curriculum_import.save_curriculum(parsed)
    except Exception as e:
        logger.error('Saving the curriculum failed: %s', type(e).__name__)
        raise HTTPException(status_code=500, detail='Could not save the curriculum, please try again')
    logger.info('Curriculum imported for a class (%d courses)', len(parsed['courses']))
    return {
        'class_id': parsed['class_id'],
        'courses': len(parsed['courses']),
        'total_credits': parsed['info']['total_ects'],
        'start': parsed['info']['start period'],
    }
