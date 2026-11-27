"""
Budget API tests. budget_db is replaced with an in-memory fake that keeps
the same ownership rule as the real SQL (user_id must match).
"""
import os
from decimal import Decimal

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.budget as budget_module  # noqa: E402
import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402

client = TestClient(api_module.app)
URL = '/budget/receipts'


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


class FakeBudgetDB:
    def __init__(self):
        self.goals = {}
        self.rows = {}
        self.next_id = 1
        self.saved = []   # what the API passed to the database layer

    def _out(self, row):
        return {k: v for k, v in row.items() if k != 'user_id'}

    async def list_receipts(self, user_id, start=None, end=None):
        return [self._out(r) for r in self.rows.values() if r['user_id'] == user_id]

    async def get_receipt(self, user_id, receipt_id):
        row = self.rows.get(receipt_id)
        return self._out(row) if row and row['user_id'] == user_id else None

    async def create_receipt(self, user_id, receipt):
        self.saved.append(receipt)
        row = {'id': self.next_id, 'user_id': user_id, 'source': 'manual', 'image_path': None, **receipt}
        row.pop('ocr_text', None)
        self.rows[self.next_id] = row
        self.next_id += 1
        return self._out(row)

    async def update_receipt(self, user_id, receipt_id, receipt):
        row = self.rows.get(receipt_id)
        if not row or row['user_id'] != user_id:
            return None
        row.update(receipt)
        return self._out(row)

    async def delete_receipt(self, user_id, receipt_id):
        row = self.rows.get(receipt_id)
        if not row or row['user_id'] != user_id:
            return None
        del self.rows[receipt_id]
        return {'image_path': row.get('image_path')}

    async def all_image_ids(self):
        return {r['image_path'] for r in self.rows.values() if r.get('image_path')}

    async def get_receipt_image_id(self, user_id, receipt_id):
        row = self.rows.get(receipt_id)
        return row.get('image_path') if row and row['user_id'] == user_id else None

    goals = {}

    async def get_daily_goal(self, user_id):
        return self.goals.get(user_id)

    async def set_daily_goal(self, user_id, goal):
        self.goals[user_id] = goal
        return goal

    async def daily_totals(self, user_id, start=None, end=None):
        days = {}
        for r in self.rows.values():
            if r['user_id'] == user_id:
                d = days.setdefault(r['purchase_date'], {'day': r['purchase_date'], 'total': Decimal('0'), 'receipts': 0})
                d['total'] += r['total'] or Decimal('0')
                d['receipts'] += 1
        return sorted(days.values(), key=lambda d: d['day'])


@pytest.fixture
def db(monkeypatch):
    fake = FakeBudgetDB()
    monkeypatch.setattr(budget_module, 'budget_db', fake)
    return fake


RECEIPT = {
    'store_name': 'K-Market Kauppakatu',
    'store_chain': 'K-Market',
    'purchase_date': '2026-11-27',
    'purchase_time': '17:42',
    'payment_method': 'card',
    'items': [
        {'name': 'Maito 1l', 'line_total': '1.15', 'category': 'Dairy & Eggs'},
        {'name': 'Banaani', 'quantity': '0.734', 'unit': 'kg', 'unit_price': '1.99',
         'line_total': '1.46', 'category': 'Fruit & Vegetables'},
        {'name': 'Pullopalautus', 'line_total': '-0.40', 'category': 'Deposit'},
    ],
}


def test_create_computes_total_from_items(db):
    response = client.post(URL, json=RECEIPT, headers=auth())
    assert response.status_code == 201
    body = response.json()
    assert body['total'] == '2.21'                 # 1.15 + 1.46 - 0.40, exact
    assert body['items'][1]['quantity'] == '0.734'
    assert isinstance(db.saved[0]['total'], Decimal)


def test_explicit_total_is_kept(db):
    # The printed total is the source of truth, even if items don't add up (OCR may miss a line)
    response = client.post(URL, json={**RECEIPT, 'total': '5.00'}, headers=auth())
    assert response.json()['total'] == '5.00'


def test_receipt_without_items(db):
    response = client.post(URL, json={'store_name': 'Lidl', 'purchase_date': '2026-11-26', 'total': '23.90'},
                           headers=auth())
    assert response.status_code == 201
    assert response.json()['items'] == []


def test_update_get_and_delete(db):
    client.post(URL, json=RECEIPT, headers=auth())
    updated = client.put(f'{URL}/1', json={**RECEIPT, 'store_name': 'K-Market Keskusta'}, headers=auth())
    assert updated.json()['store_name'] == 'K-Market Keskusta'
    assert client.get(f'{URL}/1', headers=auth()).status_code == 200
    assert client.delete(f'{URL}/1', headers=auth()).status_code == 204
    assert client.get(f'{URL}/1', headers=auth()).status_code == 404


def test_users_cannot_see_or_change_other_receipts(db):
    client.post(URL, json=RECEIPT, headers=auth(user_id=1))
    other = auth(user_id=2)
    assert client.get(URL, headers=other).json() == []
    assert client.get(f'{URL}/1', headers=other).status_code == 404
    assert client.put(f'{URL}/1', json=RECEIPT, headers=other).status_code == 404
    assert client.delete(f'{URL}/1', headers=other).status_code == 404
    assert len(db.rows) == 1


def test_daily_summary(db):
    client.post(URL, json=RECEIPT, headers=auth())
    client.post(URL, json={'store_name': 'Lidl', 'purchase_date': '2026-11-27', 'total': '10.00'}, headers=auth())
    summary = client.get('/budget/summary/daily', headers=auth()).json()
    assert summary == [{'day': '2026-11-27', 'total': '12.21', 'receipts': 2}]


def test_categories_are_public_list():
    categories = client.get('/budget/categories').json()
    assert 'Dairy & Eggs' in categories and 'Other' in categories


@pytest.mark.parametrize('method,url', [
    ('get', URL), ('post', URL), ('get', f'{URL}/1'), ('put', f'{URL}/1'),
    ('delete', f'{URL}/1'), ('get', '/budget/summary/daily'),
])
def test_requires_login(db, method, url):
    assert client.request(method, url, json=RECEIPT).status_code == 401


@pytest.mark.parametrize('bad', [
    {**RECEIPT, 'store_name': ''},
    {**RECEIPT, 'purchase_date': 'yesterday'},
    {**RECEIPT, 'payment_method': 'bitcoin'},
    {**RECEIPT, 'items': [{'name': 'x', 'line_total': '1.999'}]},          # 3 decimals in money
    {**RECEIPT, 'items': [{'name': 'x', 'line_total': '1', 'category': 'Toys'}]},
    {**RECEIPT, 'items': [{'name': 'x', 'line_total': '1', 'quantity': '0'}]},
    {'purchase_date': '2026-11-27'},                                       # store missing
])
def test_validates_input(db, bad):
    assert client.post(URL, json=bad, headers=auth()).status_code == 422


def test_daily_goal_set_read_and_clear(db):
    assert client.get('/budget/goal', headers=auth()).json() == {'daily_goal': None}
    assert client.put('/budget/goal', json={'daily_goal': '10.00'}, headers=auth()).json() == {'daily_goal': '10.00'}
    assert client.get('/budget/goal', headers=auth()).json() == {'daily_goal': '10.00'}
    assert client.get('/budget/goal', headers=auth(user_id=2)).json() == {'daily_goal': None}
    assert client.put('/budget/goal', json={'daily_goal': None}, headers=auth()).json() == {'daily_goal': None}


@pytest.mark.parametrize('bad', [{'daily_goal': '-1'}, {'daily_goal': '1.234'}, {'daily_goal': 'ten'}])
def test_daily_goal_validation(db, bad):
    assert client.put('/budget/goal', json=bad, headers=auth()).status_code == 422


def test_daily_goal_requires_login(db):
    assert client.get('/budget/goal').status_code == 401
    assert client.put('/budget/goal', json={'daily_goal': '5'}).status_code == 401


# --- Receipt scanning ----------------------------------------------------------

import io  # noqa: E402

from PIL import Image  # noqa: E402

import API.budget as budget_api  # noqa: E402


def _photo():
    buf = io.BytesIO()
    Image.new('RGB', (60, 100), 'white').save(buf, format='JPEG')
    return buf.getvalue()


@pytest.fixture
def scanner(monkeypatch, tmp_path):
    """Fake OCR + model; images go to a temp folder."""
    monkeypatch.setenv('RECEIPT_IMAGE_DIR', str(tmp_path))
    budget_api.scan_limiter.reset()

    async def fake_scan(image, categories):
        draft = {'store_name': 'Lidl', 'purchase_date': '2026-11-27', 'items': [], 'total': '3.50'}
        return draft, 'LIDL\nYHTEENSA 3,50', None

    monkeypatch.setattr(budget_api.receipt_ocr, 'scan_receipt', fake_scan)
    return tmp_path


def test_scan_returns_draft_and_stores_image(db, scanner):
    response = client.post('/budget/receipts/scan', files={'file': ('r.jpg', _photo(), 'image/jpeg')}, headers=auth())
    assert response.status_code == 200
    body = response.json()
    assert body['draft']['store_name'] == 'Lidl'
    assert (scanner / f"{body['image_id']}.jpg").exists()
    assert db.rows == {}   # a scan alone saves no receipt


def test_saving_scanned_receipt_links_image(db, scanner):
    scan = client.post('/budget/receipts/scan', files={'file': ('r.jpg', _photo(), 'image/jpeg')}, headers=auth()).json()
    created = client.post(URL, json={**scan['draft'], 'image_id': scan['image_id'], 'ocr_text': scan['ocr_text']},
                          headers=auth())
    assert created.status_code == 201
    assert created.json()['source'] == 'ocr'

    image = client.get(f"{URL}/{created.json()['id']}/image", headers=auth())
    assert image.status_code == 200 and image.headers['content-type'] == 'image/jpeg'
    # Other users can't fetch the photo
    assert client.get(f"{URL}/{created.json()['id']}/image", headers=auth(user_id=2)).status_code == 404

    # Deleting the receipt deletes the photo
    client.delete(f"{URL}/{created.json()['id']}", headers=auth())
    assert not (scanner / f"{scan['image_id']}.jpg").exists()


def test_scan_rejects_non_image(db, scanner):
    response = client.post('/budget/receipts/scan', files={'file': ('x.txt', b'hello', 'text/plain')}, headers=auth())
    assert response.status_code == 400


def test_unknown_image_id_is_rejected(db, scanner):
    response = client.post(URL, json={**RECEIPT, 'image_id': 'a' * 32}, headers=auth())
    assert response.status_code == 400


def test_scan_requires_login(scanner):
    assert client.post('/budget/receipts/scan', files={'file': ('r.jpg', _photo(), 'image/jpeg')}).status_code == 401


def test_scan_is_rate_limited(db, scanner, monkeypatch):
    monkeypatch.setattr(budget_api.scan_limiter, 'max_requests', 1)
    send = lambda: client.post('/budget/receipts/scan', files={'file': ('r.jpg', _photo(), 'image/jpeg')},  # noqa: E731
                               headers=auth()).status_code
    assert [send(), send()] == [200, 429]
