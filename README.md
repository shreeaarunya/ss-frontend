# Sutar Solutions web app (frontend)

The public website, the quotation estimator, the CCTV package builder, the referral programme,
each customer's private page and the admin panel.

It runs in two ways:

- **Preview** (no `VITE_API_URL`): everything runs in the browser on sample data, so the whole
  business flow can be shown without a server.
- **Live** (`VITE_API_URL` set): the same app talks to the API in `../ss-backend`, which saves the
  data in Postgres and sends the WhatsApp and email messages. See "Connecting the backend" below.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

- Admin panel: `/admin`. One password signs the owner in (`ADMIN_PASSWORD` on the server). The preview
  opens without one.
- `npm run build` type-checks and builds to `dist/`. `npm run preview` serves that build.
- `npm test` runs the pricing, package, money and referral tests. `npm run typecheck` checks types only.
- It is live on Vercel, which builds and publishes `main`. `vercel.json` holds the addresses, the security
  headers and how long files are cached. See "Pages, search and speed" below.

## What the owner can change in admin

| Area | Where |
| --- | --- |
| Home page text, background photo, section order and visibility, key numbers | Website → Pages and content → Home page |
| His portrait, story, quotes, timeline, behind-the-scenes photos | Website → Pages and content → About and your photo |
| Service headlines, text and photos | Website → Pages and content → Services |
| Jobs with photo galleries ("Our work") | Website → Pages and content → Our work photos |
| Reviews, FAQs, accent colour, Google title and description, footer | Website → Pages and content |
| Sale banners: top strip, home page slides, popup, Offers page, with schedule, countdown and offer code | Website → Promotions |
| Every uploaded photo, where it is used | Website → Photo library |
| Rates for equipment, cable, fittings and labour, and which ones are still to confirm | Setup → Price list |
| Cable lengths, travel zones, option names, accessories per camera, whether rates include GST | Setup → Estimator |
| Referral programme: the friend's offer, the reward, when it is earned, milestone perks, rules; who referred whom and the credit each customer has | Sales → Referrals |

The estimator prices cable, casing, connectors, power points, sundries and every labour step
(fixing, cable laying, high mounting, setup, testing and handover), and shows them to the
customer as Equipment, Wiring and fittings, Labour and installation, and Travel. Quotation and
estimate PDFs use the same grouping.

## CCTV package builder

At `/cctv-builder` a customer builds a CCTV system part by part: analog or IP, 1 to 32 cameras,
resolution, bullet or dome, recorder, hard disk and cable distance. The page lists every item with
its price, keeps installation separate, and ends in a quotation request or a WhatsApp enquiry.

- The rules are in `src/lib/pricing/kit.ts` (tests beside it). `kitRows()` makes every line, and the
  page, the price calculator and the server all use it, so their totals always agree.
- The recorder, power supply or PoE switch and hard disk are recommended from the cameras. Junction
  boxes, connectors and spike guards follow the numbers in Setup → Estimator.
- Customers can change accessory quantities and extras. Cameras, recorder, cable and labour follow
  the choices only, and the server prices every package again itself.
- A link can start it off: `/cctv-builder?system=ip&cameras=8` (also `&coupon=CODE`).

## Rates and GST

- 35 rates come from the owner's own quotations. The other 162 are placeholders, marked "to confirm"
  in Setup → Price list until he corrects or confirms them. Visitors never see the marks.
- Travel charges and zones (Setup → Estimator) are samples too.
- Rates include GST, as in his quotations, and documents show the CGST and SGST inside the total.
  The setting is in Setup → Estimator, and can be changed for one quotation in its editor. Each
  document keeps its own setting (`gstIncluded`), so always total it with `totalsOf(doc)`.

## Design and photos

- Palette from the logo: deep teal (`ink`), warm cream surfaces (`mist`) and the logo's amber as a
  small accent (`flame`, switchable in admin). Headlines are Inter with one italic phrase in
  Instrument Serif (`<em className="accent">`).
- Photos of Sankesh at work are in `public/photos/team/` (its README lists where each one is used).
- The other default photos are free Pexels images in `public/photos` (credits in `CREDITS.md`), listed in
  `src/data/photos.ts`. They fill the home page, service pages, sample jobs and sample promotions,
  and each one can be replaced from the admin panel. Sample jobs keep their "Sample" label until
  real ones are added.

## Pages, search and speed

- `src/data/pages.ts` lists every public page with its title and description. On a build, `vite-pages.ts`
  writes an HTML file for each of them (with the preview card for WhatsApp and Google), `404.html`,
  `robots.txt` and `sitemap.xml`. A new page needs an entry there, a route in `src/App.tsx` and its address in
  `vercel.json`. The owner edits the home page's title in the admin panel.
- With an own domain: add it in Vercel, set `VITE_SITE_URL` there, and put it in `CORS_ORIGINS` and
  `SITE_URL` on the server.
- Every page loads its own code only; the rest is fetched when the browser is idle.
- The admin panel can be added to a phone's home screen (`public/admin.webmanifest`).
- Two builds of this folder cannot run at the same time.

## How the preview data works

- All records live in `src/store/db.ts` (Zustand, saved to `localStorage` under
  `sutar-solutions-demo`). Each action there maps one-to-one onto a future API endpoint.
- Photos are resized in the browser and kept in IndexedDB (`sutar-solutions-media`, see
  `src/lib/media.ts`); records only hold references such as `idb:img_ab12`.
- Messages are not sent. Each one is recorded and shown in Admin → Alerts, exactly as the live website
  sends it.
- After changing the sample content, raise `VERSION` in `src/store/db.ts`, or browsers keep the old copy.
- Projects, reviews and promotions are samples, and so are the rates marked "to confirm".
  Admin → Settings → Reset sample data restores them (uploaded photos are kept).

## Referral programme

- A customer shares their code (`/r/CODE` link or WhatsApp). The friend gets a welcome offer on
  their first estimate, and a pending referral is recorded.
- When the friend's job is completed (or accepted, if chosen in admin), the customer earns credit
  and gets a WhatsApp message. The credit comes off their next quotation automatically, and goes
  back to them if that quotation is declined or deleted.
- Self-referrals, existing customers and repeat friends are refused, with the reason logged on the
  enquiry. Milestone perks (for example a free maintenance visit after 3 friends) are shown on the
  customer's page.
- The rules live in `src/lib/referrals.ts`, shared with the backend.

## Connecting the backend

1. Run `../ss-backend` (see its README).
2. Create `.env.local` with `VITE_API_URL=http://localhost:4000` (or the API's online address).
3. `npm run dev`, open `/admin`, sign in and press **Set up the website**. A live website starts without
   sample jobs, reviews, offers or technicians.

What changes in live mode:

- The website loads its content from the server (and keeps a copy for the next visit).
  Estimates, enquiries, service requests, referral codes and everything on a customer's page go
  through the API (`src/lib/actions.ts`).
- The admin panel loads all records after sign-in, runs the same actions as the preview, and saves
  changes in batches (`src/store/sync.ts`). The header shows whether everything is saved.
- Photos go to Cloudinary instead of the browser (`src/lib/media.ts`).
- Nothing is kept in `localStorage` except the sign-in and a copy of the public website content.
- The server sends the messages. Admin → Settings → Email and WhatsApp shows what is connected and what is
  missing. While WhatsApp is not connected, email sends everything WhatsApp would have sent, and the
  buttons and forms say so (`src/store/features.ts`, rule in `src/lib/messages.ts`).

## Layout

```
src/
  pages/        public website and the customer's private page (/q/:token)
  admin/        admin panel (pages/, shared ui, charts, photo picker)
  components/   layout, site sections, promotions, brand artwork, UI kit
  lib/          pricing engine, package builder rules, totals, PDFs, photos, messages, insights
  store/        data layer (db.ts), sync with the backend (sync.ts) and UI state
  data/         sample price list, content, promotions and demo records
```
