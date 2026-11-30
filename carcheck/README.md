# Car Check (BDC web app)

For BDC agents: "is this car still available?" Type a stock #, the last 6+ of a VIN, or a model,
across the five Community stores, and get **Available / Deal pending / Sold / Spoken for / Not
found**, with the date, what to tell the customer, and similar available cars (oldest first).
Lead Pro colors.

A separate app from Lot Age: its own folder, its own Cloudflare Pages project, its own sign-in,
saved data and offline cache. The two share only the published data on the proxy.

Only the five Community stores (Toyota, Kia, Honda Baytown; Honda, Audi Lafayette). Holmes Honda
and Holmes Honda of Bossier City are never included: the Data Tool and the Gmail feed drop every
dealer not on that list, and tests check it.

## Where the data comes from
- `GET /inventory?dealer=<store>`: vAuto inventory, published by the Data Tool or the Gmail feed.
- `GET /inventory?dealer=soldlog`: the VinSolutions sold log, published the same way. Only the car
  is kept (VIN, stock, year/make/model, new/used, status, date); never the customer, salesperson
  or deal.
- A sale after the sold log's last entry cannot be known; the header shows "sold log through …".
- Sign-in: a Lead Pro license key (`POST /validate-license`).

## Hosting
Cloudflare dashboard → **Workers & Pages → Create → Continue to Pages → Upload assets** →
project name **carcheck** → drag in this folder (or its zip) → **Deploy**. The link is
`https://carcheck.pages.dev` (or the name Cloudflare gives if that one is taken).

## Files
- `index.html`: the app (Lead Pro colors inline)
- `lot-core.js`: matching, sorting and model grouping (tests/lotage-core.test.js runs against it)
- `lot-data.js`: loading and the saved copy
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: install and offline (the logo on the page is built into index.html)
