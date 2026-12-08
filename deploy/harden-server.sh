#!/usr/bin/env bash
# Locks down a FRESH Ubuntu server (22.04 or 24.04) for Adresa, and installs Docker.
#
# Run it ONCE, as root, right after you get the server:
#     sudo bash harden-server.sh adresa
# ("adresa" is the name of the everyday user it creates; pick any lowercase name.)
#
# What it does, step by step (deploy/SERVER_SETUP.md explains each one):
#   1. Installs updates and the security tools (firewall, fail2ban, automatic updates)
#   2. Creates your everyday user, with sudo, and copies root's SSH key to it
#   3. SSH: keys only, no passwords, no root login
#   4. Firewall (ufw): only SSH (22), HTTP (80) and HTTPS (443) are open
#   5. Security updates install by themselves every night
#   6. fail2ban: blocks addresses that keep guessing SSH logins
#   7. Installs Docker (from Docker's own package source) and lets your user run it
#
# Safe to run again: every step checks what is already there.
# It refuses to switch off password logins unless your user has an SSH key, so you can't lock yourself out.

set -euo pipefail

NEW_USER="${1:-}"
if [[ $EUID -ne 0 ]]; then
  echo "Run this as root:  sudo bash $0 <username>" >&2; exit 1
fi
if [[ ! "$NEW_USER" =~ ^[a-z][a-z0-9_-]{0,31}$ ]]; then
  echo "Give the name of the user to create, in lowercase, e.g.:  sudo bash $0 adresa" >&2; exit 1
fi
if ! grep -qsE '^ID=ubuntu' /etc/os-release; then
  echo "This script is written for Ubuntu. Stopping so nothing half-works." >&2; exit 1
fi

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
export DEBIAN_FRONTEND=noninteractive

# ---------------------------------------------------------------------------------------------
say "1/7 Installing updates and security tools"
apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install ufw fail2ban unattended-upgrades ca-certificates curl gnupg openssl

# ---------------------------------------------------------------------------------------------
say "2/7 Creating user '$NEW_USER'"
if id "$NEW_USER" &>/dev/null; then
  echo "User $NEW_USER already exists, keeping it."
else
  adduser --disabled-password --gecos "" "$NEW_USER"
  echo "Choose a password for $NEW_USER. You won't log in with it (SSH uses your key);"
  echo "it's what 'sudo' asks for when you run admin commands."
  passwd "$NEW_USER"
fi
usermod -aG sudo "$NEW_USER"

# The SSH key you gave the hosting company is in root's authorized_keys. Give the same key to the
# new user, so you can log in as them.
USER_HOME="$(getent passwd "$NEW_USER" | cut -d: -f6)"
install -d -m 700 -o "$NEW_USER" -g "$NEW_USER" "$USER_HOME/.ssh"
if [[ -s /root/.ssh/authorized_keys ]]; then
  touch "$USER_HOME/.ssh/authorized_keys"
  # add root's keys that the user doesn't have yet
  grep -vxFf "$USER_HOME/.ssh/authorized_keys" /root/.ssh/authorized_keys >> "$USER_HOME/.ssh/authorized_keys" || true
fi
if [[ -f "$USER_HOME/.ssh/authorized_keys" ]]; then
  chown "$NEW_USER:$NEW_USER" "$USER_HOME/.ssh/authorized_keys"
  chmod 600 "$USER_HOME/.ssh/authorized_keys"
fi

# ---------------------------------------------------------------------------------------------
say "3/7 SSH: keys only, no root login"
if ! grep -qsE '^(ssh-|ecdsa-|sk-)' "$USER_HOME/.ssh/authorized_keys"; then
  cat >&2 <<MSG

STOPPED before changing SSH: $NEW_USER has no SSH key yet, so switching off passwords would lock you out.
On YOUR computer run:   ssh-copy-id $NEW_USER@<server IP>
(or paste your public key, the one line in ~/.ssh/id_ed25519.pub, into $USER_HOME/.ssh/authorized_keys)
then run this script again.
MSG
  exit 1
fi
# "00-" so it comes first: for SSH settings, the first value found wins (Ubuntu's cloud images
# ship a 50-cloud-init.conf that switches passwords back on).
cat > /etc/ssh/sshd_config.d/00-adresa-hardening.conf <<CONF
# Added by deploy/harden-server.sh
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
AllowUsers $NEW_USER
CONF
sshd -t  # checks the settings; the script stops here if they're broken, before anything restarts
systemctl restart ssh 2>/dev/null || systemctl restart sshd

# ---------------------------------------------------------------------------------------------
say "4/7 Firewall: only 22 (SSH), 80 (HTTP) and 443 (HTTPS) open"
ufw default deny incoming
ufw default allow outgoing
ufw limit 22/tcp comment 'SSH (open, but blocks an address that opens 6+ connections in 30 seconds)'
ufw allow 80/tcp comment 'HTTP (Caddy redirects it to HTTPS, and Let'"'"'s Encrypt uses it)'
ufw allow 443/tcp comment 'HTTPS'
ufw --force enable
ufw status verbose

# ---------------------------------------------------------------------------------------------
say "5/7 Automatic security updates (nightly, restart at 04:00 if an update needs it)"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
CONF
cat > /etc/apt/apt.conf.d/52adresa-unattended-upgrades <<'CONF'
// Added by deploy/harden-server.sh. The app comes back by itself after a restart
// (docker-compose.yml: restart: unless-stopped).
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
CONF
systemctl enable --now unattended-upgrades

# ---------------------------------------------------------------------------------------------
say "6/7 fail2ban: 5 wrong SSH tries in 10 minutes = blocked for 1 hour"
cat > /etc/fail2ban/jail.local <<'CONF'
# Added by deploy/harden-server.sh
[DEFAULT]
bantime  = 1h
findtime = 10m
maxretry = 5
backend  = systemd

[sshd]
enabled = true
CONF
systemctl enable fail2ban
systemctl restart fail2ban

# ---------------------------------------------------------------------------------------------
say "7/7 Installing Docker"
if command -v docker &>/dev/null; then
  echo "Docker is already installed: $(docker --version)"
else
  # Docker's official instructions: https://docs.docker.com/engine/install/ubuntu/
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get -y -q install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker
usermod -aG docker "$NEW_USER"  # lets them run "docker compose" without sudo

# ---------------------------------------------------------------------------------------------
say "Done"
cat <<MSG

The server is locked down. BEFORE you close this window, test in a NEW terminal on your computer:

    ssh $NEW_USER@<server IP>

If that works, you're set. From now on always log in as $NEW_USER (root login is switched off).
If it doesn't, keep this window open and fix it here (deploy/SERVER_SETUP.md, "If you get locked out").

Next: deploy/SERVER_SETUP.md, step 5 (put the app on the server).
MSG
