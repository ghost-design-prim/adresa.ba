"""Serving the built React app from the backend (the single-image Railway setup), and the security
headers that Caddy adds in the Docker Compose setup. With Caddy in front, Caddy sets the same headers
again (it replaces them, so nothing is doubled)."""
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.gzip import GZipMiddleware

from .safety import is_local

CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
    "font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; "
    "base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
)
HEADERS = {
    "Content-Security-Policy": CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), "
                          "midi=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}


def add_security_headers(app: FastAPI, site_address: str) -> None:
    headers = dict(HEADERS)
    if not is_local(site_address):
        headers["Strict-Transport-Security"] = "max-age=31536000"

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        for name, value in headers.items():
            response.headers.setdefault(name, value)
        return response


def serve_frontend(app: FastAPI, static_dir: str) -> None:
    """Serve files from the React build; any other page address gets index.html (the app's router
    decides what to show). Unknown /api addresses still answer 404."""
    root = Path(static_dir).resolve()
    index = root / "index.html"
    if not index.is_file():
        raise RuntimeError(f"STATIC_DIR={static_dir} has no index.html (build the frontend first)")

    app.add_middleware(GZipMiddleware, minimum_size=1024)

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        file = (root / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            cache = "public, max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
            return FileResponse(file, headers={"Cache-Control": cache})
        return FileResponse(index, headers={"Cache-Control": "no-cache"})
