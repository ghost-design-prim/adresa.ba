# Changelog

All notable changes to Adresa. Versions follow [Semantic Versioning](https://semver.org):
`0.x.y-beta` while in beta, `0.x.y-rc.N` for release candidates, `1.0.0` for the production launch.
The plan from here to 1.0 is in [ROADMAP.md](ROADMAP.md).

## [Unreleased]

### Added
- Railway hosting: a root `Dockerfile` builds one image where the backend also serves the React
  app with the same security headers as Caddy. It reads Railway's `PORT` and `DATABASE_URL`
  (`postgresql://` is accepted), and the startup safety checks always run on Railway.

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
