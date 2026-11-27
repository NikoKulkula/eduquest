"""
Database functions for the budget (receipts and their line items).

Every query is scoped to user_id. A receipt and its items are always
written in one transaction, so a receipt is never saved half-way.
"""
from datetime import date
from typing import Optional

from DB.connect import get_connect

RECEIPT_COLUMNS = """
    id, store_name, store_chain, location, purchase_date, purchase_time,
    total, payment_method, currency, source, image_path
"""
ITEM_COLUMNS = "name, quantity, unit, unit_price, line_total, discount, category, vat_rate"
ITEM_FIELDS = [c.strip() for c in ITEM_COLUMNS.split(',')]


async def _items_by_receipt(conn, receipt_ids: list[int]) -> dict[int, list[dict]]:
    if not receipt_ids:
        return {}
    rows = await conn.fetch(
        f"""
        SELECT receipt_id, {ITEM_COLUMNS} FROM receipt_items
        WHERE receipt_id = ANY($1::int[])
        ORDER BY receipt_id, position
        """,
        receipt_ids,
    )
    grouped: dict[int, list[dict]] = {rid: [] for rid in receipt_ids}
    for row in rows:
        item = dict(row)
        grouped[item.pop('receipt_id')].append(item)
    return grouped


async def _insert_items(conn, receipt_id: int, items: list[dict]) -> None:
    for position, item in enumerate(items):
        await conn.execute(
            f"""
            INSERT INTO receipt_items (receipt_id, position, {ITEM_COLUMNS})
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            """,
            receipt_id, position, *(item.get(f) for f in ITEM_FIELDS),
        )


async def list_receipts(user_id: int, start: Optional[date] = None, end: Optional[date] = None) -> list[dict]:
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            f"""
            SELECT {RECEIPT_COLUMNS} FROM receipts
            WHERE user_id = $1
              AND ($2::date IS NULL OR purchase_date >= $2)
              AND ($3::date IS NULL OR purchase_date <= $3)
            ORDER BY purchase_date DESC, purchase_time DESC NULLS LAST, id DESC
            """,
            user_id, start, end,
        )
        receipts = [dict(r) for r in rows]
        items = await _items_by_receipt(conn, [r['id'] for r in receipts])
        for r in receipts:
            r['items'] = items[r['id']]
        return receipts
    finally:
        await conn.close()


async def get_receipt(user_id: int, receipt_id: int) -> Optional[dict]:
    conn = await get_connect()
    try:
        row = await conn.fetchrow(
            f"SELECT {RECEIPT_COLUMNS} FROM receipts WHERE id = $1 AND user_id = $2",
            receipt_id, user_id,
        )
        if not row:
            return None
        receipt = dict(row)
        receipt['items'] = (await _items_by_receipt(conn, [receipt_id]))[receipt_id]
        return receipt
    finally:
        await conn.close()


async def create_receipt(user_id: int, receipt: dict) -> dict:
    conn = await get_connect()
    try:
        async with conn.transaction():
            receipt_id = await conn.fetchval(
                """
                INSERT INTO receipts (user_id, store_name, store_chain, location, purchase_date,
                                      purchase_time, total, payment_method, currency, source,
                                      image_path, ocr_text)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                RETURNING id
                """,
                user_id, receipt['store_name'], receipt.get('store_chain'), receipt.get('location'),
                receipt['purchase_date'], receipt.get('purchase_time'), receipt.get('total'),
                receipt.get('payment_method'), receipt.get('currency', 'EUR'), receipt.get('source', 'manual'),
                receipt.get('image_path'), receipt.get('ocr_text'),
            )
            await _insert_items(conn, receipt_id, receipt.get('items', []))
    finally:
        await conn.close()
    return await get_receipt(user_id, receipt_id)


async def update_receipt(user_id: int, receipt_id: int, receipt: dict) -> Optional[dict]:
    """Replaces the receipt's fields and all of its items. None if not found / not the user's."""
    conn = await get_connect()
    try:
        async with conn.transaction():
            updated = await conn.fetchval(
                """
                UPDATE receipts
                SET store_name = $3, store_chain = $4, location = $5, purchase_date = $6,
                    purchase_time = $7, total = $8, payment_method = $9, currency = $10,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $1 AND user_id = $2
                RETURNING id
                """,
                receipt_id, user_id, receipt['store_name'], receipt.get('store_chain'),
                receipt.get('location'), receipt['purchase_date'], receipt.get('purchase_time'),
                receipt.get('total'), receipt.get('payment_method'), receipt.get('currency', 'EUR'),
            )
            if updated is None:
                return None
            await conn.execute("DELETE FROM receipt_items WHERE receipt_id = $1", receipt_id)
            await _insert_items(conn, receipt_id, receipt.get('items', []))
    finally:
        await conn.close()
    return await get_receipt(user_id, receipt_id)


async def delete_receipt(user_id: int, receipt_id: int) -> Optional[dict]:
    """Returns {'image_path': ...} of the deleted receipt (to remove its photo), None if not found."""
    conn = await get_connect()
    try:
        row = await conn.fetchrow(
            "DELETE FROM receipts WHERE id = $1 AND user_id = $2 RETURNING image_path",
            receipt_id, user_id,
        )
        return dict(row) if row else None
    finally:
        await conn.close()


async def get_receipt_image_id(user_id: int, receipt_id: int) -> Optional[str]:
    conn = await get_connect()
    try:
        return await conn.fetchval(
            "SELECT image_path FROM receipts WHERE id = $1 AND user_id = $2", receipt_id, user_id,
        )
    finally:
        await conn.close()


async def daily_totals(user_id: int, start: Optional[date] = None, end: Optional[date] = None) -> list[dict]:
    """Spending per day. A receipt without a total counts the sum of its items."""
    conn = await get_connect()
    try:
        rows = await conn.fetch(
            """
            SELECT r.purchase_date AS day,
                   SUM(COALESCE(r.total, items.sum, 0)) AS total,
                   COUNT(*) AS receipts
            FROM receipts r
            LEFT JOIN (
                SELECT receipt_id, SUM(line_total) AS sum FROM receipt_items GROUP BY receipt_id
            ) items ON items.receipt_id = r.id
            WHERE r.user_id = $1
              AND ($2::date IS NULL OR r.purchase_date >= $2)
              AND ($3::date IS NULL OR r.purchase_date <= $3)
            GROUP BY r.purchase_date
            ORDER BY r.purchase_date
            """,
            user_id, start, end,
        )
        return [dict(r) for r in rows]
    finally:
        await conn.close()


async def get_daily_goal(user_id: int):
    conn = await get_connect()
    try:
        return await conn.fetchval("SELECT daily_budget_goal FROM users WHERE id = $1", user_id)
    finally:
        await conn.close()


async def set_daily_goal(user_id: int, goal):
    conn = await get_connect()
    try:
        return await conn.fetchval(
            "UPDATE users SET daily_budget_goal = $2 WHERE id = $1 RETURNING daily_budget_goal",
            user_id, goal,
        )
    finally:
        await conn.close()


async def all_image_ids() -> set[str]:
    """Photo ids linked to any receipt (all users), for cleaning up unsaved scans."""
    conn = await get_connect()
    try:
        rows = await conn.fetch("SELECT image_path FROM receipts WHERE image_path IS NOT NULL")
        return {r['image_path'] for r in rows}
    finally:
        await conn.close()
