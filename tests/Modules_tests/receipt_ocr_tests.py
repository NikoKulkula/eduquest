import io

import pytest
from PIL import Image

from modules import receipt_images
from modules.receipt_ocr import normalize_draft

CATEGORIES = ['Dairy & Eggs', 'Fruit & Vegetables', 'Deposit', 'Other']


# --- normalize_draft: never trust the model's output ----------------------------

def test_normalizes_a_good_answer():
    raw = {
        'store_name': 'K-Market  Kauppakatu', 'store_chain': 'K-Market',
        'purchase_date': '27.11.2026', 'purchase_time': '17.42', 'total': 2.21,
        'payment_method': 'card',
        'items': [
            {'name': 'Maito 1l', 'line_total': 1.15, 'category': 'Dairy & Eggs'},
            {'name': 'Banaani', 'quantity': 0.734, 'unit': 'kg', 'unit_price': '1,99',
             'line_total': 1.46, 'category': 'Fruit & Vegetables'},
            {'name': 'Pullopalautus', 'line_total': -0.4, 'category': 'Deposit'},
        ],
    }
    draft = normalize_draft(raw, CATEGORIES)
    assert draft['store_name'] == 'K-Market Kauppakatu'      # whitespace collapsed
    assert draft['purchase_date'] == '2026-11-27'             # Finnish date format accepted
    assert draft['purchase_time'] == '17:42'
    assert draft['total'] == '2.21'
    assert [i['line_total'] for i in draft['items']] == ['1.15', '1.46', '-0.40']
    assert draft['items'][1]['quantity'] == '0.734'
    assert draft['items'][1]['unit_price'] == '1.99'          # decimal comma


def test_drops_or_fixes_invalid_values():
    raw = {
        'store_name': 123, 'purchase_date': '2026-13-45', 'purchase_time': '25:99',
        'total': 'lots', 'payment_method': 'bitcoin',
        'items': [
            {'name': '', 'line_total': 1},                         # no name -> dropped
            {'name': 'No price', 'line_total': None},               # no price -> dropped
            {'name': 'Toy', 'line_total': 5, 'category': 'Toys', 'unit': 'box', 'quantity': -3},
            'not an item',
        ],
    }
    draft = normalize_draft(raw, CATEGORIES)
    assert draft['store_name'] == ''
    assert draft['purchase_time'] is None
    assert draft['total'] is None
    assert draft['payment_method'] is None
    assert draft['items'] == [{
        'name': 'Toy', 'quantity': '1', 'unit': 'pcs', 'unit_price': '5.00',
        'line_total': '5.00', 'discount': '0.00', 'category': 'Other', 'vat_rate': None,
    }]


@pytest.mark.parametrize('raw', [None, [], 'text', {'items': 'nope'}])
def test_survives_garbage(raw):
    draft = normalize_draft(raw, CATEGORIES)
    assert draft['items'] == [] and draft['currency'] == 'EUR'


# --- receipt_images ---------------------------------------------------------------

def _png(width=50, height=80, exif_gps=False):
    buf = io.BytesIO()
    image = Image.new('RGB', (width, height), 'white')
    if exif_gps:
        exif = Image.Exif()
        exif[0x8825] = {1: 'N', 2: (60.0, 10.0, 0.0)}  # GPSInfo
        image.save(buf, format='JPEG', exif=exif)
    else:
        image.save(buf, format='PNG')
    return buf.getvalue()


def test_saved_image_has_no_metadata(tmp_path, monkeypatch):
    monkeypatch.setenv('RECEIPT_IMAGE_DIR', str(tmp_path))
    image = receipt_images.load_image(_png(exif_gps=True))
    image_id = receipt_images.save_image(image)
    saved = Image.open(receipt_images.image_path(image_id))
    assert saved.format == 'JPEG'
    assert not saved.getexif()          # GPS and all other EXIF data gone


def test_large_images_are_shrunk(tmp_path, monkeypatch):
    monkeypatch.setenv('RECEIPT_IMAGE_DIR', str(tmp_path))
    image = receipt_images.load_image(_png(width=5000, height=300))
    assert max(image.size) <= receipt_images.MAX_SIDE_PX


@pytest.mark.parametrize('data', [b'not an image', b'', b'GIF89a' + b'\x00' * 20])
def test_rejects_non_images(data):
    with pytest.raises(receipt_images.InvalidImageError):
        receipt_images.load_image(data)


def test_rejects_too_large_upload():
    with pytest.raises(receipt_images.InvalidImageError, match='too large'):
        receipt_images.load_image(b'0' * (receipt_images.MAX_UPLOAD_BYTES + 1))


@pytest.mark.parametrize('bad_id', ['../../etc/passwd', '', 'abc', 'A' * 32, '0' * 31 + '/'])
def test_image_id_cannot_escape_the_folder(bad_id):
    with pytest.raises(receipt_images.InvalidImageError):
        receipt_images.image_path(bad_id)


# --- parse_receipt_lines: rule-based reading of Finnish receipts ------------------

from modules.receipt_ocr import keyword_category, parse_receipt_lines  # noqa: E402

K_MARKET = """K-MARKET KAUPPAKATU
Kauppakatu 12, Kajaani
27.11.2026 17:42
MAITO 1L 1,15
RUISLEIPA 500G 2,49
BANAANI
0,734 kg x 1,99 e/kg 1,46
JUUSTO EDAM 450G 5,29
COCA-COLA 1,5L 2,39
PANTTI 0,40
PULLOPALAUTUS -0,40
YHTEENS? 12,78
KORTTI 12,78"""


def test_parses_k_market_receipt():
    raw = parse_receipt_lines(K_MARKET)
    assert raw['store_name'] == 'K-MARKET KAUPPAKATU'
    assert raw['store_chain'] == 'K-Market'
    assert raw['location'] == 'Kauppakatu 12, Kajaani'
    assert raw['purchase_date'] == '27.11.2026'
    assert raw['purchase_time'] == '17:42'
    assert str(raw['total']) == '12.78'          # 'YHTEENS?' = OCR misread of Ä
    assert raw['payment_method'] == 'card'

    names = [i['name'] for i in raw['items']]
    assert names == ['MAITO 1L', 'RUISLEIPA 500G', 'BANAANI', 'JUUSTO EDAM 450G',
                     'COCA-COLA 1,5L', 'PANTTI', 'PULLOPALAUTUS']
    banana = raw['items'][2]
    assert (str(banana['quantity']), banana['unit'], str(banana['unit_price']), str(banana['line_total'])) \
        == ('0.734', 'kg', '1.99', '1.46')
    # Deposit lines keep their printed sign and get their category from the rules
    assert [(str(i['line_total']), i.get('category')) for i in raw['items'][-2:]] \
        == [('0.40', 'Deposit'), ('-0.40', 'Deposit')]
    # Lines add up to the printed total
    assert sum(i['line_total'] for i in raw['items']) == raw['total']


def test_trailing_minus_counted_items_and_cash():
    raw = parse_receipt_lines("""LIDL KAJAANI
01.12.26 09:05
2 KPL x 1,00 2,00
MAIDOTON KAURAJUOMA 1,79
ALENNUS 0,30-
SUMMA 3,49
KATEINEN 5,00
VAIHTORAHA 1,51""")
    assert raw['store_chain'] == 'Lidl'
    assert raw['payment_method'] == 'cash'
    assert str(raw['total']) == '3.49'
    items = [(i['name'], str(i['line_total'])) for i in raw['items']]
    # 'MAIDOTON' must not be skipped because it contains 'AID'
    assert ('MAIDOTON KAURAJUOMA', '1.79') in items
    assert ('ALENNUS', '-0.30') in items
    counted = raw['items'][0]
    assert (str(counted['quantity']), counted['unit'], str(counted['unit_price'])) == ('2', 'pcs', '1.00')


def test_stops_at_total_and_ignores_payment_details():
    raw = parse_receipt_lines("""S-MARKET\nMAITO 1,15\nYHTEENSÄ 1,15\nVISA 1,15\nALV 14% 0,14\nAID A0000000031010""")
    assert [i['name'] for i in raw['items']] == ['MAITO']


@pytest.mark.parametrize('name,category', [
    ('MAITO 1L', 'Dairy & Eggs'), ('BANAANI', 'Fruit & Vegetables'), ('RUISLEIPÄ', 'Bakery'),
    ('KOFF OLUT 0,33L', 'Alcohol'), ('XYZ123', 'Other'),
])
def test_keyword_categories(name, category):
    assert keyword_category(name) == category


# --- categorize: keywords first, model only for the rest --------------------------

import asyncio  # noqa: E402

import httpx  # noqa: E402

from modules import receipt_ocr  # noqa: E402

ALL = ['Dairy & Eggs', 'Bakery', 'Deposit', 'Snacks & Sweets', 'Other']


def test_model_only_gets_unknown_products(monkeypatch):
    asked = []

    async def fake_model(names, categories):
        asked.extend(names)
        return ['Snacks & Sweets'] * len(names)

    monkeypatch.setattr(receipt_ocr, 'categorize_with_model', fake_model)
    items = [{'name': 'JUUSTO EDAM'}, {'name': 'PANTTI', 'category': 'Deposit'}, {'name': 'FAZER SININEN'}]
    asyncio.run(receipt_ocr.categorize(items, ALL))
    assert asked == ['FAZER SININEN']
    assert [i['category'] for i in items] == ['Dairy & Eggs', 'Deposit', 'Snacks & Sweets']


def test_model_failure_leaves_other(monkeypatch):
    async def broken_model(names, categories):
        raise httpx.ConnectError('ollama down')

    monkeypatch.setattr(receipt_ocr, 'categorize_with_model', broken_model)
    items = [{'name': 'MAITO'}, {'name': 'MYSTERY'}]
    asyncio.run(receipt_ocr.categorize(items, ALL))
    assert [i['category'] for i in items] == ['Dairy & Eggs', 'Other']


def test_cleanup_removes_only_old_unsaved_photos(tmp_path, monkeypatch):
    import os
    import time
    monkeypatch.setenv('RECEIPT_IMAGE_DIR', str(tmp_path))
    img = receipt_images.load_image(_png())
    saved, old_unsaved, new_unsaved = (receipt_images.save_image(img) for _ in range(3))
    two_days_ago = time.time() - 2 * 24 * 3600
    for image_id in (saved, old_unsaved):
        os.utime(receipt_images.image_path(image_id), (two_days_ago, two_days_ago))

    assert receipt_images.cleanup_unsaved({saved}) == 1
    assert receipt_images.image_path(saved).exists()          # linked to a receipt
    assert not receipt_images.image_path(old_unsaved).exists()  # abandoned scan
    assert receipt_images.image_path(new_unsaved).exists()    # may still be under review


# Real Lidl receipt (Tesseract output of a photo): VAT class letters after prices,
# multiplier lines under the product, pack sizes inside names, logo read as 'L6DL'
LIDL = """L6DL
Lidl Suomi - ilo palvella
Tampere - Janka
Sammonvaltatie 14
FI 1615779-0
EUR
BakeDreams erikoisvehnäjauho 0,91 B
Freshona grillattu paprika 2,69 B
Harvin ananaspaloja 0,85 B
Freshona herkkusienet viip. 0,65 B
Freeway sitruslimonadi 6x0,33] 2,64 B
Pantti 6x0,33] 0,90 A
Freeway appels. | imonadi 6x0, 33] 2,64 B
Pantti 6x0,33] 0,90 A
MisterChoc maapähkinäpatukka 2,19 B
MisterChoc keksi-toffeesuklaa 2,19 B
Fazer Geisha suklaapatukka 2,65 B
5 x 0,53
Fazer Sininen suklaapatukka 2,65 B
5 x40758
Maxi Tupla 10,60 B
20 x 0,53
Henkselikassi, uusio 0,17 A
Reilu naudan jauheliha, 10% 2,99 B
Yhteensä 35,62
Korttimaksu 35,62
KORTTITAPAHTUMA
Kortti; Visa Electron
Alv Brutto Netto Vero
A 24% 1,97 1,59 0,38
0177 + 599203/04 20.09.14 12:05
Lidl Asiakaspalvelu 0800-0 5435"""


def test_parses_real_lidl_receipt():
    raw = parse_receipt_lines(LIDL)
    assert raw['store_chain'] == 'Lidl'
    assert raw['store_name'] == 'Lidl Tampere - Janka'     # logo 'L6DL' replaced
    assert raw['location'] == 'Sammonvaltatie 14'
    assert raw['purchase_date'] == '20.09.14'
    assert raw['purchase_time'] == '12:05'
    assert str(raw['total']) == '35.62'
    assert raw['payment_method'] == 'card'

    items = raw['items']
    assert len(items) == 15
    assert (items[0]['name'], str(items[0]['line_total'])) == ('BakeDreams erikoisvehnäjauho', '0.91')
    # Pack size stays in the name, it is not a quantity
    assert items[4]['name'] == 'Freeway sitruslimonadi 6x0,33]'
    assert str(items[4]['quantity']) == '1'
    # Multiplier line updates the product above it
    tupla = next(i for i in items if i['name'] == 'Maxi Tupla')
    assert (str(tupla['quantity']), str(tupla['unit_price']), str(tupla['line_total'])) == ('20', '0.53', '10.60')
    geisha = next(i for i in items if i['name'].startswith('Fazer Geisha'))
    assert str(geisha['quantity']) == '5'
    # Every line found: the items add up to the printed total
    assert sum(i['line_total'] for i in items) == raw['total']


@pytest.mark.parametrize('value,expected', [(20, '20'), ('0,734', '0.734'), (100, '100'), (1.5, '1.5')])
def test_quantity_never_uses_scientific_notation(value, expected):
    draft = normalize_draft({'items': [{'name': 'x', 'line_total': 1, 'quantity': value}]}, CATEGORIES)
    assert draft['items'][0]['quantity'] == expected


def test_unit_price_is_derived_when_not_printed():
    draft = normalize_draft({'items': [
        {'name': 'Maito', 'line_total': '1,15'},                                  # single item
        {'name': 'Kurkku', 'line_total': '3.00', 'quantity': 2},                  # 2 x ?
        {'name': 'Tupla', 'line_total': '10.60', 'quantity': 20, 'unit_price': '0.53'},  # printed
    ]}, CATEGORIES)
    assert [i['unit_price'] for i in draft['items']] == ['1.15', '1.50', '0.53']


# Restaurant receipt (Tesseract output of a photo): the total line came out
# unreadable ('DAIEENSA a 90'), and a VAT table follows the payment line
PUEBLO = """PUEBLO BAR
Eerikinkatu 27, Helsinki, FI 00180
Tel +358 9 35401208
31.05.2026 18:46 Myyjä-1
Kuitti: 7468 Pöytä 3
DELUXE MAITO 13.00
SUPER LIMSA 14.00
NACHOS 6.30
HEDELMAJUOMA 14.00
DAIEENSA a 90
KATEINEN 5.90
:y Mentone Korvattu tekoälyllä
VEROTON VERO — VEROLLINEN
al 24% 55.65 13.35 69.00
ALV 14% 76.23 10.57 86.90
Zocalo Dy
Y-tunnus 2402743-5"""


def test_stops_at_payment_line_when_total_is_unreadable():
    raw = parse_receipt_lines(PUEBLO)
    assert raw['location'] == 'Eerikinkatu 27, Helsinki, FI 00180'
    assert (raw['purchase_date'], raw['purchase_time']) == ('31.05.2026', '18:46')
    assert raw['payment_method'] == 'cash'
    assert 'total' not in raw          # unreadable: the user fills it in from the photo
    assert [i['name'] for i in raw['items']] == ['DELUXE MAITO', 'SUPER LIMSA', 'NACHOS', 'HEDELMAJUOMA']


def test_vat_table_rows_are_not_products():
    raw = parse_receipt_lines("SHOP\nMAITO 1,15\nJAUHELIHA, 10% 2,99\nal 24% 55.65 13.35 69.00\nYHTEENSÄ 4,14")
    assert [i['name'] for i in raw['items']] == ['MAITO', 'JAUHELIHA, 10%']


def test_scan_warns_when_total_is_unreadable(monkeypatch):
    monkeypatch.setattr(receipt_ocr, 'extract_text', lambda image: PUEBLO)

    async def no_model(names, categories):
        raise httpx.ConnectError('offline')

    monkeypatch.setattr(receipt_ocr, 'categorize_with_model', no_model)
    draft, _, warning = asyncio.run(receipt_ocr.scan_receipt(Image.new('RGB', (10, 10)), ALL))
    assert draft['total'] is None and draft['items']
    assert "Couldn't read the total" in warning
