# Mercur Marketplace Project

**This is a Mercur marketplace project — an open-source AI-native multi-vendor marketplace built on MedusaJS v2.**

## This project

A metalwork marketplace for an Eldoret pilot. Read `README.md` first, then `docs/handover.md` for known limits.

- Never edit Mercur or Medusa packages. Add modules, workflows, routes and pages instead.
- Our own routes are `/store/metal/*`, `/vendor/metal/*` and `/admin/metal/*`. Orders go through our workflow in `packages/api/src/workflows`, not Mercur's cart.
- `DeskOrder` (module `order-desk`) holds the real status of an order. Every status change goes through `move-order.ts`, and the rules are in `lib/order-status.ts`.
- An order with a design, and every custom job, needs a job sheet that the buyer agreed to before it can become `preparing`. The rules are in `lib/agreement.ts`. Only `workflows/job-sheets.ts` changes the agreed price.
- Buyer, workshop and staff share one conversation per order (`OrderMessage`). Uploaded videos go through `storeVideo` in `lib/files.ts`, never through the JSON upload.
- Installation, repairs and other work at the buyer's place are `SiteJob`s (module `site-work`), priced and paid apart from the order total. Changes go through `workflows/site-jobs.ts`, and the rules are in `lib/site-work.ts`. A price the buyer hasn't agreed to always needs their yes.
- Every form that takes an address also takes a map pin: `AddressField` in the storefront, `PlacePin` in the panels, both from `packages/map-pin`. The pin is optional, and `lat` and `lng` are saved together or not at all.
- Money is whole Kenya shillings, as integers. Prices are always worked out on the server.
- Commission comes from our own `commission_entry` table. Mercur's commission is set to zero.
- Who may do what is in `lib/access.ts`. A new `/admin/metal` or `/vendor/metal` route needs a rule there, because a route without one is refused. Hide the matching buttons in the panels with `may(...)`.
- Sample pictures are made for this project (with AI, from our own descriptions) and labelled as samples. Never copy photos from other fabricators' sites.
- Workshops must never see: orders still at `placed`, the handover code, or a buyer's phone number or map pin before a quote is accepted.
- Mercur's own order and payment routes are closed to workshops and read-only for staff (`lib/access.ts`), because they skip these rules.
- The shop search is `apps/storefront/lib/search.ts`: plain code with no outside service. When a buyer's word finds nothing, add it to `MEANINGS` with a case in `lib/search.test.ts`.
- The home page is for finding an item. Sizes, prices and ordering belong on the item's own page.
- Put module models in `models/schema.ts`. Medusa skips files named `index.ts` there.
- Every new rule needs a unit test, and every new route needs a case in `integration-tests/http/pilot.spec.ts`.
- Words that people read are in plain, short English. Don't commit `.env`.

## Look things up in the docs

For any Mercur-related work, look things up in the Mercur documentation instead of relying on training data:

1. Index: https://docs.mercurjs.com/llms.txt
2. Any page as Markdown: append `.md` to its URL

The docs cover the domain model (sellers, products, offers, attributes, commissions, payouts, order groups), the CLI, the typed API client, the dashboard SDK, and module references. Don't guess at an API or data model the docs already describe.

### Project Structure

```
├── packages/api/         # Backend API — modules, workflows, links, subscribers
├── apps/admin/           # Admin dashboard — operator panel
├── apps/vendor/          # Vendor portal — seller dashboard
├── apps/storefront/      # Next.js storefront for buyers
├── packages/panel-kit/   # Shared pieces of the two panels
├── packages/map-pin/     # The map pin, used by the storefront and both panels
└── blocks.json           # Block configuration and registry aliases
```

## Documentation

- **Online docs**: https://docs.mercurjs.com
- **llms.txt**: https://docs.mercurjs.com/llms.txt

## Configuration Files

- `blocks.json` — block configuration and registry path aliases
- `packages/api/medusa-config.ts` — MedusaJS configuration
- `apps/admin/vite.config.ts` — admin dashboard build config
- `apps/vendor/vite.config.ts` — vendor portal build config

## Getting Started

```bash
bun run dev
```

This starts:

- Backend API at `http://localhost:9000`
- Admin Panel at `http://localhost:7000`
- Vendor Panel at `http://localhost:7001`
- Storefront at `http://localhost:8000`

A built project serves the panels from the backend instead: admin at `http://localhost:9000/dashboard`, vendor at `http://localhost:9000/seller`.
