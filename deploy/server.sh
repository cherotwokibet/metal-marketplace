#!/usr/bin/env bash
# Runs the marketplace on one Ubuntu or Debian server. See docs/launch.md.
set -euo pipefail
cd "$(dirname "$0")/.."
ENV=deploy/.env
BACKUP_ENV=deploy/backup.env
BACKUPS=${BACKUP_DIR:-/var/backups/metal-marketplace}
MEDUSA=/app/packages/api/node_modules/.bin/medusa

usage() {
  cat <<'TXT'
bash deploy/server.sh COMMAND

  prepare                    Install Docker, the firewall, swap and the nightly backup (once, as root)
  configure SHOP API         Write deploy/.env with fresh secrets, for example: configure shop.co.ke api.shop.co.ke
  release                    Back up, build and start this version, then check it
  first-setup EMAIL          After the first release: add areas and categories, link the shop, make a staff login
  check                      Check that the shop, the API and both panels answer
  rollback                   Go back to the version before the last release (the database is not changed back)
  backup                     Save the database and files, and copy them off the server if that is set up
  test-restore [FILE]        Open a database backup in a spare database, count its rows, and remove it
  logs [SERVICE]             Follow the logs
TXT
}
say() { printf '\n%s\n' "$*"; }
fail() { printf 'Stopped: %s\n' "$*" >&2; exit 1; }
dc() { docker compose --env-file "$ENV" -f docker-compose.yml -f deploy/server.yml --profile full "$@"; }
# Reads one value without running the file as shell code.
setting() { sed -n "s/^$1=//p" "$ENV" | tail -1; }
backup_setting() { [ ! -f "$BACKUP_ENV" ] || sed -n "s/^$1=//p" "$BACKUP_ENV" | tail -1; }
set_value() {
  local tmp; tmp=$(mktemp "$ENV.XXXXXX")
  KEY=$1 VALUE=$2 awk 'index($0, ENVIRON["KEY"] "=") == 1 { print ENVIRON["KEY"] "=" ENVIRON["VALUE"]; next } { print }' "$ENV" > "$tmp"
  mv "$tmp" "$ENV"
}
need_env() { [ -f "$ENV" ] || fail "deploy/.env is missing. Run configure first."; }

prepare() {
  [ "$(id -u)" = 0 ] || fail "run prepare as root (sudo)"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get install -yq ca-certificates curl git ufw unattended-upgrades restic
  command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh
  # Building the panels needs more memory than running them.
  if ! swapon --show | grep -q .; then
    fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
  # Keep the port this SSH session came in on open, whatever it is.
  local ssh_port; ssh_port=$(sshd -T 2>/dev/null | awk '$1=="port"{print $2; exit}' || true)
  ufw allow "${ssh_port:-22}/tcp" && ufw allow 80/tcp && ufw allow 443 && ufw --force enable
  printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades
  # 02:15 in Kenya, whatever time zone the server uses.
  cat > /etc/systemd/system/metal-backup.service <<UNIT
[Unit]
Description=Back up the metalwork marketplace
[Service]
Type=oneshot
ExecStart=/usr/bin/env bash $PWD/deploy/server.sh backup
UNIT
  cat > /etc/systemd/system/metal-backup.timer <<'UNIT'
[Unit]
Description=Nightly marketplace backup
[Timer]
OnCalendar=*-*-* 02:15:00 Africa/Nairobi
Persistent=true
[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload && systemctl enable --now metal-backup.timer
  say "The server is ready. Next: configure"
}

configure() {
  local site=${1:-} api=${2:-} key
  [[ $site =~ ^[a-z0-9.-]+$ && $api =~ ^[a-z0-9.-]+$ && $site != "$api" ]] || fail "give two different addresses without https://, for example: configure shop.co.ke api.shop.co.ke"
  # Replacing DOCUMENTS_KEY would lock every identity document, so an existing file is never rewritten.
  [ ! -e "$ENV" ] || fail "deploy/.env already exists. Edit it by hand instead."
  (umask 077; sed -e "s#https://shop\.example\.com#https://$site#g" -e "s#https://api\.example\.com#https://$api#g" deploy/.env.template > "$ENV")
  key=$(openssl rand -hex 24)
  set_value POSTGRES_PASSWORD "$key"
  set_value DATABASE_URL "postgres://postgres:$key@postgres:5432/metal_marketplace?sslmode=disable"
  for name in JWT_SECRET COOKIE_SECRET DOCUMENTS_KEY STOREFRONT_SECRET; do set_value "$name" "$(openssl rand -hex 32)"; done
  [ -e "$BACKUP_ENV" ] || (umask 077; sed "s/^RESTIC_PASSWORD=.*/RESTIC_PASSWORD=$(openssl rand -hex 32)/" deploy/backup.env.template > "$BACKUP_ENV")
  say "Wrote deploy/.env and deploy/backup.env. Fill in the shop name, phone and SMS lines, then save a copy of both files in a password manager."
}

up() { dc up -d --no-build --wait --wait-timeout 300; }

# Another web server on ports 80 or 443 keeps the shop from starting, so a failed start names it.
port_users() {
  echo "Programs using ports 80 and 443:"
  $(command -v sudo || true) ss -Htanp '( sport = :80 or sport = :443 )' || true
}

release() {
  need_env
  if [ -n "$(dc ps -q --status running postgres)" ]; then backup; fi
  # Only a version that is running well becomes the one to go back to.
  local service container
  for service in api storefront; do
    container=$(dc ps -q "$service")
    if [ -n "$container" ] && [ "$(docker inspect -f '{{.State.Health.Status}}' "$container")" = healthy ]; then
      docker tag "$(docker inspect -f '{{.Image}}' "$container")" "metal-$service:previous"
    fi
  done
  # One at a time, to stay within a small server's memory.
  dc build api && dc build storefront
  up || { dc ps -a; dc logs --tail 40 migrate api storefront; port_users; fail "the new version did not start. Try: rollback"; }
  docker image prune -f >/dev/null
  docker builder prune -f --filter until=336h >/dev/null
  if [ -z "$(setting MEDUSA_PUBLISHABLE_KEY)" ]; then say "Started. Next: first-setup you@example.com"; else check; fi
}

first_setup() {
  need_env
  local email=${1:-} password key
  [[ $email == *@* ]] || fail "give the email for the first staff login"
  [ "$(setting SEED_DEMO)" != true ] || fail "SEED_DEMO is on. Take it out of deploy/.env first."
  dc exec -T api $MEDUSA exec ./src/scripts/seed.js
  key=$(dc exec -T postgres psql -U postgres -d metal_marketplace -Atc "select token from api_key where type='publishable' and title='Storefront' and deleted_at is null limit 1")
  [ -n "$key" ] || fail "the seed did not make a storefront key"
  set_value MEDUSA_PUBLISHABLE_KEY "$key"
  password=$(openssl rand -base64 18)
  dc exec -T api $MEDUSA user -e "$email" -p "$password"
  up
  check
  say "Staff panel: $(setting API_URL)/dashboard"
  echo "Email: $email   Password: $password"
  echo "Save the password now. It is not shown again."
}

check() {
  need_env
  local site api bad=0; site=$(setting SITE_URL) api=$(setting API_URL)
  for url in "$site/" "$site/items" "$site/workshops" "$api/health" "$api/dashboard/login" "$api/seller/login"; do
    # Caddy may need a moment to fetch the first certificate.
    if curl -fsSL -o /dev/null --retry 8 --retry-delay 5 --retry-all-errors --max-time 20 ${CHECK_CURL_OPTS:-} "$url" 2>/dev/null; then echo "ok    $url"; else echo "FAIL  $url"; bad=1; fi
  done
  [ -n "$(setting AT_API_KEY)" ] || echo "note  SMS is not set up (AT_API_KEY), so buyers can't sign in yet"
  [ -n "$(backup_setting RESTIC_REPOSITORY)" ] || echo "note  backups stay on this server only (RESTIC_REPOSITORY)"
  [ $bad = 0 ] || fail "something is not answering. See: logs"
}

rollback() {
  need_env
  for image in metal-api metal-storefront; do
    docker image inspect "$image:previous" >/dev/null 2>&1 || fail "there is no earlier version on this server"
  done
  for image in metal-api metal-storefront; do docker tag "$image:previous" "$image"; done
  up
  check
}

backup() {
  need_env
  local stamp; stamp=$(date +%F-%H%M%S)
  mkdir -p "$BACKUPS" && chmod 700 "$BACKUPS"
  (
    umask 077
    dc exec -T postgres pg_dump -U postgres -Fc metal_marketplace > "$BACKUPS/db-$stamp.dump.part"
    # In its own container, so it works while the app is stopped.
    dc run --rm --no-deps -T --entrypoint tar api -C /app/packages/api/.medusa/server -czf - static private/uploads > "$BACKUPS/files-$stamp.tar.gz.part"
  )
  mv "$BACKUPS/db-$stamp.dump.part" "$BACKUPS/db-$stamp.dump"
  mv "$BACKUPS/files-$stamp.tar.gz.part" "$BACKUPS/files-$stamp.tar.gz"
  rm -f "$BACKUPS"/*.part
  find "$BACKUPS" -maxdepth 1 -type f \( -name 'db-*' -o -name 'files-*' \) -mtime +7 -delete
  echo "Saved $BACKUPS/db-$stamp.dump and files-$stamp.tar.gz"
  local repo; repo=$(backup_setting RESTIC_REPOSITORY)
  if [ -n "$repo" ]; then
    export RESTIC_REPOSITORY=$repo
    RESTIC_PASSWORD=$(backup_setting RESTIC_PASSWORD) AWS_ACCESS_KEY_ID=$(backup_setting BACKUP_ACCESS_KEY_ID) AWS_SECRET_ACCESS_KEY=$(backup_setting BACKUP_SECRET_ACCESS_KEY)
    export RESTIC_PASSWORD AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
    restic cat config >/dev/null 2>&1 || restic init
    restic backup --host metal-marketplace --tag nightly "$BACKUPS/db-$stamp.dump" "$BACKUPS/files-$stamp.tar.gz"
    restic forget --host metal-marketplace --group-by host --keep-daily 14 --keep-weekly 8 --keep-monthly 6 --prune
  fi
}

test_restore() {
  need_env
  local file=${1:-}
  [ -n "$file" ] || file=$(find "$BACKUPS" -maxdepth 1 -name 'db-*.dump' | sort | tail -1)
  [ -f "$file" ] || fail "no backup found in $BACKUPS"
  dc exec -T postgres dropdb -U postgres --if-exists restore_test
  dc exec -T postgres createdb -U postgres restore_test
  dc exec -T postgres pg_restore -U postgres --no-owner --exit-on-error -d restore_test < "$file"
  say "Restored $file. Rows in it:"
  for table in product_category seller product customer desk_order; do
    echo "$table: $(dc exec -T postgres psql -U postgres -d restore_test -Atc "select count(*) from \"$table\"")"
  done
  dc exec -T postgres dropdb -U postgres restore_test
}

command=${1:-}; shift || true
case $command in
  prepare) prepare ;;
  configure) configure "$@" ;;
  release) release ;;
  first-setup) first_setup "$@" ;;
  check) check ;;
  rollback) rollback ;;
  backup) backup ;;
  test-restore) test_restore "$@" ;;
  logs) need_env; dc logs -f --tail 100 "$@" ;;
  *) usage; [ -z "$command" ] || exit 1 ;;
esac
