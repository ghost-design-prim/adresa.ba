import ipaddress
from urllib.parse import urlsplit

KNOWN_WEAK = {"", "adresa", "vidik2026", "change-me", "changeme", "password", "postgres", "admin", "secret", "123456"}
MIN_LENGTH = 20
LOCAL_ADDRESSES = {"", "localhost"}


class UnsafeSetup(RuntimeError):
    pass


def is_local(site_address: str) -> bool:
    host = site_address.strip().lower()
    if "://" in host:
        host = host.split("://", 1)[1]
    host = host.split("/", 1)[0]
    if host.startswith("["):
        host = host[1:].split("]", 1)[0]
    elif host.count(":") == 1:
        host = host.split(":", 1)[0]
    if host in LOCAL_ADDRESSES:
        return True
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    return ip.is_private or ip.is_loopback


def db_password(database_url: str) -> str:
    return urlsplit(database_url).password or ""


def weak_reason(password: str) -> str | None:
    if password.lower() in KNOWN_WEAK:
        return "it is empty or an example value"
    if len(password) < MIN_LENGTH:
        return f"it is shorter than {MIN_LENGTH} characters"
    if len(set(password)) < 8:
        return "it repeats the same few characters"
    return None


def check_setup(database_url: str, site_address: str, admin_password: str) -> None:
    """Online, refuse to start with a weak database or admin password."""
    if is_local(site_address):
        return
    reason = weak_reason(db_password(database_url))
    if reason:
        raise UnsafeSetup(
            f"DB_PASSWORD in .env is too weak to run online ({reason}). "
            "Make a strong one with:  openssl rand -hex 32  and put it in .env as DB_PASSWORD."
        )
    if admin_password:
        reason = weak_reason(admin_password)
        if reason:
            raise UnsafeSetup(
                f"ADMIN_PASSWORD (in .env, or the Railway variables) is too weak to run online ({reason}). "
                "Make a strong one with:  openssl rand -base64 24  and set it as ADMIN_PASSWORD."
            )

