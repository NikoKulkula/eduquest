"""
Budget API: the logged-in user's receipts, their line items and spending summaries.

Money is Decimal end to end and is serialized as a string ("12.50") so no
precision is lost on the way to the browser.
"""
import logging
from datetime import date, time
from decimal import Decimal
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, model_validator

from API.auth import get_current_user_id
from API.rate_limit import RateLimiter
from modules import budget_db, receipt_images, receipt_ocr, xp

router = APIRouter(prefix="/budget", tags=["budget"])
logger = logging.getLogger(__name__)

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


class ReceiptCreate(ReceiptIn):
    # Set when the receipt comes from a scan: links the stored photo and the OCR text
    image_id: Optional[str] = Field(default=None, pattern=r'^[0-9a-f]{32}$')
    ocr_text: Optional[str] = Field(default=None, max_length=receipt_ocr.MAX_OCR_CHARS)


class ScanResult(BaseModel):
    draft: dict
    image_id: str
    ocr_text: str
    warning: Optional[str] = None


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
async def create_receipt(receipt: ReceiptCreate, user_id: int = Depends(get_current_user_id)):
    data = receipt.model_dump(exclude={'image_id'})
    if receipt.image_id:
        if not receipt_images.image_path(receipt.image_id).exists():
            raise HTTPException(status_code=400, detail="Scanned image not found, scan the receipt again")
        data.update(source='ocr', image_path=receipt.image_id)
    created = await budget_db.create_receipt(user_id, data)
    await xp.on_action(user_id, 'receipt_created')
    return created


# OCR + language model is heavy: limit scans per user
scan_limiter = RateLimiter(max_requests=20, window_seconds=600)


@router.post("/receipts/scan", response_model=ScanResult)
async def scan_receipt(file: UploadFile = File(...), user_id: int = Depends(get_current_user_id)):
    """Reads a receipt photo and returns a draft for the user to review. Nothing is saved as a receipt yet."""
    scan_limiter.hit(f'user:{user_id}')
    data = await file.read(receipt_images.MAX_UPLOAD_BYTES + 1)
    try:
        image = receipt_images.load_image(data)
    except receipt_images.InvalidImageError as e:
        raise HTTPException(status_code=400, detail=str(e))

    image_id = receipt_images.save_image(image)
    draft, ocr_text, warning = await receipt_ocr.scan_receipt(image, CATEGORIES)

    # Housekeeping: remove photos of earlier scans that were never saved (older than a day)
    try:
        receipt_images.cleanup_unsaved(await budget_db.all_image_ids() | {image_id})
    except Exception:
        logger.exception("Cleaning up unsaved receipt photos failed")
    return {'draft': draft, 'image_id': image_id, 'ocr_text': ocr_text, 'warning': warning}


@router.get("/receipts/{receipt_id}/image")
async def get_receipt_image(receipt_id: int, user_id: int = Depends(get_current_user_id)):
    image_id = await budget_db.get_receipt_image_id(user_id, receipt_id)
    if not image_id or not receipt_images.image_path(image_id).exists():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(receipt_images.image_path(image_id), media_type='image/jpeg',
                        headers={'Cache-Control': 'private, max-age=3600'})


@router.put("/receipts/{receipt_id}", response_model=ReceiptOut)
async def update_receipt(receipt_id: int, receipt: ReceiptIn, user_id: int = Depends(get_current_user_id)):
    updated = await budget_db.update_receipt(user_id, receipt_id, receipt.model_dump())
    if updated is None:
        raise HTTPException(status_code=404, detail="Receipt not found")
    return updated


@router.delete("/receipts/{receipt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_receipt(receipt_id: int, user_id: int = Depends(get_current_user_id)):
    deleted = await budget_db.delete_receipt(user_id, receipt_id)
    if deleted is None:
        raise HTTPException(status_code=404, detail="Receipt not found")
    receipt_images.delete_image(deleted.get('image_path'))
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
