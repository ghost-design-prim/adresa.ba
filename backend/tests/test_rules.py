"""Rules that need no database."""
from datetime import date

import pytest

from app.core.passwords import hash_password, verify_password
from app.core.safety import UnsafeSetup, check_setup
from app.services.viewings import phone_key, slot_times


def test_weekday_slots():
    slots = slot_times(date(2026, 12, 9))  # a Wednesday
    assert [s.strftime("%H:%M") for s in slots[:3]] == ["09:00", "09:45", "10:30"]
    assert slots[-1].strftime("%H:%M") == "18:00"  # 18:00-18:45 is the last one that ends by 19:00
    assert len(slots) == 13
    assert slots[0].utcoffset().total_seconds() == 3600  # Sarajevo winter time


def test_weekend_slots():
    slots = slot_times(date(2026, 12, 12))  # a Saturday
    assert slots[0].strftime("%H:%M") == "10:00"
    assert slots[-1].strftime("%H:%M") == "15:15"
    assert len(slots) == 8


def test_summer_time_offset():
    assert slot_times(date(2026, 7, 15))[0].utcoffset().total_seconds() == 7200


def test_phone_key_ignores_formatting():
    assert phone_key("+387 61 111-222") == phone_key("0038761111222") == phone_key("061/111 222") == "061111222"


def test_password_hashing():
    h = hash_password("tajna-lozinka")
    assert h.startswith("scrypt$") and "tajna" not in h
    assert verify_password("tajna-lozinka", h)
    assert not verify_password("pogresna", h)
    assert not verify_password("x", None)
    assert not verify_password("x", "garbage")


def test_setup_check_local_allows_anything():
    check_setup("postgresql+psycopg://adresa:adresa@db/adresa", "localhost", "vidik2026")


@pytest.mark.parametrize("db_pw, admin_pw", [
    ("adresa", "a-very-long-and-random-admin-pw-1"),
    ("ab12cd34ef56gh78ij90kl12mn34op56", "vidik2026"),
    ("ab12cd34ef56gh78ij90kl12mn34op56", "short"),
])
def test_setup_check_online_refuses_weak_passwords(db_pw, admin_pw):
    with pytest.raises(UnsafeSetup):
        check_setup(f"postgresql+psycopg://adresa:{db_pw}@db/adresa", "adresa.ba", admin_pw)


def test_setup_check_online_accepts_strong_passwords():
    check_setup("postgresql+psycopg://adresa:ab12cd34ef56gh78ij90kl12mn34op56@db/adresa", "adresa.ba",
                "Zq8-mK2#vL9xR4pT7wY1bN6c")
