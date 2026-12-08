from datetime import datetime
from typing import Annotated

from pydantic import PlainSerializer

from ..core.config import TIMEZONE

# Times always leave the API in Sarajevo time (e.g. 2026-12-09T09:45:00+01:00), so the frontend can show
# the clock time as written, whatever time zone the visitor's device is in.
LocalTime = Annotated[datetime, PlainSerializer(lambda d: d.astimezone(TIMEZONE).isoformat(), return_type=str)]
