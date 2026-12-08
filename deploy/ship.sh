#!/usr/bin/env bash
# Builds the app on YOUR computer and sends the finished images to the server, so the small server
# never has to run the heavy build itself (installing Node packages and building the website can need
# more memory than a 1 GB server has).
#
# Run it on your computer, from the adresa folder, whenever you want to update the server:
#     bash deploy/ship.sh adresa@203.0.113.7
#
# What it does:
#   1. Asks the server what kind of processor it has (most are amd64, some are arm64)
#   2. Builds the backend and frontend images for that processor, here
#   3. Packs them, sends them over SSH and unpacks them on the server (docker save | docker load)
#   4. On the server: git pull (for docker-compose.yml and friends), then restarts the app
#      with the new images, without building anything
#
# Needs: Docker on your computer, and SSH access to the server (deploy/SERVER_SETUP.md).
# Optional: APP_DIR=other-folder bash deploy/ship.sh ...   (folder on the server, default ~/adresa)

set -euo pipefail

SERVER="${1:-}"
APP_DIR="${APP_DIR:-adresa}"
IMAGES=(adresa-backend:latest adresa-frontend:latest)

if [[ -z "$SERVER" ]]; then
  echo "Say which server to send to, e.g.:  bash $0 adresa@203.0.113.7" >&2; exit 1
fi
if [[ ! -f docker-compose.yml ]]; then
  echo "Run this from the adresa folder (the one with docker-compose.yml)." >&2; exit 1
fi

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

say "1/4 Checking the server's processor"
case "$(ssh "$SERVER" uname -m)" in
  x86_64)        PLATFORM=linux/amd64 ;;
  aarch64|arm64) PLATFORM=linux/arm64 ;;
  *) echo "Unknown processor type on the server." >&2; exit 1 ;;
esac
echo "Building for $PLATFORM"

say "2/4 Building the images here"
DOCKER_DEFAULT_PLATFORM="$PLATFORM" DB_PASSWORD=unused docker compose build backend frontend

say "3/4 Sending them to the server (this can take a few minutes)"
docker save "${IMAGES[@]}" | gzip | ssh "$SERVER" 'gunzip | docker load'

say "4/4 Restarting the app on the server"
ssh "$SERVER" "cd $APP_DIR && git pull --ff-only && docker compose up -d --no-build && docker image prune -f >/dev/null && docker compose ps"

say "Done"
