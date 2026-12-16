"""Checks of the Google ID token, with a stand-in for Google's signing key. Needs no database."""
import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.core import google

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def fake_google_keys(monkeypatch):
    """Pretend Google's public key is ours, and that our client id is "my-client"."""
    monkeypatch.setattr(google, "GOOGLE_CLIENT_ID", "my-client")
    monkeypatch.setattr(google, "_keys", SimpleNamespace(
        get_signing_key_from_jwt=lambda token: SimpleNamespace(key=KEY.public_key())))


def token(key=KEY, **changes):
    now = int(time.time())
    claims = {"iss": "https://accounts.google.com", "aud": "my-client", "sub": "123", "iat": now,
              "exp": now + 600, "email": "owner@gmail.com", "email_verified": True, "nonce": "n1", **changes}
    return jwt.encode(claims, key, algorithm="RS256")


def test_good_token_is_accepted():
    assert google.verify_id_token(token(), "n1")["email"] == "owner@gmail.com"


@pytest.mark.parametrize("bad", [
    token(key=OTHER_KEY),                       # not signed by Google
    token(aud="someone-elses-app"),             # made for another app
    token(iss="https://evil.example.com"),      # not from Google
    token(exp=int(time.time()) - 10),           # expired
    token(nonce="other"),                       # from a different sign-in
    token(email_verified=False),                # Google hasn't checked the address
])
def test_bad_tokens_are_refused(bad):
    with pytest.raises(google.GoogleError):
        google.verify_id_token(bad, "n1")
