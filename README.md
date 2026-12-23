# Metalwork marketplace

Buyers in Eldoret order construction metalwork by size, or ask workshops for quotes on custom jobs. They pay on delivery, at the workshop, or by a deposit for custom work. There is no online payment in the pilot.

| Part | Folder | Local address |
| --- | --- | --- |
| Storefront for buyers (Next.js) | `apps/storefront` | http://localhost:8000 |
| Staff panel | `apps/admin` | http://localhost:7000 |
| Workshop panel | `apps/vendor` | http://localhost:7001 |
| Backend and API (Medusa 2 and Mercur 2.5) | `packages/api` | http://localhost:9000 |
| Shared pieces of both panels | `packages/panel-kit` | |

Guides: [staff, English and Swahili](docs/staff-guide.md), [managers](docs/admin-manual.md), [launch and handover](docs/handover.md).

## Run it on your computer

You need Node 22, [Bun](https://bun.sh) and Docker.

```bash
docker compose up -d                                    # Postgres and Redis
bun install
cp packages/api/.env.template packages/api/.env
cp apps/storefront/.env.template apps/storefront/.env
cd packages/api
bunx medusa db:migrate
bun run seed                                            # sample workshops and products; prints a key
bunx medusa user -e you@example.com -p choose-a-password
cd ../..
```

Put the key the seed prints into `MEDUSA_PUBLISHABLE_KEY` in `apps/storefront/.env`, then run `bun run dev`.

Without an SMS account, sign-in codes show on the sign-in page and in the server log. Sample workshops sign in as `anchor@demo.invalid`, `gates@demo.invalid` or `windows@demo.invalid` with the password `supersecret`.

## Check it

```bash
cd packages/api
bunx tsc --noEmit
bun run test:unit                                       # prices, statuses, commission, codes
DB_HOST=localhost DB_USERNAME=postgres DB_PASSWORD=postgres bun run test:integration:http
```

GitHub runs these on every pull request, and also builds both Docker images.

## Put it on a server

This runs everything on one server with Docker. For managed hosting, use the same two Dockerfiles in `deploy/`, or connect `apps/storefront` to Vercel.

1. Copy `deploy/.env.template` to `deploy/.env` and fill it in. Leave `MEDUSA_PUBLISHABLE_KEY` empty for now.
2. Start it: `docker compose --env-file deploy/.env --profile full up -d --build`
3. Add the areas and categories: `docker compose exec api /app/packages/api/node_modules/.bin/medusa exec ./src/scripts/seed.js`
4. Put the printed key into `deploy/.env` and run step 2 again.
5. Create a staff account: `docker compose exec api /app/packages/api/node_modules/.bin/medusa user -e EMAIL -p PASSWORD`
6. Put a proxy such as Caddy or Cloudflare Tunnel in front, for HTTPS. It must send the visitor's address as `X-Real-IP`, because the limit on SMS codes uses it.

The panels are built for one address (`API_URL`), so staging and production each need their own image. Migrations run each time the stack starts. Take a backup before each release.

Keep `DOCUMENTS_KEY` in the password manager. Without it, workshop identity documents can't be opened again.

## Back up and restore

```bash
# Every day, copied off the server
docker compose exec -T postgres pg_dump -U postgres -Fc metal_marketplace > backup-$(date +%F).dump

# Restore into a new database first, and look at it before switching over
docker compose exec -T postgres createdb -U postgres restored
docker compose exec -T postgres pg_restore -U postgres --no-owner -d restored < backup-2027-01-31.dump
```

To switch over, change the database name in `DATABASE_URL` to `restored` and start the stack again. Photos and documents are in R2, or in the `photos` and `documents` volumes if you don't use R2. Back those up too.
