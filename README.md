# Metalwork marketplace

Buyers in Eldoret order construction metalwork by size, or ask workshops for quotes on custom jobs. They pay on delivery, at the workshop, or by a deposit for custom work. There is no online payment in the pilot.

| Part | Folder | Local address |
| --- | --- | --- |
| Storefront for buyers (Next.js) | `apps/storefront` | http://localhost:8000 |
| Staff panel | `apps/admin` | http://localhost:7000 |
| Workshop panel | `apps/vendor` | http://localhost:7001 |
| Backend and API (Medusa 2 and Mercur 2.5) | `packages/api` | http://localhost:9000 |
| Shared pieces of both panels | `packages/panel-kit` | |
| Map pin for addresses, used by all three | `packages/map-pin` | |

Guides: [staff, English and Swahili](docs/staff-guide.md), [managers](docs/admin-manual.md), [launch and handover](docs/handover.md), [the free online demo](docs/demo.md).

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

## Pictures

The pictures in `apps/storefront/public/samples` were made for this project with AI, from our own descriptions. The shop labels them as sample pictures. Replace them with photos of the workshops' own work before launch.

## Check it

```bash
cd packages/api
bunx tsc --noEmit
bun run test:unit                                       # prices, statuses, commission, codes
DB_HOST=localhost DB_USERNAME=postgres DB_PASSWORD=postgres bun run test:integration:http
```

```bash
cd apps/storefront
bun run check-types
bun run test                                            # what the shop search finds
```

GitHub runs these on every pull request, and also builds both Docker images.

## Put it on a server

[docs/launch.md](docs/launch.md) goes through it step by step. Everything runs on one server with Docker, and `deploy/server.sh` does the work: setup, releases, checks, rollback and backups.

The panels are built for one address (`API_URL`), so staging and production each need their own server or their own build. Migrations run each time the stack starts.

Keep `deploy/.env` and `deploy/backup.env` in the password manager. Without `DOCUMENTS_KEY`, workshop identity documents can't be opened again. Without `RESTIC_PASSWORD`, neither can the backup copies.
