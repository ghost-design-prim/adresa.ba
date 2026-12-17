# Changelog

All notable changes to Adresa. Versions follow [Semantic Versioning](https://semver.org):
`0.x.y-beta` while in beta, `0.x.y-rc.N` for release candidates, `1.0.0` for the production launch.
The plan from here to 1.0 is in [ROADMAP.md](ROADMAP.md).

## [Unreleased]

### Added
- Smoother interface: a pill that glides to the chosen option on every tab-like control (Kupovina/Najam,
  theme, the top bar, admin tabs, day pickers, gallery thumbnails); skeletons shaped like the real content while
  anything loads, crossfading into it without a jump; dropdowns and the account menu grow out of the
  button that opened them; the admin listing search widens when you click into it. All of it respects
  "reduce motion".
- The account button (top right) shows your Google profile photo once you sign in again, and the
  usual icon when there is none or it doesn't load. The photo's address is saved at sign-in
  (migration 0006), and images from Google's photo host are allowed by the site's security policy.
- Quicker loading: the corner loader shows for at least 300 ms (was 420), and the homepage intro
  takes about 1.1 s (was about 3.4 s). The intro plays only when a visit starts on the homepage,
  not when you come back to it (Kako radi, the logo, Back); the logo there now scrolls to the top.
- The top bar switches pages at once, without the fade or the corner loader: its sliding pill is
  the transition.
- Link previews: Open Graph and Twitter tags, a 1200×630 preview image (`og-image.png`), per-page
  titles and descriptions (a listing's address and price on its page). Set `SITE_URL` at build time
  if the site isn't on adresa.ba.
- Every form (Prodaj, Kontakt, a message or a viewing on a listing) needs sign-in, checked by the
  server too. Visitors see **Prijavi se da pošalješ** with the Google button instead of the form.
  Signed-in users get their name, email and phone filled in. The email is locked to the account:
  the server saves the account's email, whatever the form sends.
- An optional phone number on the account, added or changed in **Postavke** (Google doesn't give
  one, so sign-in doesn't ask). After a form is sent from an account without a phone, it asks
  "Je li ovo tvoj broj (…)? Želiš li ga povezati s profilom?" and saves it only on **Da, poveži**.
- Everyone signs in with Google. The first sign-in makes the account; an existing account with the
  same Google-verified email is linked to it. The account menu (top right) has **Odjavi se** for
  everyone and **Admin stranica** for the owner, super admins and admins. The **Tim** tab suggests
  people who have already signed in.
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
- Email and password sign-in and registration are removed (with their code; see README, Accounts).
  The admin page no longer has its own sign-in or cookie: it uses the site sign-in, and the team
  list decides who gets in. Signed-in accounts that aren't on the list get 403 on every admin address.
- The Google redirect address is now `/api/auth/google/callback` (was `/api/admin/auth/google/callback`):
  add it in Google Cloud Console.
- The backend listens on IPv6 as well as IPv4, so the frontend can reach it over Railway's private
  network, which can be IPv6 only.
- The site's pages (`index.html`) are now sent with `Cache-Control: no-cache`, so browsers check for
  a new version on every visit and a new deploy shows up right away. Build files under `/assets`
  keep their one-year cache, since their names change with every build.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` are gone: the old admin site account is removed when the
  database is upgraded.
- Speed limits are counted in the database, so they hold across backend replicas.
- Start-up (migrations, owner, signing secret, demo listings) runs one replica at a time.
- The backend sends the security headers too, not only Caddy.

### Fixed
- On the search page, **Najam** or **Kupi** in the top bar changed the address but not the results,
  and a second click left a blank screen (the page faded out and never came back). Both links now
  switch the search, and clicking a link to the page that is already open no longer blanks it.
- Every page change made the whole page fade in again: each page's stylesheet was added only after
  the header had already been drawn without it, so all colours animated in and the page's fade-in
  restarted. The stylesheet is now in place before anything is drawn.
- **Kako radi** from another page now lands on its section, even when listings load above it.
- On the homepage, the dark intro curtain came back for a moment after lifting and then faded out
  (a dark flash before the page). It now stays gone once it has lifted.
- The admin page's loader played, vanished for a moment (a dark flash in the dark theme) and played
  again: it was mounted afresh for each sign-in state. It now plays once.
- Full-height layouts use `svh`, so pages don't jump on phones when the browser bar hides.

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
