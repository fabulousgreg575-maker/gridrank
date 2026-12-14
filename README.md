# GridRank — public site

Google Maps geo-grid rank tracker. Flat price, no credits, nothing expires,
white-label reports on every plan. This repo is the public marketing site
plus the free-scan and waitlist endpoints. Plain static HTML/CSS/JS, no
build step, so Cloudflare Pages serves it as-is and it loads fine on a
Chromebook.

## Pages

- `index.html` — landing, free-scan form, comparison, pricing, FAQ, waitlist
- `local-falcon-alternative.html` — comparison + interactive credit-cost calculator
- `geo-grid-rank-tracker.html` — what a geo-grid is, tool comparison
- `rank-tracker-for-plumbers.html` — per-trade page
- `assets/style.css`, `assets/app.js` — shared styles and frontend logic

## Endpoints (Cloudflare Pages Functions)

- `functions/api/scan.js` — `POST {business, keyword, city}`.
  With the `SERPAPI_KEY` env var set, it locates the business and runs a
  real 5×5 grid (25 SerpApi google_maps searches, ~1.5 km spacing),
  returning ranks, average rank, top-3 coverage, and the #1 rival at weak
  points. Identical scans are cached 7 days via the Cache API.
  Without a key — or if the live scan fails — it returns sample data with
  `sample: true`, and the page labels it "Sample data". Fake results are
  never presented as real.
- `functions/api/waitlist.js` — `POST {email}`. Validates the email and
  forwards it to FormSubmit's ajax endpoint, which emails the signup to
  the site owner with subject "GridRank waitlist".

## Deploy on Cloudflare Pages

1. Cloudflare dashboard → Workers & Pages → Create → Pages →
   Connect to Git → pick this repo (`fabulousgreg575-maker/gridrank`).
2. Build settings: framework preset **None**, build command **empty**,
   build output directory **`/`** (repo root). Pages Functions in
   `functions/` are picked up automatically.
3. Deploy. You get a `*.pages.dev` link right away. Add a custom domain
   later under the project's Custom domains tab.

## Two setup steps only the owner can do

1. **Live scans:** in the Pages project → Settings → Environment variables,
   add `SERPAPI_KEY` with your own SerpApi key, then redeploy. Paste the
   key in Cloudflare only — never in chat, code, or this repo. Until then
   the free scan shows labeled sample data. Note the free SerpApi plan is
   250 searches/month, and one scan uses 26, so roughly 9 live scans a
   month before it falls back to sample. Paid data is a later decision.
2. **Waitlist email:** the first waitlist signup triggers a one-time
   activation email from FormSubmit to the owner inbox. Click the
   activation link in that email, or signups will not be delivered.

## Honesty rules baked in

- No fake testimonials, counts, logos, or results anywhere on the site.
- Sample maps are always labeled "Sample data".
- Competitor prices are dated (checked December 2026) with a note to
  check current pricing.
