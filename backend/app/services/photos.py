"""Listing photos: checked, turned upright, and kept at up to 4K (3840 px) before they go in the database."""
import warnings
from io import BytesIO

from PIL import Image, ImageOps

try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
except ImportError:  # pragma: no cover
    pass

from .errors import Invalid

MAX_PIXELS = 60_000_000          # a 48 MP phone photo fits; picture "bombs" don't
Image.MAX_IMAGE_PIXELS = MAX_PIXELS
MAX_SIDE = 3840                  # 4K: big enough for the full-screen gallery on any screen
TARGET_BYTES = 2_500_000
JPEG = "image/jpeg"


def _jpeg(img: Image.Image, quality: int) -> bytes:
    out = BytesIO()
    img.save(out, "JPEG", quality=quality, optimize=True, progressive=True)
    return out.getvalue()


def process(content: bytes) -> tuple[bytes, str, tuple[int, int], tuple[int, int]]:
    """Returns (jpeg bytes, content type, (width, height) stored, (width, height) uploaded)."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            img = Image.open(BytesIO(content))
            img.load()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise Invalid("Fotografija je prevelika (previše piksela).")
    except Exception:
        raise Invalid("Ovo nije fotografija koju možemo pročitati. Pošalji jpg, png, webp ili heic.")
    img = ImageOps.exif_transpose(img)
    original = img.size
    if img.mode in ("RGBA", "LA", "P"):
        img = img.convert("RGBA")
        background = Image.new("RGB", img.size, "white")
        background.paste(img, mask=img.getchannel("A"))
        img = background
    elif img.mode != "RGB":
        img = img.convert("RGB")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    for quality in (88, 84, 80, 74):
        data = _jpeg(img, quality)
        if len(data) <= TARGET_BYTES:
            break
    return data, JPEG, img.size, original
