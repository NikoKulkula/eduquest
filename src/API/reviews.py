"""
Course reviews API.

A student can rate a course only after completing it: the course must be in
their completed_courses, which come from their own Koski records. Reviews are
anonymous to other students. The user always comes from the JWT.
"""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field, field_validator

from API.auth import get_current_user_id
from API.rate_limit import limit_reviews
from modules import reviews_db, xp

router = APIRouter(prefix="/reviews", tags=["reviews"])


class ReviewIn(BaseModel):
    course_name: str = Field(min_length=1, max_length=300)
    difficulty: int = Field(ge=1, le=5)
    workload: int = Field(ge=1, le=5)
    tip: Optional[str] = Field(default=None, max_length=500)

    @field_validator('course_name')
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = ' '.join(value.split())
        if not value:
            raise ValueError('course_name must not be blank')
        return value

    @field_validator('tip')
    @classmethod
    def blank_tip_is_none(cls, value: Optional[str]) -> Optional[str]:
        # Shown as plain text in the browser; only trimmed here
        value = value.strip() if value else None
        return value or None


class ReviewOut(BaseModel):
    id: int
    course_name: str
    difficulty: int
    workload: int
    tip: Optional[str]
    updated_at: datetime


class CourseSummary(BaseModel):
    course_key: str
    course_name: str
    count: int
    difficulty: float
    workload: float


class PublicReview(BaseModel):
    """Another student's review: no name, no user id."""
    id: int
    difficulty: int
    workload: int
    tip: Optional[str]
    updated_at: datetime
    mine: bool
    reported: bool


class CourseReviews(BaseModel):
    summary: Optional[CourseSummary]
    reviews: list[PublicReview]


@router.get("/mine", response_model=list[ReviewOut])
async def my_reviews(user_id: int = Depends(get_current_user_id)):
    return await reviews_db.list_mine(user_id)


@router.put("", response_model=ReviewOut)
async def save_review(review: ReviewIn, user_id: int = Depends(limit_reviews)):
    key = reviews_db.course_key_of(review.course_name)
    if not await reviews_db.has_completed(user_id, key):
        raise HTTPException(status_code=403, detail="You can only review courses you have completed")
    saved = await reviews_db.upsert_review(user_id, review.course_name, key, review.model_dump())
    await xp.on_action(user_id, 'review_saved', course_key=key)
    return saved


@router.delete("/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_review(review_id: int, user_id: int = Depends(get_current_user_id)):
    if not await reviews_db.delete_review(user_id, review_id):
        # Same answer for "doesn't exist" and "not yours"
        raise HTTPException(status_code=404, detail="Review not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/summary", response_model=list[CourseSummary])
async def review_summaries(user_id: int = Depends(get_current_user_id)):
    return await reviews_db.summaries()


@router.get("/course", response_model=CourseReviews)
async def reviews_of_course(
    name: str = Query(min_length=1, max_length=300),
    user_id: int = Depends(get_current_user_id),
):
    key = reviews_db.course_key_of(name)
    reviews = await reviews_db.course_reviews(key, user_id)
    summary = next((s for s in await reviews_db.summaries() if s['course_key'] == key), None)
    return {'summary': summary, 'reviews': reviews}


@router.post("/{review_id}/report", status_code=status.HTTP_204_NO_CONTENT)
async def report_review(review_id: int, user_id: int = Depends(limit_reviews)):
    problem = await reviews_db.report_review(user_id, review_id)
    if problem == 'not_found':
        raise HTTPException(status_code=404, detail="Review not found")
    if problem == 'own':
        raise HTTPException(status_code=400, detail="You can't report your own review")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
