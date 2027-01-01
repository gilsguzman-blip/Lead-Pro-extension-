#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('app-separation.test.js');

/**
 * app-separation.test.js — Gil, 11/30: "Never include Holmes Honda stores. I want each app to be
 * completely separate." and "I also want the BDC app to have an LP color scheme."
 *
 *   - Lot Age (lotage/) and Car Check (carcheck/) are separate apps: separate folders deployed
 *     as separate sites, no links or files between them, their own saved-data names and offline
 *     caches. What they share is the data the proxy publishes, nothing else.
 *   - Holmes Honda / Holmes Honda of Bossier City appear in the vAuto group report and are never
 *     published: every store list is the five Community stores, and a Holmes row is dropped.
 *   - Car Check uses the extension's palette.
 */
const fs = require('fs');
const path = require('path');
const R = p => path.join(__dirname, '..', p);
const read = p => fs.readFileSync(R(p), 'utf8');

let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}

// ---- separate apps ----
const lot = fs.readdirSync(R('lotage')), cc = fs.readdirSync(R('carcheck'));
check('Car Check is not inside Lot Age', lot.some(f => /check/i.test(f)), false);
const lotText = lot.filter(f => /\.(html|js|css|webmanifest)$/.test(f)).map(f => read('lotage/' + f)).join('\n');
const ccSrc = fs.readdirSync(R('carcheck/src')).map(f => 'src/' + f);
const ccText = cc.filter(f => /\.(html|js|css|webmanifest)$/.test(f)).concat(ccSrc).map(f => read('carcheck/' + f)).join('\n');
check('Lot Age never links to or loads Car Check', /carcheck|check\.html|Car Check/i.test(lotText), false);
check('Car Check never links to or loads Lot Age', /lotage\/|\.\.\/|href="\.\/"[^>]*>Lot Age|app\.css|lotage\.pages/i.test(ccText), false);
check('Car Check has every file it loads in its own folder',
  [...read('carcheck/index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]).filter(f => f !== './' && !/^\$\{/.test(f)).every(f => cc.includes(f)), true);   // (v2.11) a built link (the store website) is not a file
check('Car Check offline cache lists only its own files',
  JSON.parse(read('carcheck/sw.js').match(/const SHELL = (\[[^\]]*\])/)[1].replace(/'/g, '"')).filter(f => f !== './').every(f => cc.includes(f)), true);
const cacheName = f => (read(f).match(/const CACHE = '([^']+)'/) || [])[1];
check('separate offline caches', [cacheName('lotage/sw.js').startsWith('lotage-'), cacheName('carcheck/sw.js').startsWith('carcheck-')], [true, true]);
check('separate saved-data names', [/'lotage:' \+ k/.test(read('lotage/lot-data.js')), /'carcheck:' \+ k/.test(read('carcheck/src/lot-data.js')), /lotage:/.test(read('carcheck/src/lot-data.js') + read('carcheck/index.html'))], [true, true, false]);
check('separate install names', [JSON.parse(read('lotage/manifest.webmanifest')).short_name, JSON.parse(read('carcheck/manifest.webmanifest')).short_name], ['Lot Age', 'Car Check']);

// ---- Car Check ships as ONE file (11/30: the first deploy's separate files did not load) ----
const built = read('carcheck/index.html');
check('Car Check index.html is built from carcheck/src and up to date', built === require(R('tools/build-carcheck.js')).build(), true);
check('Car Check loads no script or style file', /<script[^>]+src=|<link[^>]+stylesheet/i.test(built), false);
check('Car Check has its code inside (store list, sold log matching, data loading)', ['window.LotCore', 'root.LotCore', 'soldMap', 'root.LotData'].every(t => built.includes(t) || built.includes(t.replace('window.', 'root.'))), true);
check('a mistyped stock # gets "Did you mean" (11/30: tb0164878a for TB016487A)', /function nearMisses\(/.test(built) && /Did you mean/.test(built), true);
check('no sold log (or one over 2 days old): never a plain "Available" (11/30: P4941 sold 11/28 read Available with no sold log loaded)',
  [/unverified: \{ word: 'In stock, not verified'/.test(built), /if \(u\._avail === 'available' && salesUnchecked\(\)\) return 'unverified'/.test(built), /return a === null \|\| a > 2/.test(built)], [true, true, true]);
check('alternatives follow the store-sharing rule (Altima at Honda Baytown offered an Audi Lafayette car, 11/30)', /L\.canOffer\(from, x\._storeId, kind\)/.test(built), true);
check('Car Check search narrows by engine, drive, trim, color and interior like Lot Age (11/30)', ["name: 'Year'", "name: 'Engine'", "name: 'Drivetrain'", "name: 'Trim'", "name: 'Color'", "name: 'Interior'", 'aria-label="${f.name}"', 'data-f="${f.k}"'].every(t => built.includes(t)), true);
// (v2.8, Gil 12/28) picking a trim updates Engine and Drive: each row counts what the other picks leave, and a row they narrow to one value lights it
// (v2.11, Gil 12/31) the store website's own search for the stock number, on every card still in inventory
check('Car Check cards link to the store website by stock number (Community sites /search/?q=, Audi /all-inventory/index.htm?search=)',
  [/6189: 'https:\/\/www\.communitytoyota\.com\/search\/\?q='/.test(built), /21135: 'https:\/\/www\.audilafayette\.com\/all-inventory\/index\.htm\?search='/.test(built), /const base = !u\._gone && u\.stock && WEBSITE\[u\._storeId\]/.test(built), /target="_blank" rel="noopener">Website ↗<\/a>/.test(built)], [true, true, true, true]);
check('Car Check rows work together: counts from the other picks, a single remaining value lit, a conflicting pick drops the older ones',
  [/const ctx = hits\.filter\(u => fits\(u, f\)\)/.test(built), /const implied = !state\[f\.k\] && anyPick && vals\.size === 1/.test(built), /state\[f\.k\] === o\.v \|\| implied === o\.v/.test(built), /f\.k !== state\.lastFacet/.test(built)], [true, true, true, true]);
check('button counts count AVAILABLE cars, matching the list ("EX-L · 11" over 10 available)', /const nAvail = \(arr, f\) => arr\.filter\(u => f\(u\) && isAvail\(u\)\)\.length;/.test(built), true);
// 11/30: rows of buttons ran off the screen with no way to reach them by mouse
for (const [name, html, css] of [['Car Check', built, built], ['Lot Age', read('lotage/index.html'), read('lotage/app.css')]]) {
  check(name + ': button rows get arrows, a visible scroll bar and wheel scrolling', [/function enhanceChips\(root\)/.test(html), /enhanceChips\(\$\('view'\)\)/.test(html), /\.chiparrow\.right\{/.test(css), /scrollbar-width:none/.test(css), /addEventListener\('wheel'/.test(html)], [true, true, true, false, true]);
}
check('deploy folder holds no source files', cc.filter(f => /\.js$/.test(f)), ['sw.js']);

// ---- Lot Age v1.5 (Gil 11/30): no license key, Lead Pro branding ----
const la = read('lotage/index.html'), laCss = read('lotage/app.css');
check('Lot Age asks for no license key and calls no license check', [/validate-license|licenseKey|id="lk"/.test(la + read('lotage/lot-data.js')), /id="storepick"/.test(la)], [false, true]);
check('Lot Age opens straight to a store saved before (v1.4 phones keep working)', /if \(state\.storeId && L\.STORES\.some\(s => s\.id === state\.storeId\)\) showMain\(\); else showWelcome\(\);/.test(la), true);
for (const [name, hex] of [['gold', '#f5c842'], ['teal', '#00d296'], ['navy', '#0d1625'], ['deepest navy', '#080e1a'], ['surface', '#131f33'], ['text', '#e8f0ff']]) {
  check('Lot Age uses the extension\'s ' + name + ' ' + hex, laCss.toLowerCase().includes(hex), true);
}
check('Lot Age logo is built into its stylesheet (no image file to go missing)', /\.lplogo\{[^}]*data:image\/png;base64,/.test(laCss), true);
const laBody = laCss.replace(/\/\*[\s\S]*?\*\//g, '');
check('Lot Age CSS: no stray comment markers', /\/\*|\*\//.test(laBody), false);
check('Lot Age home-screen icon is the LP shield (old car icon gone)', [lot.includes('icon.svg'), lot.includes('icon-192.png')], [false, true]);

// ---- Car Check v1.2 (Gil 11/30): no license key either ----
check('Car Check asks for no license key and calls no license check', /validate-license|licenseKey|id="lk"|id="signin"/.test(built + read('carcheck/src/lot-data.js')), false);
check('Car Check opens straight to the search (no hidden main)', [/<section id="main">/.test(built), /\nshowMain\(\);/.test(built)], [true, true]);
check('no app ships a license check', /validate-license/.test(read('lotage/lot-data.js') + read('carcheck/src/lot-data.js')), false);

// ---- never Holmes Honda ----
const FIVE = ['6189', '6190', '6191', '24399', '21135'];
for (const app of ['lotage', 'carcheck/src']) {
  const L = require(R(app + '/lot-core.js'));
  check(app + ': store list is the five Community stores', L.STORES.map(s => s.id), FIVE);
  check(app + ': no Holmes store', L.STORES.some(s => /holmes/i.test(s.label)), false);
}
const dt = read('datatool/index.html');
const dm = JSON.parse(dt.match(/const DEALER_MAP=(\{[^;]*\});/)[1]);
check('Data Tool publishes the five stores only', Object.values(dm).map(v => v[0]).sort(), FIVE.slice().sort());
check('Data Tool has no Holmes entry', Object.keys(dm).some(k => /holmes/i.test(k)), false);
const F = require(R('tools/vauto-gmail-feed/Code.gs'));
check('Gmail feed has no Holmes entry', Object.keys(F.DEALER_MAP).some(k => /holmes/i.test(k)), false);
const HEAD = ['Dealer Name', 'Stock #', 'VIN', 'Vehicle', 'Age', 'Odometer', 'Certified', 'New/Used'];
const res = F.normalizeRows(F.rowsFromValues([HEAD,
  ['Holmes Honda', 'H1', 'HVIN1', '2027 Honda CR-V EX', 3, 5, '', 'N'],
  ['Holmes Honda of Bossier City', 'H2', 'HVIN2', '2027 Honda Pilot EX-L', 4, 6, '', 'N'],
  ['Community Honda TX', 'C1', 'CVIN1', '2027 Honda CR-V EX', 5, 7, '', 'N'],
]), '2026-11-30');
check('Holmes rows are dropped, Community kept', [Object.keys(res.stores), res.stats.other, JSON.stringify(res).includes('HVIN')], [['6191'], 2, false]);

// ---- Lead Pro colors in Car Check ----
const ccHtml = read('carcheck/index.html');
const ext = read('builds/dev/popup.html');
for (const [name, hex] of [['gold', '#f5c842'], ['teal', '#00d296'], ['navy', '#0d1625'], ['deepest navy', '#080e1a'], ['surface', '#131f33'], ['text', '#e8f0ff']]) {
  check('Car Check uses the extension\'s ' + name + ' ' + hex, ext.toLowerCase().includes(hex) && ccHtml.toLowerCase().includes(hex), true);
}
check('Car Check icon is the LP shield (no Lot Age icon)', cc.includes('icon.svg'), false);
// 11/30: a comment reading "builds/*/popup.html" closed itself at "*/" and took :root with it, so
// the page rendered with no colors at all. The palette must parse.
const css = ccHtml.slice(ccHtml.indexOf('<style>') + 7, ccHtml.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
check('Car Check logo is built into the page (no image file to go missing)', [/\.lplogo\{[^}]*data:image\/png;base64,/.test(ccHtml), /<img[^>]+src="[^"]+\.png"/.test(ccHtml)], [true, false]);
check('Car Check CSS: no stray comment markers', /\/\*|\*\//.test(css), false);
check('Car Check CSS: :root palette parses as the first rule', /^\s*:root\{/.test(css), true);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
