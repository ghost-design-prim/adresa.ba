# Roadmap: beta 0.1 → production 1.0

A suggested path. Each step is one minor version. Reorder freely: the version numbers just count
the steps.

| Version | Goal | Main work |
|---|---|---|
| **0.1 beta** ✅ | Working app | Design rebuilt in React, backend and database, admin panel |
| 0.2 beta | Sign-in | Google sign-in (OAuth) for the admin panel, with roles ✅; Google sign-in for everyone, replacing email and password ✅ (unreleased); more sign-in options later |
| 0.3 beta | Online for testers | Server and domain, HTTPS, daily database backups, `SEED_DEMO=false` |
| 0.4 beta | Notifications | Email to the agency on new messages and bookings; booking confirmation to the visitor |
| 0.5 beta | Real content | Real listings and photos, page titles and previews for sharing, sitemap |
| 0.9 RC | Launch-ready | Security review, privacy policy and cookie notice, testing on real phones, fixing tester reports |
| **1.0** | Production | Public launch |

## Rules

- **Beta (0.x.y-beta):** features can still change, and data may be reset between versions.
- **Release candidate (0.9.0-rc.N):** no new features, only fixes. Data is kept.
- **1.0.0 and later:** for each release, bump the patch (1.0.1) for fixes, the minor (1.1.0) for new
  features, and the major (2.0.0) for anything that breaks existing data or links.

## How to release

```bash
scripts/set-version.sh 0.2.0-beta      # updates the backend and the frontend
# move the [Unreleased] notes in CHANGELOG.md under a new "## [0.2.0-beta] - date" heading
git commit -am "Release 0.2.0-beta"
git tag v0.2.0-beta && git push && git push --tags
```

Then create a GitHub release from the tag, using that version's changelog section.
