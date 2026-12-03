"""XP, daily quests, streak and achievements of the logged-in user. See modules/xp.py."""
from fastapi import APIRouter, Depends

from API.auth import get_current_user_id
from modules import xp

router = APIRouter(prefix='/xp', tags=['xp'])


@router.get('')
async def get_xp(user_id: int = Depends(get_current_user_id)):
    return await xp.overview(user_id)
