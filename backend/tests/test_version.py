import json
import re
from pathlib import Path

import pytest

from app.version import __version__

PACKAGE_JSON = Path(__file__).resolve().parents[2] / "frontend" / "package.json"


def test_version_format():
    assert re.fullmatch(r"\d+\.\d+\.\d+(-(beta|rc)(\.\d+)?)?", __version__)


@pytest.mark.skipif(not PACKAGE_JSON.exists(), reason="frontend not next to backend (e.g. in the Docker image)")
def test_backend_and_frontend_versions_match():
    assert json.loads(PACKAGE_JSON.read_text())["version"] == __version__


def test_version_route(client):
    r = client.get("/api/version")
    assert r.status_code == 200
    assert r.json() == {"version": __version__}
