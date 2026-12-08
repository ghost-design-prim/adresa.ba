#!/usr/bin/env bash
# Makes a small Ubuntu server (1 GB RAM, e.g. Google Cloud e2-micro) comfortable for Adresa.
#
# Run it ONCE, as root, after harden-server.sh:
#     sudo bash low-memory-server.sh
#
# What it does (deploy/SERVER_SETUP.md, "Small servers (1 GB RAM)", explains each one):
#   1. Adds a 2 GB swap file: spare "memory" on disk, so a busy moment slows down instead of crashing
#   2. Tells Linux to use swap only when it really has to (swappiness 10)
#   3. Caps the system log (journald) at 50 MB on disk and 20 MB in memory
#   4. Caps Docker's own logs: 10 MB per file, 3 files per container
#   5. Switches off background services a small server doesn't need
#
# Safe to run again: every step checks what is already there.
# Optional: SWAP_SIZE=1G sudo -E bash low-memory-server.sh   (default 2G)

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run this as root:  sudo bash $0" >&2; exit 1
fi

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
SWAP_SIZE="${SWAP_SIZE:-2G}"
SWAP_FILE=/swapfile

# ---------------------------------------------------------------------------------------------
say "1/5 Swap file ($SWAP_SIZE)"
if swapon --show=NAME --noheadings | grep -q .; then
  echo "Swap is already on:"
  swapon --show
else
  fallocate -l "$SWAP_SIZE" "$SWAP_FILE" || dd if=/dev/zero of="$SWAP_FILE" bs=1M count="$(( ${SWAP_SIZE%G} * 1024 ))"
  chmod 600 "$SWAP_FILE"          # only root may read it: it can hold bits of anything that was in memory
  mkswap "$SWAP_FILE"
  swapon "$SWAP_FILE"
fi
# turn it back on after every restart
grep -qs "^$SWAP_FILE " /etc/fstab || { [[ -f $SWAP_FILE ]] && echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab; }

# ---------------------------------------------------------------------------------------------
say "2/5 Use swap only when needed"
cat > /etc/sysctl.d/90-adresa-memory.conf <<'CONF'
# Added by deploy/low-memory-server.sh
# 0-100: how eagerly Linux moves memory to swap. 10 = keep things in real memory as long as possible.
vm.swappiness = 10
# keep the list of files and folders in memory a bit longer (makes the disk feel faster)
vm.vfs_cache_pressure = 50
CONF
sysctl --system >/dev/null
echo "swappiness is now $(cat /proc/sys/vm/swappiness)"

# ---------------------------------------------------------------------------------------------
say "3/5 System log (journald): at most 50 MB on disk, 20 MB in memory, 2 weeks"
mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/90-adresa-size.conf <<'CONF'
# Added by deploy/low-memory-server.sh
[Journal]
SystemMaxUse=50M
RuntimeMaxUse=20M
MaxRetentionSec=2week
CONF
systemctl restart systemd-journald
journalctl --vacuum-size=50M >/dev/null 2>&1 || true

# ---------------------------------------------------------------------------------------------
say "4/5 Docker logs: 10 MB per file, 3 files per container"
mkdir -p /etc/docker
if [[ -s /etc/docker/daemon.json ]] && ! grep -q '"log-opts"' /etc/docker/daemon.json; then
  echo "/etc/docker/daemon.json already has other settings; leaving it alone."
  echo "docker-compose.yml caps the app's logs by itself, so this is fine."
elif [[ ! -s /etc/docker/daemon.json ]]; then
  cat > /etc/docker/daemon.json <<'CONF'
{
  "log-driver": "local",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
CONF
  if command -v docker &>/dev/null; then systemctl restart docker; fi
else
  echo "Docker log limits are already set."
fi

# ---------------------------------------------------------------------------------------------
say "5/5 Switching off services this server doesn't need"
# Each one is only touched if it exists. None of them is needed to run Docker, SSH or the app.
#   snapd           installs "snap" apps; the app runs in Docker instead (~20-40 MB)
#   multipathd      for servers with several cables to big storage systems
#   ModemManager    mobile (3G/4G) modems
#   udisks2         mounting USB sticks
#   fwupd           firmware updates for physical hardware; a cloud server has none
#   packagekit      software-center helper for desktops; apt and unattended-upgrades work without it
#   apport          collects crash reports for Ubuntu developers
#   motd-news       downloads Ubuntu news for the login screen
#   lxd-agent       for running inside LXD, not used here
# To undo one later:  sudo systemctl unmask <name> && sudo systemctl enable --now <name>
for unit in snapd.service snapd.socket snapd.seeded.service multipathd.service multipathd.socket \
            ModemManager.service udisks2.service fwupd.service packagekit.service apport.service \
            motd-news.timer lxd-agent.service; do
  if systemctl list-unit-files "$unit" --no-legend 2>/dev/null | grep -q .; then
    systemctl disable --now "$unit" >/dev/null 2>&1 || true
    systemctl mask "$unit" >/dev/null 2>&1 || true
    echo "  off: $unit"
  fi
done

# ---------------------------------------------------------------------------------------------
say "Done"
free -h
cat <<'MSG'

Swap is on, logs are capped and unused services are off.
Check memory any time with:   free -h        (and per container:  docker stats --no-stream)
MSG
