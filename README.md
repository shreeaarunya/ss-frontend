# Sutar Solutions web app (frontend preview)

The public website, the instant quotation estimator, each customer's private page and the
admin panel. It runs entirely in the browser on sample data, so the whole business flow can
be shown before the backend exists.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

- Admin panel: `/admin`. In the preview, "Continue with Google" signs straight in.
- `npm run build` type-checks and builds to `dist/`. `npm run preview` serves that build.
- `npm test` runs the pricing and money tests. `npm run typecheck` checks types only.
- Deploy `dist/` to any static host. `vercel.json` already has the single-page rewrite.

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
| Rates for equipment, cable, fittings and labour | Setup → Price list |
| Cable lengths, travel zones, option names | Setup → Estimator |

The estimator prices cable, casing, connectors, power points, sundries and every labour step
(fixing, cable laying, high mounting, setup, testing and handover), and shows them to the
customer as Equipment, Wiring and fittings, Labour and installation, and Travel. Quotation and
estimate PDFs use the same grouping.

## Design and photos

- Palette from the logo: deep teal (`ink`), warm cream surfaces (`mist`) and the logo's amber as a
  small accent (`flame`, switchable in admin). Headlines are Inter with one italic phrase in
  Instrument Serif (`<em className="accent">`).
- Default photos are free Pexels images in `src/assets/photos` (credits in `CREDITS.md`), listed in
  `src/data/photos.ts`. They fill the home page, service pages, sample jobs and sample promotions,
  and each one can be replaced from the admin panel. Sample jobs keep their "Sample" label until
  real ones are added.

## How the preview data works

- All records live in `src/store/db.ts` (Zustand, saved to `localStorage` under
  `sutar-solutions-demo`). Each action there maps one-to-one onto a future API endpoint.
- Photos are resized in the browser and kept in IndexedDB (`sutar-solutions-media`, see
  `src/lib/media.ts`); records only hold references such as `idb:img_ab12`.
- WhatsApp and email alerts are not sent. Each one is recorded and shown in Admin → Alerts,
  exactly as it would be sent.
- Prices, projects, reviews and promotions are samples. Admin → Settings → Reset sample data
  restores them (uploaded photos are kept).

## Where the backend plugs in

1. `src/types.ts` is the API contract.
2. Replace the bodies of the actions in `src/store/db.ts` with API calls.
3. `importPhotos` in `src/lib/media.ts` uploads to object storage instead of IndexedDB; stored
   references become ordinary URLs and the `<Media>` component keeps working.
4. Send the notices that `db.ts` creates through the WhatsApp Cloud API and an email service.
5. Set `VITE_API_URL` (see `.env.example`). That also switches off the preview hints
   (`src/lib/config.ts`).
6. Run the pricing engine (`src/lib/pricing/engine.ts`) on the server too, so the online price
   and the final quotation always agree.

## Layout

```
src/
  pages/        public website and the customer's private page (/q/:token)
  admin/        admin panel (pages/, shared ui, charts, photo picker)
  components/   layout, site sections, promotions, brand artwork, UI kit
  lib/          pricing engine, totals, PDFs, photos, messages, insights
  store/        data layer (db.ts) and UI state
  data/         sample price list, content, promotions and demo records
```
# ss-frontend
# ss-frontend
# ss-frontend
# ss-frontend
