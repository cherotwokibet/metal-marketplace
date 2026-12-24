# The free online demo

The demo shows the whole marketplace with made-up workshops, buyers and orders. It costs nothing to run. It is not for real customers: use [launch.md](launch.md) for the live shop.

| Part | Where it runs |
|---|---|
| Shop | Vercel project `metal-marketplace-shop`, built from `apps/storefront` |
| Backend, staff panel and workshop panel | Vercel project `metal-marketplace-engine`, built from `Dockerfile.vercel` |
| Database | Supabase project `metal-marketplace-demo` |

## Sign in

| Who | Where | Sign in with |
|---|---|---|
| Buyer | The shop | Phone 0700 000 101, 102 or 103. The code shows on the screen, because the demo sends no SMS |
| Staff | `/dashboard` on the backend address | `staff@demo.invalid` |
| Workshops | `/seller` on the backend address | `anchor@demo.invalid`, `gates@demo.invalid` or `windows@demo.invalid` |

Staff and workshops share one password. It is `SEED_DEMO_PASSWORD` in Vercel, under `metal-marketplace-engine`, Settings, Environment Variables.

## What to expect

- **A slow first page.** Vercel stops the backend after five quiet minutes. The next visitor waits while it starts.
- **New photos and documents disappear.** Files that people upload are lost when the backend stops. Never upload a real identity document.
- **Small videos only.** The free plan takes files up to 4 MB, so a video can be a few seconds long. On your own server the limit is 40 MB.
- **The database sleeps.** Supabase pauses a free project after about a week without use. Open the project in Supabase and choose Restore.
- **Few visitors at once.** The free database takes 15 connections. When many people come together, a new copy of the backend waits up to about 30 seconds for a free one.
- **No business use.** Vercel's free plan is for personal, non-commercial projects. Move to a paid plan or your own server before you sell anything.
- **No messages go out.** SMS and WhatsApp alerts show in the staff panel, under Messages sent.

Item pictures were made for this project with AI, and the shop labels them as samples. The photos on workshop pages come from Wikimedia Commons. The set-up uses a photo only if its licence is open, and shows the author and licence beside it.

## Change the demo

A push to `main` updates both projects. The first start after a change checks the database and adds only what is missing, so orders that people made stay. That start can take a few minutes, and visitors see "The demo is getting ready".

To start again with fresh data, stop visits for a few minutes, then run this in Supabase's SQL editor, for the demo project only. It deletes everything in the demo:

```sql
grant metal_demo to postgres;
drop owned by metal_demo cascade;
grant connect, create, temporary on database postgres to metal_demo;
grant usage, create on schema public to metal_demo;
```

Then redeploy `metal-marketplace-engine`.

## Settings

Set these in Vercel for the Production environment. Never put their values in the repository.

- **Backend:** `DATABASE_URL` (Supabase's session pooler), `DATABASE_POOL_MAX` (4), `SEED_DEMO_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`, `DOCUMENTS_KEY`, `STOREFRONT_SECRET`, `PORT` (9000), `API_URL`, `STOREFRONT_URL`
- **Shop:** `MEDUSA_URL` (the backend address), `MEDUSA_PUBLISHABLE_KEY` (the key in `packages/api/src/lib/demo.ts`), `STOREFRONT_SECRET` (the same as the backend), `NEXT_PUBLIC_DEMO` (`true`). `NEXT_PUBLIC_SHOP_WHATSAPP` is optional, and shows a WhatsApp button
