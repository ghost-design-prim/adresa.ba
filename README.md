# Adresa.ba

A real-estate site for Sarajevo: buy and rent listings, search, saved favorites, viewing bookings,
contact and "sell with us" forms, and an admin panel. The frontend is React (a page-by-page
recreation of the Adresa HTML design). The backend is FastAPI with PostgreSQL. It uses the same
architecture as fiki-rentals-app. Everyone signs in with Google, like fiki-rentals-app.

**Version: 0.1.0-beta.** See [CHANGELOG.md](CHANGELOG.md) for what's in each version and
[ROADMAP.md](ROADMAP.md) for the plan to 1.0. The version is shown in the site footer and at
`/api/version`. Change it with `scripts/set-version.sh`.

## What's inside

```
backend/    FastAPI + SQLAlchemy + Alembic (Python 3.12)
  app/core       config, database, migrations, Google sign-in, sessions, rate limits, startup safety checks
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
| `/prodaj` | "Sell / rent out with us" form (every form needs sign-in) |
| `/kontakt`, `/o-nama`, `/provizija` | Contact form, about, commission |
| `/sacuvano` | Saved listings (works without an account) |
| `/razgledi` | My booked viewings, with cancel |
| `/prijava` | Sign in with Google (makes the account on first sign-in) |
| `/postavke` | Account settings (phone number, theme, saved listings) |
| `/admin` | Admin page (owner, super admins, admins only): listings, messages, viewings, blocking times, team |
| `/admin/nema-pristupa` | Shown to signed-in accounts that aren't on the team list (`/admin` shows it too) |

The old `Adresa-*.html` links redirect to the new paths.

## Run it on your computer

You need Docker Desktop.

```bash
cp .env.example .env        # the defaults are fine locally
docker compose up -d --build
```

Open https://localhost (accept the local certificate once). The admin panel is at
https://localhost/admin. Signing in needs Google set up first: see [Sign-in with Google](#sign-in-with-google).
With `SEED_DEMO=true` an empty database is filled with the 21 demo listings from the design.

### Without Docker (development)

```bash
# database
createdb adresa                                # or any Postgres you have
# backend
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
DATABASE_URL=postgresql+psycopg://user:pass@localhost/adresa \
OWNER_EMAIL=you@gmail.com GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... COOKIE_SECURE=false \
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

- **Accounts.** Everyone signs in with Google; there are no passwords. The first sign-in makes the
  account. Sessions are a signed cookie (HttpOnly, Secure, SameSite=Lax) that lasts 30 days. The
  signing secret is generated once and kept in the database. An account is tied to its Google
  account by Google's account id, so it keeps working if the person's Gmail address changes.
  If an account with the same email already exists, it is linked to the Google account, but only
  because Google has verified that email; an account is never tied to two Google accounts.
  *Decision (Dec 2026):* email and password sign-in was removed, together with its code (password
  hashing, register and login routes, the Prijava form). It is in git history before migration
  0004 if a password option is ever wanted again. More sign-in options (other providers) may be
  added later: each gets its own column on `users` next to `google_sub` and its own route in
  `routers/auth.py`.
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
- **Protection.** Every API call needs the `X-Requested-With` header (CSRF). Google
  sign-in, the public forms and bookings are rate limited. Online, the app refuses to
  start with a weak database password.

## Admin page and roles

Everyone signs in the same way, with **Google**. A signed-in account whose Gmail is on the
**team list** (the **Tim** tab) gets a role, sees **Admin stranica** in the account menu (top
right), and can open `/admin`. Everyone else sees only the normal menu (saved listings, viewings,
settings, **Odjavi se**), and gets "Nema pristupa" (no access) at `/admin`.

- **The owner**: your Gmail goes in `.env` as `OWNER_EMAIL`. That account is always the owner and
  can't be changed or removed in the app, so you can never lock yourself out. To hand over
  ownership, change `OWNER_EMAIL` on the server and restart: the old owner is taken off the list.
- **Everyone else**: admin page → **Tim** → pick someone who has already signed in (the address
  field suggests them) or type any Gmail, pick a role → **Dodaj**. No invitation is sent: the
  next time they open the site signed in, they have the **Admin stranica** link. The role list
  next to each person changes their role; the bin removes them and takes their access away at
  once (they stay signed in to the site as a normal visitor). Nobody can change or remove
  themselves or the owner.

| | Owner | Super admin | Admin |
|---|---|---|---|
| See listings, messages, viewings, blocked times, the team | yes | yes | yes |
| Add, edit, delete listings and photos | yes | yes | no |
| Mark messages done, delete them; cancel viewings; block times | yes | yes | no |
| Add people, change roles, remove people | yes | yes | no |

Roles are enforced in the backend (`app/core/auth.py`, `admin_only`) on every admin address: not
signed in is refused (401), signed in but not on the team list is refused (403), any team member
may look (GET), and only super admins and the owner may change anything. The role is looked up on
every request, so a change takes effect at once. Hiding the menu link and buttons in the app is only
a convenience. `tests/test_auth.py` walks every API address and fails if a new one is left open.

## Sign-in with Google

### Set up Google sign-in (once, about 10 minutes)

1. Open **https://console.cloud.google.com** and sign in with your Google account.
2. At the top, click the project picker → **New project**. Name it `Adresa` → **Create**, then select it.
3. In the search bar type **Google Auth Platform** and open it. Click **Get started**:
   - App name: `Adresa`. User support email: your Gmail. **Next**.
   - Audience: **External**. **Next**.
   - Contact email: your Gmail. **Next**, tick the agreement, **Create**.
4. Left menu **Audience** → **Publish app** → **Confirm**. (The app only asks Google for name and
   email, so Google doesn't need to review it. Who gets into the admin page is decided by the team list.)
5. Left menu **Clients** → **Create client**:
   - Application type: **Web application**. Name: `Adresa web`.
   - **Authorized redirect URIs** → **Add URI**, one per address you open the site on:
     - `https://localhost/api/auth/google/callback` (on your computer, Docker)
     - `http://localhost:5173/api/auth/google/callback` (development without Docker)
     - `https://adresa.ba/api/auth/google/callback` (online; or your `xxx.up.railway.app` address)
   - **Create**.
6. Copy the **Client ID** and **Client secret** into `.env` (or the Railway variables), together
   with your Gmail. The secret is a password: never share it or put it on GitHub.
   ```
   GOOGLE_CLIENT_ID=1234567890-abc...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   OWNER_EMAIL=you@gmail.com
   ```
7. Restart (`docker compose up -d --build`), open **https://localhost/prijava** and click
   **Prijava s Google računom**.

Google only signs in on addresses with a real name (`localhost` or a domain), **never on an IP
address** like `https://192.168.1.20`.

## Configuration (`.env`)

| Variable | Meaning |
|---|---|
| `DB_PASSWORD` | Postgres password. Online it must be long and random. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in, for everyone (see above). |
| `OWNER_EMAIL` | The owner's Gmail: always full access to the admin page. |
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
counted in the database, and the replicas take turns at start-up (migrations, owner, demo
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
  | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from Google Cloud Console (see [Sign-in with Google](#sign-in-with-google)) |
  | `OWNER_EMAIL` | the owner's Gmail |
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

- Sign-in is Google only for now (see **Accounts** above for the decision and how to add more).
- The CSP allows inline styles (`style-src 'unsafe-inline'`), because each page injects its
  original stylesheet. Scripts stay `'self'` only.
- Changes from the original design: the sign-in page is Google only, the listing sidebar price got its missing style, and listing text got
  side padding on phones.
