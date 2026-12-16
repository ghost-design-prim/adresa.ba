# Putting Adresa on a server, safely

This guide takes a brand-new Ubuntu server (a "VPS" from any hosting company) to a locked-down
server running the app on your own domain with HTTPS. Plan about an hour the first time.

You need:
- a VPS with **Ubuntu 24.04** (22.04 also works). 1 GB RAM is enough (for example Google Cloud's free
  e2-micro) if you also do "Step 4b" below
- a **domain name** (e.g. `adresa.ba`) whose settings you can change
- a terminal on your computer (Mac: Terminal. Windows: PowerShell or Windows Terminal)

What the server will look like at the end:

```
internet ──▶ firewall (ufw): only 22, 80, 443 get through
               │
               ├── 22  SSH: only you, only with your key (no passwords, no root)
               └── 80/443  Caddy (frontend container) ──▶ backend ──▶ database
                                                         (inside Docker only, never reachable from outside)
```

---

## Step 1: Make an SSH key on your computer (once)

An SSH key is a pair of files: a **private key** that never leaves your computer, and a **public key**
you give to the server. Logging in with a key is far safer than a password: there's nothing to guess.

```
ssh-keygen -t ed25519 -C "my laptop"
```

Press Enter to accept the place it saves to, and choose a passphrase (a password for the key file
itself, in case your laptop is stolen). It makes two files in `~/.ssh/`:
- `id_ed25519`, the private key. **Never share it.**
- `id_ed25519.pub`, the public key (one line of text). This is the one you give out.

Show the public key so you can copy it:
```
cat ~/.ssh/id_ed25519.pub
```

## Step 2: Order the server with your key

When ordering the VPS, choose Ubuntu 24.04. Most hosting panels have an **"SSH keys"** field: paste your
public key there. Note the server's **IP address** (e.g. `203.0.113.7`).

(If the panel has no SSH key field and emails you a root password instead, that's fine: after your first
login, run `ssh-copy-id root@203.0.113.7` from your computer to put your key on the server.)

## Step 3: Point your domain at the server

In your domain company's DNS settings, add an **A record**:

| Type | Name | Value |
|------|------|-------|
| A | `@` (for adresa.ba) | the server's IP |

It can take a few minutes to an hour to work. Check with `ping adresa.ba`: it should show the
server's IP.

## Step 4: Lock the server down (the script)

Copy the script from this project to the server, then log in as root and run it.
Replace `203.0.113.7` with your server's IP, and `adresa` with the user name you want:

```
scp deploy/harden-server.sh root@203.0.113.7:
ssh root@203.0.113.7
bash harden-server.sh adresa
```

It asks for one thing: a password for the new user `adresa`. You'll never log in with it (logins use your
key); it's what `sudo` asks for before admin commands. Use a long one and save it in a password manager.

What the script does, and why:

1. **Updates everything** and installs the security tools.
2. **Creates your everyday user** (`adresa`) with `sudo` rights, and gives it your SSH key.
   Working as `root` all the time is risky: one typo can break the whole server. Your own user has to
   type `sudo` before admin commands, which makes you stop and think.
3. **SSH: keys only.** Password logins and root logins are switched off, and only your user may log in.
   Bots try thousands of passwords on every server on the internet every day; with passwords off, those
   guesses can never work. (The settings are in `/etc/ssh/sshd_config.d/00-adresa-hardening.conf`.)
   The script refuses to do this step if your user has no key, so you can't lock yourself out.
4. **Firewall (ufw):** everything coming in is blocked except **22** (SSH), **80** (HTTP, which Caddy turns
   into HTTPS and Let's Encrypt uses to give you a certificate) and **443** (HTTPS). Port 22 is also
   "rate limited": an address that opens more than 6 connections in 30 seconds is held back.
5. **Automatic security updates** every night. If an update needs a restart, the server restarts at 04:00
   and the app comes back by itself.
6. **fail2ban:** watches SSH logins and blocks an address for an hour after 5 failed tries in 10 minutes.
7. **Docker**, from Docker's own package source, and lets your user run it.

**Before closing the root window**, open a **new** terminal and check that you can log in as your user:
```
ssh adresa@203.0.113.7
```
If that works, close the root window. From now on, always log in as `adresa`.

## Step 4b: Small servers (1 GB RAM)

Skip this if your server has 2 GB or more. On a 1 GB server, run the second script too:

```
scp deploy/low-memory-server.sh adresa@203.0.113.7:
ssh adresa@203.0.113.7
sudo bash low-memory-server.sh
```

What it does, and why:

1. **Adds 2 GB of swap.** Swap is a file on the disk that Linux uses as extra memory when the real memory
   is full. It's much slower than real memory, but it means a busy moment (a big import, an update)
   makes the server slow for a few seconds instead of killing the app.
2. **Uses swap only when it has to** (`swappiness = 10`), so day to day everything stays in fast memory.
3. **Caps the system log** at 50 MB on disk and 20 MB in memory. Without a cap it can slowly grow to
   gigabytes.
4. **Caps Docker's logs** at 10 MB per file, 3 files per container (docker-compose.yml does this for the
   app too).
5. **Switches off services a cloud server never uses** (snap, USB sticks, mobile modems, crash reports
   and a few more). Together they free about 50 to 100 MB. The script lists every one with the
   reason, and how to switch it back on.

The app itself is also set up to stay small (docker-compose.yml):

| Container | Memory limit | Why it stays small |
|-----------|--------------|--------------------|
| db (PostgreSQL) | 256 MB | small memory settings (`shared_buffers=32MB`, at most 20 connections, no parallel workers) |
| backend (Python) | 384 MB | one worker process, at most 5 database connections, photos shrunk on upload, imports and exports go through the disk instead of memory |
| frontend (Caddy) | 128 MB | only serves ready-made files; `GOMEMLIMIT` tells it to clean up early |

A limit is a ceiling: if one container ever goes over it, Docker restarts just that container instead
of the whole server running out of memory.

**Build on your computer, not on the server.** Building the website needs Node and a lot of memory for a
minute. On a 1 GB server use `deploy/ship.sh` from your computer instead of `--build` on the server
(steps 7 and "Updating the app later" show both ways).

## Step 5: Put the app on the server

Logged in as `adresa`:

```
git clone https://github.com/ghost-design-prim/adresa.ba.git
cd adresa.ba
```

The repository is private, so `git clone` asks for your GitHub user name and a **token** instead of a
password: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** →
Generate, give it access to only `adresa.ba` with "Contents: Read-only", and paste it as the password.

(Or, without git: on your computer run `scp -r adresa adresa@203.0.113.7:` from the folder above it.
Leave out your local `.env`; you make a new one on the server in the next step.)

## Step 6: The settings file (.env), with a strong database password

```
cp .env.example .env
openssl rand -hex 32
```

The second command prints 64 random letters and digits, like `9f2c41d7a0be63e8...`. That's your new
database password. Open the settings file with `nano .env` and fill in:

```
DB_PASSWORD=<the 64 characters you just made>
GOOGLE_CLIENT_ID=<from Google Cloud Console, see README "Admin panel sign-in">
GOOGLE_CLIENT_SECRET=<from Google Cloud Console>
OWNER_EMAIL=<your Gmail>
SITE_ADDRESS=adresa.ba
LAN_IP=
```

Save with Ctrl+O, Enter, then Ctrl+X. Then make the file readable only by you (it holds secrets):
```
chmod 600 .env
```

Why the password matters even though the database isn't reachable from outside: it's the last lock if
something else ever goes wrong (for example a future bug), and the database holds every account and enquiry.

**The app checks this for you.** When `SITE_ADDRESS` is a real domain, the backend refuses to start if
`DB_PASSWORD` is shorter than 20 characters or an example value like `change-me`, and
`docker compose logs backend` says exactly what to do. On your own computer (`SITE_ADDRESS=localhost`)
any password still works, so testing stays easy.

**Set the password before the first start.** The database saves its password the first time it is created
and ignores `DB_PASSWORD` after that. To change it later, see "Changing the database password" below.

## Step 7: Start it

On a server with 2 GB or more, build and start it on the server:
```
docker compose up -d --build
```

On a 1 GB server, build on **your computer** and send it over (needs Docker on your computer). From the
adresa folder on your computer:
```
bash deploy/ship.sh adresa@203.0.113.7
```

Then, on the server:
```
docker compose ps
docker compose logs -f backend      (Ctrl+C to stop watching)
```

Open `https://adresa.ba`. The first visit can take half a minute while Caddy gets the
certificate from Let's Encrypt.

## Step 8: Check that only the right doors are open

On the server:
```
sudo ufw status            # 22, 80, 443 only
docker compose ps          # only "frontend" shows ports (0.0.0.0:80, 0.0.0.0:443); db and backend show none
```

From **your computer** (not the server), these must fail or time out:
```
nc -vz -w 5 adresa.ba 5432      # the database port
nc -vz -w 5 adresa.ba 8000      # the backend port
ssh root@adresa.ba              # "Permission denied": root login is off
```
(On Windows: `Test-NetConnection adresa.ba -Port 5432` in PowerShell.)

**Important about Docker and the firewall:** Docker opens the ports listed under `ports:` in
`docker-compose.yml` by itself, *past* ufw. That's why only the frontend has `ports:`. Never add `ports:` to
`db` or `backend`, not even "just for a minute": it would put the database or the API on the internet
regardless of the firewall.

## Updating the app later

```
cd ~/adresa
git pull
docker compose up -d --build
```

On a 1 GB server, run this on your computer instead (it does the `git pull` on the server for you):
```
bash deploy/ship.sh adresa@203.0.113.7
```

## Changing the database password

The database keeps the password it was created with, so changing `DB_PASSWORD` alone breaks the
connection. Do both, in this order:

```
NEW=$(openssl rand -hex 32)
docker compose exec db psql -U adresa -d adresa -c "ALTER USER adresa WITH PASSWORD '$NEW';"
sed -i "s/^DB_PASSWORD=.*/DB_PASSWORD=$NEW/" .env
docker compose up -d
```

## If you get locked out

Every hosting company has a **web console** ("VNC", "Console" or "Rescue") in its control panel that
works even with SSH broken. Log in there as `adresa` with the sudo password from step 4, then fix
`~/.ssh/authorized_keys` or the file `/etc/ssh/sshd_config.d/00-adresa-hardening.conf`, and run
`sudo systemctl restart ssh`.

## Handy commands

| What | Command |
|------|---------|
| Who is blocked by fail2ban | `sudo fail2ban-client status sshd` |
| Unblock an address | `sudo fail2ban-client set sshd unbanip 1.2.3.4` |
| Firewall rules | `sudo ufw status verbose` |
| Did the nightly updates run | `cat /var/log/unattended-upgrades/unattended-upgrades.log` |
| App logs | `docker compose logs --tail 100 backend` |
| Memory: whole server | `free -h` |
| Memory: per container | `docker stats --no-stream` |
