# Lot Age (phone web app)

Every in-stock unit of a model, **oldest first**, so the salesperson shows the aged unit first.
Cars the sold log says are sold or on order are hidden; pending deals are marked.

Lot Age is its own app. Car Check (for BDC) is a separate app in `carcheck/`, with its own link;
the two share only the published data (`GET /inventory`), never code, sign-in or storage.

Lead Pro colors and logo. Works on iPhone and Android with no app store: open the link, then use "Add to Home Screen."

## Where the data comes from
- `GET /inventory?dealer=<id>` on the Lead Pro proxy. This is the same per-store blob the extension
  reads, published from the vAuto Merchandising export with the Data Tool.
- Age = vAuto's **Age** column as of the export date + the days since that export. Units with no
  Age show "?" and sort last. The header shows the export date and warns once it's 2+ days old.
- **No license key** (v1.5, 11/30). First open asks for the store once; the header changes it.
  `GET /inventory` never required a key, so anyone with the link can see the inventory the app
  shows (stock #, price, days on lot); sold cars stay hidden.
- The VinSolutions sold log is published beside the stores as `GET /inventory?dealer=soldlog`
  (Data Tool or the Gmail feed). Only the car is kept: VIN, stock, year/make/model, new/used,
  status, date. No customer, salesperson or deal data. The extension only reads its own store id,
  so it never sees this entry.
- A sale after the sold log's last entry cannot be known; the header shows "sold log through …".

## Hosting (it needs an HTTPS address)
Upload the files in this folder as-is to any static host. The easiest option, since Lead Pro already
uses Cloudflare: **Cloudflare dashboard → Workers & Pages → Create → Pages → Upload assets** →
drag in this `lotage` folder → deploy. You get a link like `https://lotage.pages.dev`.

To update, upload the folder again. Phones pick up the new version the next time the app is opened.

## Files
- `index.html`: Lot Age
- `app.css`, `lot-data.js`: shared styles and data loading
- `lot-core.js`: sorting, age and model grouping (tested by `tests/lotage-core.test.js`)
- `sw.js`, `manifest.webmanifest`, `icon*`: lets the app install and open with no signal
