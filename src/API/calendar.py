"""
Calendar API: the logged-in user's own tasks and notes.

The user is always taken from the JWT, never from the URL or body.
"""
from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from API.auth import get_current_user_id
from modules import calendar_db, xp

router = APIRouter(prefix="/calendar/events", tags=["calendar"])

EventType = Literal['deadline', 'exam', 'assignment', 'note', 'other']


class EventIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    event_date: date
    description: Optional[str] = Field(default=None, max_length=5000)
    event_type: EventType = 'other'
    completed: bool = False


class EventOut(EventIn):
    id: int


@router.get("", response_model=list[EventOut])
async def list_events(
    start: Optional[date] = None,
    end: Optional[date] = None,
    user_id: int = Depends(get_current_user_id),
):
    return await calendar_db.list_events(user_id, start, end)


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
async def create_event(event: EventIn, user_id: int = Depends(get_current_user_id)):
    created = await calendar_db.create_event(user_id, event.model_dump())
    await xp.on_action(user_id, 'event_created', event_date=event.event_date)
    return created


@router.put("/{event_id}", response_model=EventOut)
async def update_event(event_id: int, event: EventIn, user_id: int = Depends(get_current_user_id)):
    updated = await calendar_db.update_event(user_id, event_id, event.model_dump())
    if updated is None:
        # Same answer for "doesn't exist" and "not yours": don't reveal other users' ids
        raise HTTPException(status_code=404, detail="Event not found")
    if event.completed:
        await xp.on_action(user_id, 'event_completed', event_id=event_id)
    return updated


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(event_id: int, user_id: int = Depends(get_current_user_id)):
    if not await calendar_db.delete_event(user_id, event_id):
        raise HTTPException(status_code=404, detail="Event not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
