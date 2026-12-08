
from fastapi import UploadFile

from .errors import Invalid

CHUNK = 1024 * 1024


async def read_upload(file: UploadFile, limit: int, too_large: str) -> bytes:
    parts, size = [], 0
    while chunk := await file.read(CHUNK):
        size += len(chunk)
        if size > limit:
            raise Invalid(too_large)
        parts.append(chunk)
    return b"".join(parts)


