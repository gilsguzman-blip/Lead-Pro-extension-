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
- `GET /inventory?dealer=deallog`: store deal logs (the Lafayette live sheet, via the Gmail feed).
  On it = **sold**, unless Backed Out (B.O). Only stock #, unit, new/used, date and status.
- A sale after the sold log's last entry cannot be known; the header shows "sold log through …"
  and "deal log through …".
- Sign-in: a Lead Pro license key (`POST /validate-license`).

## One file
`carcheck/index.html` is **built**: the app's code (src/lot-core.js, src/lot-data.js) and the
logo are inside it, so a deploy has nothing else the app needs. On 11/30 the first deploy loaded
the page but not its separate files, and Cloudflare answers a missing file with the page itself,
so the store list stayed empty. Edit `carcheck/src/`, then run:

```sh
node tools/build-carcheck.js
```

A test fails if `index.html` is out of date with `src/`.

## Hosting
Cloudflare dashboard → **Workers & Pages → Create → Continue to Pages → Upload assets** →
project name **carcheck** → drag in the zip (index.html, sw.js, manifest, icons; not `src/`) → **Deploy**. The link is
`https://carcheck.pages.dev` (or the name Cloudflare gives if that one is taken).

## Files
- `index.html`: the whole app, built (deploy this)
- `src/index.html`, `src/lot-core.js`, `src/lot-data.js`: what it is built from (do not deploy)
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: install and offline (the logo on the page is built into index.html)
