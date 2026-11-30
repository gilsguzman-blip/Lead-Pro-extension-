#!/usr/bin/env node
'use strict';
/**
 * Builds carcheck/index.html: ONE file with the app's code inside it.
 *
 * Why (11/30): Gil's first Car Check deploy loaded the page, but its separate files (the logo,
 * then lot-core.js) did not reach the browser; Cloudflare Pages answers a missing file with the
 * page itself, so the store list stayed empty and loading never finished. With everything inside
 * index.html there is nothing else to go missing. The icons and manifest stay as files (only the
 * home-screen install uses them; the app works without them).
 *
 * Sources: carcheck/src/index.html, carcheck/src/lot-core.js, carcheck/src/lot-data.js.
 * Usage:   node tools/build-carcheck.js           (writes carcheck/index.html)
 *          node tools/build-carcheck.js --check   (exit 1 if carcheck/index.html is out of date)
 */
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'carcheck');

function build() {
  let html = fs.readFileSync(path.join(DIR, 'src', 'index.html'), 'utf8');
  for (const f of ['lot-core.js', 'lot-data.js']) {
    const tag = '<script src="' + f + '"></script>';
    if (html.split(tag).length !== 2) throw new Error('src/index.html must load ' + f + ' exactly once');
    const js = fs.readFileSync(path.join(DIR, 'src', f), 'utf8');
    if (/<\/script/i.test(js)) throw new Error(f + ' contains "</script"');
    html = html.replace(tag, () => '<script>/* ---- ' + f + ' (inlined by tools/build-carcheck.js) ---- */\n' + js + '</script>');
  }
  return html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- BUILT FILE: edit carcheck/src/ and run node tools/build-carcheck.js -->\n');
}

if (require.main === module) {
  const out = build(), target = path.join(DIR, 'index.html');
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (cur !== out) { console.error('carcheck/index.html is out of date: run node tools/build-carcheck.js'); process.exit(1); }
    console.log('carcheck/index.html is up to date');
  } else { fs.writeFileSync(target, out); console.log('wrote carcheck/index.html (' + out.length + ' bytes)'); }
}
module.exports = { build };
