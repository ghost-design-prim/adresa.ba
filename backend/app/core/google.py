"""Sign in with Google (OpenID Connect, code flow with PKCE). Same as fiki-rentals-app."""
import base64
import hashlib
import secrets
from urllib.parse import urlencode

import httpx
import jwt

from .config import GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET

AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ("https://accounts.google.com", "accounts.google.com")

_keys = jwt.PyJWKClient(CERTS_URL, cache_keys=True)


class GoogleError(Exception):
    pass


def enabled() -> bool:
    return bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)


def new_pkce() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


def auth_url(redirect_uri: str, state: str, nonce: str, code_challenge: str) -> str:
    return AUTH_ENDPOINT + "?" + urlencode({
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "prompt": "select_account",
    })


def exchange_code(code: str, code_verifier: str, redirect_uri: str) -> str:
    try:
        res = httpx.post(TOKEN_ENDPOINT, timeout=10, data={
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
            "code_verifier": code_verifier,
        })
    except httpx.HTTPError as e:
        raise GoogleError(f"could not reach Google: {e}") from e
    if res.status_code != 200 or "id_token" not in res.json():
        raise GoogleError(f"Google refused the code: {res.text[:200]}")
    return res.json()["id_token"]


def verify_id_token(token: str, nonce: str) -> dict:
    try:
        key = _keys.get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token, key, algorithms=["RS256"], audience=GOOGLE_CLIENT_ID, issuer=ISSUERS,
            options={"require": ["exp", "iat", "iss", "aud", "sub", "email"]},
        )
    except jwt.PyJWTError as e:
        raise GoogleError(f"ID token is not valid: {e}") from e
    if not secrets.compare_digest(str(claims.get("nonce", "")), nonce):
        raise GoogleError("ID token nonce does not match")
    if claims.get("email_verified") is not True:
        raise GoogleError("Google has not verified this email address")
    return claims

