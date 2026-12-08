# Adresa.ba

A real-estate site for Sarajevo: buy and rent listings, search, saved favorites, viewing bookings,
contact and "sell with us" forms, and an admin panel. The frontend is React (a page-by-page
recreation of the Adresa HTML design). The backend is FastAPI with PostgreSQL. It uses the same
architecture as fiki-rentals-app, without Google sign-in for now.

**Version: 0.1.0-beta.** See [CHANGELOG.md](CHANGELOG.md) for what's in each version and
[ROADMAP.md](ROADMAP.md) for the plan to 1.0. The version is shown in the site footer and at
`/api/version`. Change it with `scripts/set-version.sh`.

## What's inside

```
backend/    FastAPI + SQLAlchemy + Alembic (Python 3.12)
  app/core       config, database, migrations, password hashing, sessions, rate limits, startup safety checks
  app/models     users, listings, photos, favorites, leads (messages), viewings, blocked slots, app settings
  app/services   business rules (routers stay thin)
  app/routers    /api/auth, /api/listings, /api/favorites, /api/leads, /api/viewings, /api/admin/*
  migrations     Alembic migrations, run automatically at startup
  tests          pytest suite against a real Postgres
frontend/   React 19 + react-router 7 + Vite
  src/pages      one component per original page (Homepage, Pretraga, Oglas, Prodaj, Kontakt, ...)
  src/styles     each page's original CSS, loaded only while that page is open
  Caddyfile      HTTPS, security headers, /api proxy to the backend (Docker Compose)
  Caddyfile.railway  the same for Railway: plain HTTP on $PORT, /api spread over all backend replicas
deploy/     server hardening, low-memory tweaks, ship script and a step-by-step server guide
```

## Pages

| Path | Page |
|---|---|
| `/` | Homepage with intro animation and featured listings |
| `/pretraga` | Search with filters (buy/rent, type, area, price, rooms, size) |
| `/oglas/:id` | Listing: gallery, lightbox, map, book a viewing, send a message |
| `/prodaj` | "Sell / rent out with us" form |
| `/kontakt`, `/o-nama`, `/provizija` | Contact form, about, commission |
| `/sacuvano` | Saved listings (works without an account) |
| `/razgledi` | My booked viewings, with cancel |
| `/prijava` | Sign in / register |
| `/postavke` | Account settings (name, password) |
| `/admin` | Admin: listings, messages, viewings, blocking times |

The old `Adresa-*.html` links redirect to the new paths.

## Run it on your computer

You need Docker Desktop.

```bash
cp .env.example .env        # the defaults are fine locally
docker compose up -d --build
```

Open https://localhost (accept the local certificate once). Sign in at **Prijava** with
`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` to get the admin panel. With `SEED_DEMO=true` an empty
database is filled with the 21 demo listings from the design.

### Without Docker (development)

```bash
# database
createdb adresa                                # or any Postgres you have
# backend
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
DATABASE_URL=postgresql+psycopg://user:pass@localhost/adresa \
ADMIN_EMAIL=admin@adresa.ba ADMIN_PASSWORD=vidik2026 COOKIE_SECURE=false \
uvicorn app.main:app --reload
# frontend (another terminal)
cd frontend && npm install && npm run dev      # http://localhost:5173, proxies /api to :8000
```

### Tests

```bash
cd backend
TEST_DATABASE_URL=postgresql+psycopg://user:pass@localhost/adresa_test pytest
```

The test database is wiped on every run, so never point it at real data.

## How the functional parts work

- **Accounts.** Email and password. Passwords are hashed with scrypt, and must be at least 8
  characters. Sessions are a signed cookie (HttpOnly, Secure, SameSite=Lax). The signing secret
  is generated once and kept in the database. Changing a password signs out the other sessions.
  The admin account is created and updated from `ADMIN_EMAIL` / `ADMIN_PASSWORD` at startup.
- **Favorites.** Visitors' favorites are kept in the browser. On sign-in they are merged into
  the account.
- **Viewings.** 45-minute slots in Sarajevo time. Monday to Friday 9:00–19:00, weekends
  10:00–16:00, from tomorrow up to 6 days ahead. Each slot can be booked once. Rules: one upcoming
  viewing per listing per person, and at most 3 upcoming viewings per person. A person is matched
  by account or by phone number, so +387 61… and 061… count as the same number. Visitors can cancel
  from the same browser. Admin can block single slots or whole days.
- **Messages (leads).** The listing message form, Kontakt and Prodaj all land in the admin
  messages tab, where each can be marked done or deleted.
- **Listings and photos.** Admin creates and edits listings on the listing page itself. Photos
  are uploaded there, reordered (the first is the cover) and deleted. They are stored in the
  database, resized to at most 3840 px (4K), and served with long caching.
- **Protection.** Every API call needs the `X-Requested-With` header (CSRF). Sign-in,
  register, the public forms and bookings are rate limited. Online, the app refuses to start with a weak
  database or admin password.

## Configuration (`.env`)

| Variable | Meaning |
|---|---|
| `DB_PASSWORD` | Postgres password. Online it must be long and random. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin account. Online, use a long random password. |
| `SEED_DEMO` | `true` fills an empty database with demo listings. Use `false` for a real launch. |
| `SITE_ADDRESS` | `localhost`, or your domain online (Caddy gets the certificate). |
| `LAN_IP` | Optional, to open the site from a phone on the same Wi-Fi. |

## Putting it online

There are two ways:

- **Railway** (easiest, managed): see below.
- **Your own server** with Docker Compose and Caddy: see [deploy/SERVER_SETUP.md](deploy/SERVER_SETUP.md).

### Railway

On Railway the site runs as **three services** in one project:

```
visitor ──https──▶ frontend (Caddy: React app + security headers)
                      │  /api/*, over Railway's private network, spread over all replicas
                      ▼
                   backend (FastAPI) × as many replicas as you like
                      │
                      ▼
                   Postgres
```

Only the frontend has a public address. The site and the API stay on one address, so sign-in
cookies work exactly as they do locally. The backend can run several replicas: speed limits are
counted in the database, and the replicas take turns at start-up (migrations, admin account, demo
listings), so they never trip over each other. Photos are stored in the database, so no volume
is needed.

**1. Postgres.** Add it with **+ New → Database → PostgreSQL** (skip this if you already have it).

**2. Backend service.** Click **+ New → GitHub Repo → adresa.ba**, rename the service to `backend`,
and set:

- **Settings → Source → Root Directory:** `/backend`
- **Settings → Deploy → Healthcheck Path:** `/healthz`
- **Settings → Networking:** no public domain. The backend is reached only through the frontend.
- **Variables:**

  | Variable | Value |
  |---|---|
  | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (use your database service's name if it isn't "Postgres") |
  | `ADMIN_EMAIL` | the admin's email |
  | `ADMIN_PASSWORD` | a long random password (`openssl rand -base64 24`). A weak one stops the app from starting |
  | `SEED_DEMO` | `true` while testing with demo listings, `false` for the real launch |
  | `PORT` | `8000` |
  | `CLIENT_IP_HEADER` | `X-Real-IP` (Railway's edge puts the visitor's address there, for the speed limits) |
  | `SITE_ADDRESS` | your public address, e.g. `adresa.ba` or the frontend's `xxx.up.railway.app` |

- **Scaling:** under **Settings → Deploy → Replicas**, set as many as you need.

**3. Frontend service.** Click **+ New → GitHub Repo → adresa.ba** again, rename it to `frontend`,
and set:

- **Settings → Source → Root Directory:** `/frontend`
- **Settings → Deploy → Healthcheck Path:** `/`
- **Settings → Networking → Generate Domain**, or add your own domain and set the DNS record
  Railway shows you
- **Variables:**

  | Variable | Value |
  |---|---|
  | `BACKEND_HOST` | `${{backend.RAILWAY_PRIVATE_DOMAIN}}` |
  | `BACKEND_PORT` | `${{backend.PORT}}` |

The frontend sees that it runs on Railway and uses `Caddyfile.railway` by itself.

**4. Deploys.** Every push to `main` redeploys both services. To deploy only the service that
changed, set **Settings → Source → Watch Paths** to `/backend/**` on the backend and
`/frontend/**` on the frontend. Railway's PostgreSQL can make backups: turn them on in the
database's settings.

## Notes

- Google sign-in (OAuth) is not added yet. Accounts use email and password.
- The CSP allows inline styles (`style-src 'unsafe-inline'`), because each page injects its
  original stylesheet. Scripts stay `'self'` only.
- Changes from the original design: passwords need 8+ characters, the demo login hint was removed
  from the sign-in page, the listing sidebar price got its missing style, and listing text got
  side padding on phones.
