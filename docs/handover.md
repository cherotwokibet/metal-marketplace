# Launch and handover

## Before launch

Decisions for the client. The system runs on placeholders until these are set:
- [ ] Shop name, phone number and WhatsApp number
- [ ] Delivery areas and fees. The current ones are made up.
- [ ] Commission rates, now 10% and 7%. Installation, repairs and other paid work use the 7% rate.
- [ ] What each workshop does at the buyer's place, and its prices. The current ones are made up.
- [ ] Orders to other towns. They are now paid in full before dispatch.
- [ ] Which workshops join, and their real products, prices and photos. The sample pictures must be replaced.
- [ ] Who works here and what each person may do. Set it under **Staff and roles**.

Accounts, all in the client's name:
- [ ] Domain and hosting. [launch.md](launch.md) has the steps.
- [ ] A private Cloudflare R2 bucket for encrypted backup copies. Photos and documents stay on the server for the pilot.
- [ ] Africa's Talking, with an approved sender name. **Buyers can't sign in on the live site until this works.**
- [ ] WhatsApp Cloud API, with the templates in `packages/api/src/lib/alerts.ts` approved by Meta. Until then alerts go by SMS.
- [ ] Uptime and error monitoring, such as Better Stack and Sentry

Checks:
- [ ] A lawyer has reviewed the privacy, terms and refund pages. Take off their "Draft" notes after that.
- [ ] The client is registered with the Data Protection Commissioner if the law requires it
- [ ] A fluent speaker has checked the Swahili staff guide, and the Swahili words the search knows (`MEANINGS` in `apps/storefront/lib/search.ts`)
- [ ] `SEED_DEMO` is not set on the live server
- [ ] `bash deploy/server.sh test-restore` has worked on the live server
- [ ] A real order has gone from start to finish on a cheap Android phone on mobile data

## Known limits
- Stock isn't counted or held. Everything is treated as made to order.
- Mercur's own order pages are hidden, because they would show every order as unpaid.
- SMS and WhatsApp alerts are in English only, and so is the storefront.
- Search understands English and common Swahili words for the items, but not whole sentences or pictures. Nothing records what people searched for.
- The app shows an "offline" page without internet. It can't take orders offline.
- A buyer keeps the same account only while they keep the same phone number.
- A release is one command on the server, and the shop is away for up to a minute while it restarts. CI tests the same steps but doesn't deploy.
- Videos are stored as they were sent, up to 40 MB each and 20 a day for each person. They aren't made smaller, so watch the disk space. A phone may write the place into a video, and it stays there.
- Some iPhone videos (HEVC) don't play in every browser. Ask the buyer to send it again in the phone's "Most compatible" camera format.
- Pictures and videos chosen before sign-in stay in the buyer's own browser until they sign in to order. They are lost if the buyer clears it or changes phone.
- Messages on an order refresh every 30 seconds, not at once.
- Map pictures come from OpenStreetMap's free servers. They promise no uptime and may refuse a busy shop. Then move to a paid map host by changing `TILES` in `packages/map-pin/src/index.tsx`.
- The map can't be searched by place name. People use their location, move the map, or paste a Google Maps link.
- Installation and repairs are booked for a day, not an hour, and nothing stops a workshop from booking two jobs on one day.
- A wrong payment on installation or repair work can't be removed in the panel yet.
- Everything is on one server. If it fails, the marketplace is offline until a new server is set up from the backup.
- SMS, WhatsApp and R2 have been written to their documentation but not tried with real accounts.

## Phase 2
M-Pesa STK push and cards, payouts to workshops, stock, workshops signing up by themselves, Swahili screens, an Android app, then accounts for contractors.
