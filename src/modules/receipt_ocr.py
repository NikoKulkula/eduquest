"""
Receipt recognition, fast and light:

1. Tesseract reads the text from the photo (runs locally, about a second).
2. Rules read the structure: store, date, time, product lines, weighed items,
   total and payment method. Finnish receipts follow a fixed layout
   ("PRODUCT ..... 1,15"), so rules are both faster and more accurate than a
   small language model, which in testing dropped the total and flipped signs.
3. Categories: keyword rules first (precise when they match), then the language model
   only for the product names no keyword recognises. If the model is
   unavailable, those products stay 'Other' for the user to pick.

The result is only a draft: the user reviews and fixes it before saving.
"""
import asyncio
import json
import logging
import os
import re
from datetime import date, time
from decimal import Decimal, InvalidOperation
from typing import Any

import httpx
import pytesseract
from PIL import Image, ImageFilter, ImageOps

logger = logging.getLogger(__name__)

OLLAMA_URL = os.getenv('OLLAMA_URL', 'http://localhost:11434')
OLLAMA_MODEL = os.getenv('OLLAMA_MODEL', 'gemma3:4b')
# Short: a slow model must not hold up the scan; unknown products then stay 'Other'
CATEGORIZE_TIMEOUT_SECONDS = float(os.getenv('RECEIPT_CATEGORIZE_TIMEOUT', '20'))
MAX_OCR_CHARS = 6000


# --- Step 1: OCR -----------------------------------------------------------------

def prepare_for_ocr(image: Image.Image) -> Image.Image:
    """Greyscale, contrast and a light sharpen: Tesseract reads thermal receipts much better."""
    gray = ImageOps.grayscale(image)
    if gray.width < 1000:  # small photos: upscale so characters are big enough
        scale = 1000 / gray.width
        gray = gray.resize((1000, int(gray.height * scale)))
    gray = ImageOps.autocontrast(gray, cutoff=2)
    return gray.filter(ImageFilter.SHARPEN)


def extract_text(image: Image.Image) -> str:
    # psm 4 = a single column of text of variable sizes, which is what a receipt is
    text = pytesseract.image_to_string(prepare_for_ocr(image), lang='fin+eng', config='--psm 4')
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return '\n'.join(lines)[:MAX_OCR_CHARS]


# --- Step 2: rules ----------------------------------------------------------------

# Price at the end of a line: "1,15", "-0,40", "0,40-", "12,78 €", and Lidl-style
# "0,91 B" where the letter is the VAT class
PRICE_AT_END = re.compile(
    r'(?P<sign>-)?\s*(?P<amount>\d{1,6}[,.]\d{2})\s*(?P<trail>-)?\s*(?:€|e|eur)?(?:\s+[A-D])?\s*$', re.I)
# A product line's quantity part, with the line total after it:
# "0,734 kg x 1,99 e/kg 1,46" / "2 KPL x 1,00 2,00"
WEIGHED = re.compile(r'(?P<qty>\d+[,.]\d+)\s*kg\s*[x×*]\s*(?P<price>\d+[,.]\d{2})', re.I)
COUNTED = re.compile(r'^(?P<qty>\d+)\s*(?:kpl|pcs)?\s*[x×*@]\s*(?P<price>\d+[,.]\d{2})', re.I)
# A multiplier line under a product that already has its total: "5 x 0,53", "0,734 kg x 1,99 €/kg"
MULTIPLIER_ONLY = re.compile(
    r'^(?P<qty>\d+(?:[,.]\d+)?)\s*(?P<kg>kg)?\s*(?:kpl|pcs)?\s*[x×*@]\s*(?P<price>\d+[,.]\d{2})\s*(?:€|e)?(?:/\s*kg)?\s*$', re.I)
DATE = re.compile(r'\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b')
TIME = re.compile(r'\b([01]?\d|2[0-3])[:.]([0-5]\d)\b')
POSTCODE = re.compile(r'\b\d{5}\b')
# Street address: "Sammonvaltatie 14", "Kauppakatu 12"
STREET = re.compile(r'\b[A-ZÅÄÖ][a-zåäö]+(?:tie|katu|kuja|polku|tori|väylä|vayla|raitti|kaari|aukio|puisto|ranta)\s+\d+',
                    re.I)
CHAINS = ('K-Citymarket', 'K-Supermarket', 'K-Market', 'Prisma', 'S-market', 'Sale', 'Alepa', 'Lidl',
          'Tokmanni', 'Halpa-Halli', 'Minimani', 'Lähikauppa', 'Tarjoustalo')

# OCR often reads Ä as ?, A or similar, so match on prefixes
TOTAL_WORDS = ('YHTEENS', 'YHT ', 'YHT.', 'SUMMA', 'TOTAL', 'MAKSETTAVA')
SKIP_WORDS = (
    'ALV', 'VEROTON', 'VERO ', 'NETTO', 'BRUTTO', 'KORTTI', 'KATEI', 'KÄTEI', 'VAIHTORAHA',
    'TAKAISIN', 'PANKKI', 'VISA', 'MASTERCARD', 'DEBIT', 'CREDIT', 'BONUS', 'PLUSSA',
    'S-ETU', 'KUITTI', 'KASSA', 'MYYJ', 'KIITOS', 'VARMENNUS', 'TAPAHTUMA', 'VIITE',
    'ARKISTO', 'AID', 'TERM', 'Y-TUNNUS', 'PUH', 'OSTOS', 'MAKSU', 'VAHVISTUS', 'SÄÄSTIT',
    'SAASTIT', 'ETUSI', '----', '====', '****',
)
CARD_WORDS = ('KORTTI', 'VISA', 'MASTERCARD', 'DEBIT', 'CREDIT', 'CONTACTLESS', 'LÄHIMAKSU', 'LAHIMAKSU')
CASH_WORDS = ('KÄTEINEN', 'KATEINEN', 'CASH')
MOBILE_WORDS = ('MOBILEPAY', 'PIVO', 'APPLE PAY', 'GOOGLE PAY', 'SIIRTO')
PAYMENT_WORDS = CARD_WORDS + CASH_WORDS + MOBILE_WORDS
# A percentage followed by at least two amounts; "JAUHELIHA, 10% 2,99" (one amount) is a product
VAT_ROW = re.compile(r'\d{1,2}\s*%(?:.*?\d+[,.]\d{2}){2,}')
DEPOSIT_WORDS = ('PANTTI', 'PULLOPALAUTUS', 'PALAUTUS', 'TÖLKKI', 'TOLKKI')


def _decimal(text: str) -> Decimal:
    return Decimal(text.replace(',', '.'))


def _price_at_end(line: str) -> tuple[str, Decimal] | None:
    """Splits 'MAITO 1L   1,15' into ('MAITO 1L', 1.15). None if the line has no price."""
    m = PRICE_AT_END.search(line)
    if not m:
        return None
    amount = _decimal(m['amount'])
    if m['sign'] or m['trail']:
        amount = -amount
    return line[:m.start()].strip(' .:\t'), amount


def _has_any(upper: str, words: tuple[str, ...]) -> bool:
    """True if a word starts any token: 'AID' matches 'AID: A000' but not 'MAIDOTON'."""
    return any(re.search(r'(?<![A-ZÅÄÖ])' + re.escape(w), upper) for w in words)


def parse_receipt_lines(ocr_text: str) -> dict:
    """Reads a Finnish grocery receipt's text into the draft shape (values not yet validated)."""
    lines = [l.strip() for l in ocr_text.splitlines() if l.strip()]
    draft: dict[str, Any] = {'items': []}

    # Header: the store and its address are in the first few lines
    header = lines[:5]
    if lines:
        draft['store_name'] = lines[0]
        draft['store_chain'] = next(
            (c for line in header[:3] for c in CHAINS if re.search(rf'\b{re.escape(c)}\b', line, re.I)), None)

    street_index = next((i for i, line in enumerate(header) if STREET.search(line)), None)
    if street_index is not None:
        draft['location'] = header[street_index]
    else:
        for line in header[1:4]:
            if (',' in line or POSTCODE.search(line)) and not _price_at_end(line) and not DATE.search(line):
                draft['location'] = line
                break

    # The logo often comes out as garbage ('L6DL'): if the chain is only named on a later
    # line, use the chain plus the branch name just above the street ("Lidl Tampere - Janka")
    chain = draft.get('store_chain')
    if lines and chain and chain.lower() not in lines[0].lower():
        branch = header[street_index - 1] if street_index and street_index > 1 else None
        if branch and chain.lower() not in branch.lower():
            draft['store_name'] = f'{chain} {branch}'
        else:
            draft['store_name'] = chain

    for line in lines:
        if 'purchase_date' not in draft and (m := DATE.search(line)):
            draft['purchase_date'] = f'{m[1]}.{m[2]}.{m[3]}'
        if 'purchase_time' not in draft and DATE.search(line) and (t := TIME.search(DATE.sub('', line))):
            draft['purchase_time'] = f'{t[1]}:{t[2]}'

    upper_text = ocr_text.upper()
    if _has_any(upper_text, MOBILE_WORDS):
        draft['payment_method'] = 'mobile'
    elif _has_any(upper_text, CASH_WORDS):
        draft['payment_method'] = 'cash'
    elif _has_any(upper_text, CARD_WORDS):
        draft['payment_method'] = 'card'

    pending_name: str | None = None   # product name on its own line, e.g. weighed fruit
    last_line_was_item = False        # a multiplier line belongs to the product just above
    for line in lines[1:]:
        upper = line.upper()

        if _has_any(upper, TOTAL_WORDS):
            split = _price_at_end(line)
            if split and 'total' not in draft:
                draft['total'] = split[1]
            break   # after the total come payment details, not products

        # Payment line ("KATEINEN 155,90", "KORTTI ..."): products are over, even when
        # the total line itself was unreadable
        if draft['items'] and _has_any(upper, PAYMENT_WORDS):
            break

        # VAT table row: a percentage and several amounts ("ALV 24% 55,65 13,35 69,00")
        if VAT_ROW.search(line):
            continue

        # "5 x 0,53" under "Fazer Geisha ... 2,65": quantity and unit price of that product
        multiplier = MULTIPLIER_ONLY.match(line)
        if multiplier and last_line_was_item:
            item = draft['items'][-1]
            item['quantity'] = _decimal(multiplier['qty'])
            item['unit'] = 'kg' if multiplier['kg'] else 'pcs'
            item['unit_price'] = _decimal(multiplier['price'])
            last_line_was_item = False
            continue

        split = _price_at_end(line)
        last_line_was_item = False
        weighed = WEIGHED.search(line)
        counted = None if weighed else COUNTED.search(line)
        if (weighed or counted) and split:
            m = weighed or counted
            name_part = split[0][:m.start()].strip() if split[0] else ''
            name = name_part or pending_name or line
            draft['items'].append({
                'name': name, 'quantity': _decimal(m['qty']), 'unit': 'kg' if weighed else 'pcs',
                'unit_price': _decimal(m['price']), 'line_total': split[1],
            })
            pending_name = None
            continue

        if _has_any(upper, SKIP_WORDS) or DATE.search(line):
            pending_name = None
            continue

        if split and split[0]:
            draft['items'].append({'name': split[0], 'quantity': 1, 'unit': 'pcs', 'line_total': split[1]})
            pending_name = None
            last_line_was_item = True
        elif not split and re.search(r'[A-Za-zÅÄÖåäö]{2}', line):
            pending_name = line   # price comes on the next line

    # Deposits are known from the name, no model needed
    for item in draft['items']:
        if _has_any(item['name'].upper(), DEPOSIT_WORDS):
            item['category'] = 'Deposit'
    return draft


# --- Step 3: categories -------------------------------------------------------------

KEYWORD_CATEGORIES = {
    'Dairy & Eggs': ('MAITO', 'JUUSTO', 'JOGURT', 'KERMA', 'VOI ', 'RAHKA', 'VIILI', 'KANANMUNA', 'MUNA', 'PIIMÄ', 'PIIMA'),
    'Meat & Fish': ('LIHA', 'KANA', 'BROILER', 'MAKKARA', 'KINKKU', 'LOHI', 'KALA', 'TONNIKALA', 'NAUDAN', 'SIAN', 'PEKONI'),
    'Snacks & Sweets': ('SIPSI', 'SUKLAA', 'KARKKI', 'KEKSI', 'NAMI', 'PÄHKINÄ', 'PAHKINA', 'POPCORN',
                        'PATUKKA', 'TUPLA', 'GEISHA', 'PASTILLI', 'LAKU'),
    'Fruit & Vegetables': ('BANAANI', 'OMENA', 'PERUNA', 'TOMAATTI', 'KURKKU', 'SALAATTI', 'PORKKANA', 'SIPULI',
                           'APPELSIINI', 'MANDARIINI', 'PAPRIKA', 'MARJA', 'SITRUUNA', 'AVOKADO',
                           'ANANAS', 'SIEN', 'PARSAKAAL', 'KAALI'),
    'Bakery': ('LEIPÄ', 'LEIPA', 'SÄMPYLÄ', 'SAMPYLA', 'PULLA', 'PATONKI', 'RUIS', 'KAURALEIPÄ', 'KORVAPUUSTI'),
    'Dry Goods': ('PASTA', 'MAKARONI', 'RIISI', 'JAUHO', 'MYSLI', 'KAURA', 'HIUTALE', 'SOKERI', 'SUOLA', 'KAHVI', 'TEE '),
    'Frozen': ('PAKASTE', 'JÄÄTELÖ', 'JAATELO', 'PAKASTETTU'),
    'Drinks': ('COLA', 'MEHU', 'VESI', 'LIMU', 'LIMONADI', 'JUOMA', 'SPRITE', 'FANTA', 'ENERGIA', 'SMOOTHIE'),
    'Alcohol': ('OLUT', 'SIIDERI', 'LONKERO', 'VIINI', 'LAGER', 'IPA'),
    'Household': ('PESU', 'WC-', 'TALOUSPAPERI', 'ROSKAPUSSI', 'TISKI', 'PYYKKI', 'FOLIO', 'KYNTTILÄ', 'KASSI', 'MUOVIPUSSI'),
    'Personal Care': ('SHAMPOO', 'HAMMAS', 'SAIPPUA', 'DEODOR', 'PARTA', 'VOIDE'),
    'Ready Meals': ('PIZZA', 'LASAGNE', 'VALMIS', 'LAATIKKO', 'KEITTO', 'SUSHI'),
}


def keyword_category(name: str) -> str:
    upper = f'{name.upper()} '
    for category, words in KEYWORD_CATEGORIES.items():
        if any(w in upper for w in words):
            return category
    return 'Other'


async def categorize_with_model(names: list[str], categories: list[str]) -> list[str]:
    """Asks the model for one category per product name. Raises if the answer doesn't fit."""
    # One required key per product (p1, p2, ...): the schema itself forces exactly
    # one answer per product. A plain list let the model return the wrong count.
    keys = [f'p{i + 1}' for i in range(len(names))]
    schema = {
        'type': 'object',
        'properties': {k: {'type': 'string', 'enum': categories} for k in keys},
        'required': keys,
    }
    listed = '\n'.join(f'{k}: {n}' for k, n in zip(keys, names))
    prompt = (
        'Classify each product from a Finnish grocery receipt into exactly one category. '
        f'Allowed categories: {", ".join(categories)}.\n\nProducts:\n{listed}'
    )
    payload = {
        'model': OLLAMA_MODEL, 'prompt': prompt, 'format': schema, 'stream': False,
        # Same context size as the assistant, or Ollama reloads the model between them
        'options': {'temperature': 0, 'num_ctx': 8192},
        'keep_alive': '30m',  # loading the model takes ~30 s; keep it warm between scans
    }
    async with httpx.AsyncClient(timeout=CATEGORIZE_TIMEOUT_SECONDS) as client:
        response = await client.post(f'{OLLAMA_URL}/api/generate', json=payload)
        response.raise_for_status()
    answer = json.loads(response.json()['response'])
    result = [answer.get(k) for k in keys]
    if any(c not in categories for c in result):
        raise ValueError('model returned an unknown category')
    return result


async def categorize(items: list[dict], categories: list[str]) -> None:
    """
    Fills item['category'] in place. Keywords first: when they match they are
    precise (the model once filed cheese under Dry Goods). The model only gets
    the products no keyword recognises; if it fails, those stay 'Other'.
    """
    for item in items:
        if 'category' not in item and (kw := keyword_category(item['name'])) != 'Other':
            item['category'] = kw
    todo = [i for i in items if 'category' not in i]
    if not todo:
        return
    try:
        result = await categorize_with_model([i['name'] for i in todo], categories)
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as e:
        logger.warning('Categorizing with the model failed (%s), leaving as Other', type(e).__name__)
        result = ['Other'] * len(todo)
    for item, category in zip(todo, result):
        item['category'] = category


# --- Validation: draft -> values the form accepts ------------------------------------

def _money(value: Any) -> str | None:
    if value is None or value == '':
        return None
    try:
        amount = Decimal(str(value).replace(',', '.').replace('€', '').strip())
    except InvalidOperation:
        return None
    if not amount.is_finite() or abs(amount) >= Decimal('100000000'):
        return None
    return str(amount.quantize(Decimal('0.01')))


def _quantity(value: Any) -> str:
    try:
        q = Decimal(str(value).replace(',', '.'))
        if q.is_finite() and Decimal('0') < q < Decimal('10000'):
            # format 'f': a normalized 20 would otherwise print as '2E+1'
            return format(q.quantize(Decimal('0.001')).normalize(), 'f')
    except InvalidOperation:
        pass
    return '1'


def _text(value: Any, max_len: int) -> str | None:
    if not isinstance(value, str):
        return None
    value = ' '.join(value.split())[:max_len]
    return value or None


def _date(value: Any) -> str | None:
    if isinstance(value, str):
        # Accept ISO and Finnish d.m.yyyy
        iso = re.fullmatch(r'(\d{4})-(\d{1,2})-(\d{1,2})', value.strip())
        fi = re.fullmatch(r'(\d{1,2})\.(\d{1,2})\.(\d{2,4})', value.strip())
        try:
            if iso:
                return date(int(iso[1]), int(iso[2]), int(iso[3])).isoformat()
            if fi:
                year = int(fi[3]) + (2000 if len(fi[3]) == 2 else 0)
                return date(year, int(fi[2]), int(fi[1])).isoformat()
        except ValueError:
            return None
    return None


def _time(value: Any) -> str | None:
    if isinstance(value, str):
        m = re.fullmatch(r'(\d{1,2})[:.](\d{2})(?::\d{2})?', value.strip())
        if m:
            try:
                return time(int(m[1]), int(m[2])).strftime('%H:%M')
            except ValueError:
                return None
    return None


def normalize_draft(raw: dict, categories: list[str]) -> dict:
    """Turns a parsed draft into values the receipt form accepts; drops anything invalid."""
    raw = raw if isinstance(raw, dict) else {}
    items = []
    for item in raw.get('items') or []:
        if not isinstance(item, dict):
            continue
        name = _text(item.get('name'), 200)
        line_total = _money(item.get('line_total'))
        if not name or line_total is None:
            continue
        unit = item.get('unit') if item.get('unit') in ('pcs', 'kg', 'l') else 'pcs'
        category = item.get('category') if item.get('category') in categories else 'Other'
        quantity = _quantity(item.get('quantity', 1))
        unit_price = _money(item.get('unit_price'))
        if unit_price is None:
            # Receipts print the unit price only on multiplier lines ("5 x 0,53").
            # Otherwise derive it: for a single item it equals the line total.
            unit_price = _money(Decimal(line_total) / Decimal(quantity))
        items.append({
            'name': name,
            'quantity': quantity,
            'unit': unit,
            'unit_price': unit_price,
            'line_total': line_total,
            'discount': '0.00',
            'category': category,
            'vat_rate': None,
        })

    payment = raw.get('payment_method')
    return {
        'store_name': _text(raw.get('store_name'), 200) or '',
        'store_chain': _text(raw.get('store_chain'), 100),
        'location': _text(raw.get('location'), 200),
        'purchase_date': _date(raw.get('purchase_date')) or date.today().isoformat(),
        'purchase_time': _time(raw.get('purchase_time')),
        'total': _money(raw.get('total')),
        'payment_method': payment if payment in ('card', 'cash', 'mobile', 'other') else None,
        'currency': 'EUR',
        'items': items[:300],
    }


async def scan_receipt(image: Image.Image, categories: list[str]) -> tuple[dict, str, str | None]:
    """
    Returns (draft, ocr_text, warning). Never raises for recognition problems:
    the user always gets a form to fill in, with whatever could be read.
    """
    ocr_text = await asyncio.to_thread(extract_text, image)  # Tesseract is blocking
    if not ocr_text:
        return normalize_draft({}, categories), '', 'No text found. Try a sharper, well-lit photo.'

    raw = parse_receipt_lines(ocr_text)
    await categorize(raw['items'], categories)
    draft = normalize_draft(raw, categories)

    warning = None
    if not draft['items'] and draft['total'] is None:
        warning = 'Could not find products or a total. Fill in the details from the text.'
    elif draft['total'] is None:
        warning = "Couldn't read the total. Check it from the photo and enter it, so missing lines show up."
    return draft, ocr_text, warning
