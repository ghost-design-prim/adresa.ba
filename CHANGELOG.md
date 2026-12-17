# Changelog

All notable changes to Adresa. Versions follow [Semantic Versioning](https://semver.org):
`0.x.y-beta` while in beta, `0.x.y-rc.N` for release candidates, `1.0.0` for the production launch.
The plan from here to 1.0 is in [ROADMAP.md](ROADMAP.md).

## [Unreleased]

### Added
- The admin panel signs in with Google (same flow as fiki-rentals-app). `OWNER_EMAIL` in `.env` is
  the owner: always full access, can't be changed or removed in the app. The owner and super admins
  add people by Gmail address in the new **Tim** tab and give them a role: **Super admin** (can do
  everything the owner can) or **Admin** (sees everything, can't change anything). Google accounts
  that aren't on the list get a "Nema pristupa" page.
- Railway hosting as separate services: a frontend (Caddy serving the React app, `/api` forwarded
  over the private network and spread over all backend replicas) and a backend that can scale to
  several replicas. The backend reads `PORT`, accepts `postgresql://` database URLs, and always runs
  its safety checks on Railway.

### Changed
- The backend listens on IPv6 as well as IPv4, so the frontend can reach it over Railway's private
  network, which can be IPv6 only.
- The site's pages (`index.html`) are now sent with `Cache-Control: no-cache`, so browsers check for
  a new version on every visit and a new deploy shows up right away. Build files under `/assets`
  keep their one-year cache, since their names change with every build.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` are gone: the old admin site account is removed when the
  database is upgraded. Site accounts (saved listings, viewings) still use email and password.
- Speed limits are counted in the database, so they hold across backend replicas.
- Start-up (migrations, owner, signing secret, demo listings) runs one replica at a time.
- The backend sends the security headers too, not only Caddy.

## [0.1.0-beta] - 2026-12-08

First beta: the Adresa design rebuilt as a working app.

### Added
- React frontend recreating all 12 design pages: homepage with intro animation, search, listing,
  sell/rent out, contact, about, commission, saved, my viewings, sign in, settings, admin.
- FastAPI + PostgreSQL backend with Alembic migrations that run at startup.
- Email and password accounts (scrypt), signed session cookie, admin account from `.env`.
- Listings with photos stored in the database (up to 4K), search filters, featured listings.
- Favorites without an account, merged into the account on sign-in.
- Viewing bookings in 45-minute slots (Sarajevo time) with per-person limits; admin can block
  slots or whole days.
- Contact, sell and listing message forms, collected in the admin panel.
- Admin panel: listings (edited in place on the listing page), messages, viewings.
- Docker Compose setup with Caddy (HTTPS, security headers) and server deploy scripts.
- App version shown in the footer and at `/api/version`.

### Not yet
- Google sign-in (OAuth).

[Unreleased]: https://github.com/ghost-design-prim/adresa.ba/compare/v0.1.0-beta...HEAD
[0.1.0-beta]: https://github.com/ghost-design-prim/adresa.ba/releases/tag/v0.1.0-beta
