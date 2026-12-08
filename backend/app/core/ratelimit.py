"""Speed limits for sign-in, registering, the public forms and bookings.

The counts are kept in PostgreSQL (table rate_hits), so they hold across all backend replicas."""
from datetime import datetime, timedelta, timezone

from fastapi import Request
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError

from .config import CLIENT_IP_HEADER
from .database import engine


def client_ip(request: Request) -> str:
    """The visitor's address. Behind Railway the backend only sees the frontend proxy, so the address
    comes from the header Railway's edge sets (CLIENT_IP_HEADER, e.g. X-Real-IP). Only set that
    when the backend has no public address of its own, or visitors could pick their own address."""
    if CLIENT_IP_HEADER:
        value = request.headers.get(CLIENT_IP_HEADER, "").split(",")[0].strip()
        if value:
            return value[:64]
    return request.client.host if request.client else "unknown"


class RateLimit:
    def __init__(self, name: str, max_calls: int, per_seconds: float):
        self.name, self.max_calls, self.per_seconds = name, max_calls, per_seconds

    def allow(self, key: str) -> bool:
        now = datetime.now(timezone.utc)
        since = now - timedelta(seconds=self.per_seconds)
        params = {"bucket": self.name, "key": key[:100], "since": since, "now": now}
        with engine.begin() as conn:
            # one caller at a time per bucket+address, so parallel requests can't slip past the count
            conn.execute(text("SELECT pg_advisory_xact_lock(hashtext(:bucket || ':' || :key))"), params)
            conn.execute(text("DELETE FROM rate_hits WHERE bucket = :bucket AND key = :key AND at < :since"), params)
            used = conn.execute(
                text("SELECT count(*) FROM rate_hits WHERE bucket = :bucket AND key = :key"), params).scalar_one()
            if used >= self.max_calls:
                return False
            conn.execute(text("INSERT INTO rate_hits (bucket, key, at) VALUES (:bucket, :key, :now)"), params)
        return True

    def reset(self) -> None:
        try:
            with engine.begin() as conn:
                conn.execute(text("DELETE FROM rate_hits WHERE bucket = :bucket"), {"bucket": self.name})
        except ProgrammingError:  # the table doesn't exist yet (empty database)
            pass


def prune_rate_hits() -> None:
    """Drop counts older than a day (each limit only looks back minutes). Runs at start-up."""
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM rate_hits WHERE at < now() - interval '1 day'"))
