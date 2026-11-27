-- Budget: receipts and their line items.
-- Money is NUMERIC(10,2), never float (0.1 + 0.2 != 0.3 in floating point).
-- New databases get this from courseplan_schema.sql; run this once on older ones:
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < src/DB/migrations/003_budget_receipts.sql
CREATE TABLE IF NOT EXISTS receipts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    store_name TEXT NOT NULL,
    store_chain TEXT,
    location TEXT,
    purchase_date DATE NOT NULL,
    purchase_time TIME,
    total NUMERIC(10, 2),
    payment_method TEXT CHECK (payment_method IN ('card', 'cash', 'mobile', 'other')),
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ocr')),
    image_path TEXT,
    ocr_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS receipts_user_date_idx ON receipts (user_id, purchase_date);

CREATE TABLE IF NOT EXISTS receipt_items (
    id SERIAL PRIMARY KEY,
    receipt_id INTEGER NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    quantity NUMERIC(10, 3) NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'pcs' CHECK (unit IN ('pcs', 'kg', 'l')),
    unit_price NUMERIC(10, 2),
    line_total NUMERIC(10, 2) NOT NULL,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'Other',
    vat_rate NUMERIC(4, 1)
);

CREATE INDEX IF NOT EXISTS receipt_items_receipt_idx ON receipt_items (receipt_id);
