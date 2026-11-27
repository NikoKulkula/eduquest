"""
Storage for receipt photos.

Images are re-encoded as JPEG before saving: this normalises the format,
caps the size and drops all metadata (EXIF), including the GPS location
phones add to photos. Only a random id is stored in the database.
"""
import io
import os
import re
import time
import uuid
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 10 * 1024 * 1024        # 10 MB
MAX_SIDE_PX = 2400                          # enough for OCR, keeps files small
ALLOWED_FORMATS = {'JPEG', 'PNG', 'WEBP'}
IMAGE_ID_PATTERN = re.compile(r'[0-9a-f]{32}')

# Pillow refuses images that would decompress to a huge bitmap (decompression bombs)
Image.MAX_IMAGE_PIXELS = 40_000_000


class InvalidImageError(ValueError):
    pass


def image_dir() -> Path:
    path = Path(os.getenv('RECEIPT_IMAGE_DIR', 'data/receipts'))
    path.mkdir(parents=True, exist_ok=True)
    return path


def load_image(data: bytes) -> Image.Image:
    """Opens and validates an uploaded image, rotated the right way up."""
    if len(data) > MAX_UPLOAD_BYTES:
        raise InvalidImageError('Image is too large (max 10 MB)')
    try:
        image = Image.open(io.BytesIO(data))
        if image.format not in ALLOWED_FORMATS:
            raise InvalidImageError('Use a JPEG, PNG or WebP image')
        image.load()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as e:
        raise InvalidImageError('The file is not a readable image') from e
    # Phones store rotation in EXIF instead of rotating the pixels
    image = ImageOps.exif_transpose(image)
    image.thumbnail((MAX_SIDE_PX, MAX_SIDE_PX))
    return image.convert('RGB')


def save_image(image: Image.Image) -> str:
    """Saves as a metadata-free JPEG and returns the new image id."""
    image_id = uuid.uuid4().hex
    image.save(image_dir() / f'{image_id}.jpg', format='JPEG', quality=85)
    return image_id


def image_path(image_id: str) -> Path:
    # Strict id format: the id can never be used to reach other files ("../..")
    if not IMAGE_ID_PATTERN.fullmatch(image_id or ''):
        raise InvalidImageError('Invalid image id')
    return image_dir() / f'{image_id}.jpg'


def cleanup_unsaved(referenced_ids: set[str], max_age_seconds: float = 24 * 3600) -> int:
    """
    Deletes photos from scans that were never saved as a receipt (user cancelled
    the review). Recent files are kept: the user may still be reviewing them.
    Returns how many files were removed.
    """
    cutoff = time.time() - max_age_seconds
    removed = 0
    for path in image_dir().glob('*.jpg'):
        if path.stem not in referenced_ids and path.stat().st_mtime < cutoff:
            path.unlink(missing_ok=True)
            removed += 1
    return removed


def delete_image(image_id: str | None) -> None:
    if not image_id:
        return
    try:
        image_path(image_id).unlink(missing_ok=True)
    except InvalidImageError:
        pass
