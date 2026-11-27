"""
Budget API: the logged-in user's receipts, their line items and spending summaries.

Money is Decimal end to end and is serialized as a string ("12.50") so no
precision is lost on the way to the browser.
"""
from datetime import date, time
from decimal import Decimal
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field, model_validator

from API.auth import get_current_user_id
from modules import budget_db

router = APIRouter(prefix="/budget", tags=["budget"])

# Fixed list keeps categories consistent for analytics; OCR/AI must pick one of these
CATEGORIES = [
    'Dairy & Eggs', 'Meat & Fish', 'Fruit & Vegetables', 'Bakery', 'Dry Goods',
    'Frozen', 'Snacks & Sweets', 'Drinks', 'Alcohol', 'Household', 'Personal Care',
    'Ready Meals', 'Deposit', 'Other',
]
Category = Literal[
    'Dairy & Eggs', 'Meat & Fish', 'Fruit & Vegetables', 'Bakery', 'Dry Goods',
    'Frozen', 'Snacks & Sweets', 'Drinks', 'Alcohol', 'Household', 'Personal Care',
    'Ready Meals', 'Deposit', 'Other',
]

# Negative amounts are allowed: bottle deposit returns and refunds appear on receipts as minus lines
Money = Decimal


def money_field(**kwargs):
    return Field(max_digits=10, decimal_places=2, ge=Decimal('-99999999.99'), le=Decimal('99999999.99'), **kwargs)


class ReceiptItem(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    quantity: Decimal = Field(default=Decimal('1'), gt=0, max_digits=10, decimal_places=3)
    unit: Literal['pcs', 'kg', 'l'] = 'pcs'
    unit_price: Optional[Money] = money_field(default=None)
    line_total: Money = money_field()
    discount: Money = money_field(default=Decimal('0'))
    category: Category = 'Other'
    vat_rate: Optional[Decimal] = Field(default=None, ge=0, le=100, max_digits=4, decimal_places=1)


class ReceiptIn(BaseModel):
    store_name: str = Field(min_length=1, max_length=200)
    store_chain: Optional[str] = Field(default=None, max_length=100)
    location: Optional[str] = Field(default=None, max_length=200)
    purchase_date: date
    purchase_time: Optional[time] = None
    total: Optional[Money] = money_field(default=None)
    payment_method: Optional[Literal['card', 'cash', 'mobile', 'other']] = None
    currency: str = Field(default='EUR', min_length=3, max_length=3)
    items: list[ReceiptItem] = Field(default_factory=list, max_length=300)

    @model_validator(mode='after')
    def fill_total_from_items(self):
        # Only items entered: the receipt total is their sum
        if self.total is None and self.items:
            self.total = sum((i.line_total for i in self.items), Decimal('0'))
        return self


class ReceiptOut(ReceiptIn):
    id: int
    source: Literal['manual', 'ocr']
    image_path: Optional[str] = None


class DailyTotal(BaseModel):
    day: date
    total: Money
    receipts: int


@router.get("/categories", response_model=list[str])
async def list_categories():
    return CATEGORIES


@router.get("/receipts", response_model=list[ReceiptOut])
async def list_receipts(
    start: Optional[date] = None,
    end: Optional[date] = None,
    user_id: int = Depends(get_current_user_id),
):
    return await budget_db.list_receipts(user_id, start, end)


@router.get("/receipts/{receipt_id}", response_model=ReceiptOut)
async def get_receipt(receipt_id: int, user_id: int = Depends(get_current_user_id)):
    receipt = await budget_db.get_receipt(user_id, receipt_id)
    if receipt is None:
        raise HTTPException(status_code=404, detail="Receipt not found")
    return receipt


@router.post("/receipts", response_model=ReceiptOut, status_code=status.HTTP_201_CREATED)
async def create_receipt(receipt: ReceiptIn, user_id: int = Depends(get_current_user_id)):
    return await budget_db.create_receipt(user_id, receipt.model_dump())


@router.put("/receipts/{receipt_id}", response_model=ReceiptOut)
async def update_receipt(receipt_id: int, receipt: ReceiptIn, user_id: int = Depends(get_current_user_id)):
    updated = await budget_db.update_receipt(user_id, receipt_id, receipt.model_dump())
    if updated is None:
        raise HTTPException(status_code=404, detail="Receipt not found")
    return updated


@router.delete("/receipts/{receipt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_receipt(receipt_id: int, user_id: int = Depends(get_current_user_id)):
    if not await budget_db.delete_receipt(user_id, receipt_id):
        raise HTTPException(status_code=404, detail="Receipt not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/summary/daily", response_model=list[DailyTotal])
async def daily_summary(
    start: Optional[date] = None,
    end: Optional[date] = None,
    user_id: int = Depends(get_current_user_id),
):
    return await budget_db.daily_totals(user_id, start, end)


class DailyGoal(BaseModel):
    # None removes the goal
    daily_goal: Optional[Money] = Field(default=None, ge=0, max_digits=10, decimal_places=2)


@router.get("/goal", response_model=DailyGoal)
async def get_goal(user_id: int = Depends(get_current_user_id)):
    return {'daily_goal': await budget_db.get_daily_goal(user_id)}


@router.put("/goal", response_model=DailyGoal)
async def set_goal(goal: DailyGoal, user_id: int = Depends(get_current_user_id)):
    return {'daily_goal': await budget_db.set_daily_goal(user_id, goal.daily_goal)}
