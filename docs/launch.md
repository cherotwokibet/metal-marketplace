# Put the marketplace online

One server runs everything: the shop, the API with both panels, the database, and HTTPS. These steps suit any Ubuntu 24.04 server with 2 cores, 4 GB of memory and 40 GB of disk or more.

In a test, the running stack used about 0.6 GB of memory and a release needed about 2.5 GB more, so 4 GB is enough for the pilot. `prepare` adds 4 GB of swap to be safe.

## 1. Before you start
- A server with Ubuntu 24.04, and its IP address.
- A domain. This guide uses `shop.co.ke` for buyers and `api.shop.co.ke` for the API and panels. Replace both with yours.
- An Africa's Talking account with an approved sender name. The shop opens without it, but buyers can't sign in.

## 2. Point the domain at the server
Add two `A` records, one for each address, with the server's IP. Don't add `AAAA` records: visitors over IPv6 would all look like one person to the limit on SMS codes. If the domain is on Cloudflare, set both records to "DNS only" for the same reason.

## 3. Set up the server
Sign in with `ssh root@SERVER_IP`, then:

```bash
apt-get update && apt-get install -y git
git clone https://github.com/cherotwokibet/metal-marketplace.git /opt/metal-marketplace
cd /opt/metal-marketplace
bash deploy/server.sh prepare
bash deploy/server.sh configure shop.co.ke api.shop.co.ke
nano deploy/.env
```

In `deploy/.env`, fill in `SHOP_NAME`, `SHOP_PHONE`, `MARKETPLACE_NAME` and the three `AT_` lines. Leave the `S3_` lines empty, and photos and documents stay on this server.

Copy `deploy/.env` and `deploy/backup.env` into a password manager now.

## 4. Start it

```bash
bash deploy/server.sh release
bash deploy/server.sh first-setup you@example.com
```

The first release takes several minutes. `first-setup` prints the staff password once, and then checks every address.

## 5. Copy backups off the server
The server saves a backup at 02:15 Kenya time each night and keeps a week of them. A lost server would take those with it, so send copies elsewhere:

1. In Cloudflare R2, make a **private** bucket, and an API token that can read and write only that bucket.
2. In `deploy/backup.env`, fill in `RESTIC_REPOSITORY`, `BACKUP_ACCESS_KEY_ID` and `BACKUP_SECRET_ACCESS_KEY`.
3. Run `bash deploy/server.sh backup`, then `bash deploy/server.sh test-restore`.

The copies are encrypted before they leave. They still hold buyers' details and leave Kenya, so include them in the lawyer's review.

## 6. Before you tell anyone
- [ ] Sign in to the shop with a real phone, and get the SMS
- [ ] Sign in to the staff panel at `/dashboard` and the workshop panel at `/seller` on the API address
- [ ] Place a real order and take it to the end
- [ ] Finish the list in [handover.md](handover.md)

## Later

| Task | Command |
| --- | --- |
| Put out a new version | `git pull && bash deploy/server.sh release` |
| Apply a change to `deploy/.env` | `bash deploy/server.sh release` |
| Check that everything answers | `bash deploy/server.sh check` |
| Go back one version | `bash deploy/server.sh rollback` |
| See what went wrong | `bash deploy/server.sh logs api` |

A release first takes a backup, and the shop is away for up to a minute while it restarts. A rollback changes the program, not the database.

## Restore after a disaster
Set up a new server with step 3, but put your saved `deploy/.env` and `deploy/backup.env` in place instead of running `configure`. Run `release`, then load the newest backup:

```bash
C="docker compose --env-file deploy/.env -f docker-compose.yml -f deploy/server.yml --profile full"
set -a; . deploy/backup.env; set +a
export AWS_ACCESS_KEY_ID=$BACKUP_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY=$BACKUP_SECRET_ACCESS_KEY
restic restore latest --target /tmp/restore
cd /tmp/restore/var/backups/metal-marketplace && ls     # one db-….dump and one files-….tar.gz
DB=$PWD/$(ls db-*.dump) FILES=$PWD/$(ls files-*.tar.gz); cd /opt/metal-marketplace

$C stop api storefront
$C exec -T postgres dropdb -U postgres metal_marketplace
$C exec -T postgres createdb -U postgres metal_marketplace
$C exec -T postgres pg_restore -U postgres --no-owner -d metal_marketplace < "$DB"
$C run --rm --no-deps -T --entrypoint tar api -C /app/packages/api/.medusa/server -xzf - < "$FILES"
bash deploy/server.sh release
```
