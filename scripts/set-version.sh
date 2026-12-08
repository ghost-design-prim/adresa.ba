#!/usr/bin/env bash
# Set the app version everywhere it lives, e.g.:   scripts/set-version.sh 0.2.0-beta
# Then add a section to CHANGELOG.md, commit, and tag:   git tag v0.2.0-beta && git push --tags
set -euo pipefail
v="${1:?usage: scripts/set-version.sh <version, e.g. 0.2.0-beta or 1.0.0>}"
if ! [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-(beta|rc)(\.[0-9]+)?)?$ ]]; then
  echo "Version must look like 0.2.0-beta, 0.9.0-rc.1 or 1.0.0" >&2; exit 1
fi
root="$(cd "$(dirname "$0")/.." && pwd)"
sed -i.bak -E "s/^__version__ = \".*\"/__version__ = \"$v\"/" "$root/backend/app/version.py"
rm -f "$root/backend/app/version.py.bak"
(cd "$root/frontend" && npm version "$v" --no-git-tag-version --allow-same-version >/dev/null)
echo "Version set to $v (backend/app/version.py, frontend/package.json)."
