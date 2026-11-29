#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('vauto-gmail-feed.test.js');

/**
 * vauto-gmail-feed.test.js — tools/vauto-gmail-feed/Code.gs v1.0, the Apps Script that turns
 * vAuto's emailed report into POST /inventory. Its pure functions run here in node; the Gmail,
 * Drive and fetch calls are Google's and are not exercised.
 *
 * What must hold, because a wrong feed is worse than a stale one:
 *   - same store map and same unit fields as the Data Tool (both feed the same /inventory);
 *   - a used-only report never removes the new cars (and the reverse);
 *   - ages from an older report are carried to the newest report's date;
 *   - a store that halves is held back; an unknown sender is never read.
 */
const fs = require('fs');
const path = require('path');
const F = require(path.join(__dirname, '..', 'tools', 'vauto-gmail-feed', 'Code.gs'));

let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}

// ---- parity with the Data Tool ----
const dt = fs.readFileSync(path.join(__dirname, '..', 'datatool', 'index.html'), 'utf8');
const dm = dt.match(/const DEALER_MAP=(\{[^;]*\});/);
check('DEALER_MAP matches the Data Tool', dm ? F.DEALER_MAP : 'not found', dm ? JSON.parse(dm[1]) : 'x');
const safe = dt.match(/const INV_SAFE=(\[[^\]]*\]);/);
const gs = fs.readFileSync(path.join(__dirname, '..', 'tools', 'vauto-gmail-feed', 'Code.gs'), 'utf8');
const gsSafe = gs.match(/var INV_SAFE = (\[[^\]]*\]);/);
check('INV_SAFE matches the Data Tool', gsSafe && JSON.parse(gsSafe[1]), safe && JSON.parse(safe[1]));

// ---- header row + rows ----
const HEAD = ['Dealer Name', 'Stock #', 'VIN', 'Vehicle', 'Certified', 'Class', 'Body', 'Color', 'Interior', 'Odometer', 'Age', 'Price', 'Deleted Date'];
const row = (o) => HEAD.map(h => (h in o ? o[h] : ''));
const newRows = [
  ['vAuto report: Merch w Gap'], [''],                // title rows above the header
  HEAD,
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'TE025193', VIN: '7FARS4H9XTE025193', Vehicle: '2026 Honda CR-V Hybrid Sport-L', Certified: 'No', Color: 'Platinum White Pearl', Odometer: 5, Age: 226, Price: 38742 }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'TB088544', VIN: '5FNYG1H8XTB088544', Vehicle: '2026 Honda Passport TrailSport Elite', Certified: 'No', Odometer: 9, Age: 105, Price: 50404 }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'SOLD1', VIN: 'SOLDVIN', Vehicle: '2026 Honda Civic Sport', Odometer: 3, Age: 40, 'Deleted Date': '11/27/2026' }),
  row({ 'Dealer Name': 'Some Other Rooftop', 'Stock #': 'X1', VIN: 'XVIN', Vehicle: '2026 Honda Pilot EX-L', Odometer: 4, Age: 1 }),
  row({ 'Dealer Name': 'Audi Lafayette', 'Stock #': 'A1', VIN: 'WAUVIN1', Vehicle: '2026 Audi Q5 2.0T Premium Plus quattro', Certified: 'No', Odometer: 12, Age: 30, Price: '' }),
];
const rows = F.rowsFromValues(newRows);
check('header found below title rows', rows.length, 5);
check('empty cells become null', rows[4].Price, null);
let threw = null; try { F.rowsFromValues([['a', 'b'], ['c', 'd']]); } catch (e) { threw = e.message; }
check('no VIN header is an error, not an empty publish', /No header row/.test(threw || ''), true);

const R = F.normalizeRows(rows, '2026-11-28');
check('new report detected as new', R.pool, 'new');
check('stats as the Data Tool counts them', R.stats, { rows: 5, kept: 3, other: 1, deleted: 1 });
check('stores', Object.keys(R.stores).sort(), ['21135', '6191']);
check('unit shape is the Data Tool shape', R.stores['6191'].units[0], {
  stock: 'TE025193', vin: '7FARS4H9XTE025193', vehicle: '2026 Honda CR-V Hybrid Sport-L', year: 2026, make: 'Honda', model: 'CR-V Hybrid Sport-L',
  condition: 'new', certified: false, class: null, body: null, color: 'Platinum White Pearl', interior: null, odometer: 5, daysOnLot: 226, price: 38742 });
let miss = null; try { F.normalizeRows([{ 'Dealer Name': 'x', VIN: 'y' }], '2026-11-28'); } catch (e) { miss = e.message; }
check('a changed layout is refused by name', miss, 'Missing column(s): Stock #, Vehicle, Age. The vAuto report layout changed.');

// ---- report names (Gil, 11/29) ----
check('NEW report', F.poolFromName('Merch w Gap PT AT CG CC NEW.xlsx'), 'new');
check('used report', F.poolFromName('Merch w Gap PT AT CG CC.xlsx'), 'used');
check('downloaded spelling with underscores', F.poolFromName('Merch_w_Gap_PT_AT_CG_CC_NEW.xls'), 'new');
check('a date after the name', F.poolFromName('Merch w Gap PT AT CG CC 11-29-2026.xlsx'), 'used');
check('a date after NEW', F.poolFromName('Merch w Gap PT AT CG CC NEW (1).xlsx'), 'new');
check('any other spreadsheet is ignored', F.poolFromName('Service Appointments.xlsx'), null);
let mis = null; try { F.normalizeRows(usedRowsRaw(), '2026-11-28', 'new'); } catch (e) { mis = e.message; }
check('a NEW-named file full of used cars is refused', /named as NEW but its cars look USED/.test(mis || ''), true);
check('named pool wins when it agrees', F.normalizeRows(rows, '2026-11-28', 'new').pool, 'new');

// ---- new vs used ----
function usedRowsRaw() { return F.rowsFromValues([HEAD,
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U1', VIN: 'UVIN1', Vehicle: '2021 Honda Accord Sport', Certified: 'Yes', Odometer: 41000, Age: 12, Price: 24995 })]); }
const usedRows = F.rowsFromValues([HEAD,
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U1', VIN: 'UVIN1', Vehicle: '2021 Honda Accord Sport', Certified: 'Yes', Odometer: 41000, Age: 12, Price: 24995 }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U2', VIN: 'UVIN2', Vehicle: '2018 Jeep Wrangler Unlimited Sport', Certified: 'No', Odometer: 70000, Age: 50, Price: 23995 }),
]);
const U = F.normalizeRows(usedRows, '2026-11-27');
check('used report detected as used, CPO kept', [U.pool, U.stores['6191'].units.map(u => u.condition)], ['used', ['cpo', 'used']]);
const mk = (yr, odo) => ({ Vehicle: yr + ' Honda CR-V EX', Certified: 'No', Odometer: odo });
check('January new-car report (last year\'s models, delivery miles) is still new',
  F.detectPool([mk(2026, 5), mk(2026, 8), mk(2027, 3)], 2027), 'new');
check('no odometer column: year rule, one year lenient',
  F.detectPool([{ Vehicle: '2026 Kia K4 LX' }, { Vehicle: '2026 Kia K4 LX' }], 2027), 'new');
check('no odometer, old years: used', F.detectPool([{ Vehicle: '2019 Kia Soul' }, { Vehicle: '2020 Kia Soul' }], 2026), 'used');

// ---- merge: a used-only report never removes new cars ----
let cache = {};
cache.new = F.mergePool(cache.new, R);
cache.used = F.mergePool(cache.used, U);
let P = F.combinePools(cache);
check('payload date is the newest report', P.generated, '2026-11-28');
check('Honda Baytown has new + used', P.stores['6191'].units.map(u => u.stock).sort(), ['TB088544', 'TE025193', 'U1', 'U2']);
check('used ages carried forward one day', P.stores['6191'].units.filter(u => u.condition !== 'new').map(u => u.daysOnLot), [13, 51]);
check('new ages unchanged', P.stores['6191'].units.filter(u => u.condition === 'new').map(u => u.daysOnLot), [226, 105]);
check('counts and conditions', P.storeUnitCounts['6191'], { store: 'Honda Baytown', units: 4, priced: 4, conditions: { new: 2, cpo: 1, used: 1 } });
check('Audi kept with only its new pool', P.stores['21135'].count, 1);
const U2 = F.normalizeRows(F.rowsFromValues([HEAD, row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U3', VIN: 'UVIN3', Vehicle: '2020 Honda Pilot EX-L', Certified: 'No', Odometer: 60000, Age: 5 })]), '2026-11-29');
cache.used = F.mergePool(cache.used, U2);
P = F.combinePools(cache);
check('next used report replaces used only; new still there', P.stores['6191'].units.map(u => u.stock).sort(), ['TB088544', 'TE025193', 'U3']);
check('new ages now carried one day to the newer used report', P.stores['6191'].units.filter(u => u.condition === 'new').map(u => u.daysOnLot), [227, 106]);
check('a store missing from a report keeps its last copy', P.stores['21135'].count, 1);
check('blob fields are only the Data Tool fields',
  Object.keys(P.stores['6191'].units[0]).every(k => JSON.parse(safe[1]).includes(k)), true);

// ---- halving guard ----
const big = { stores: { '6191': { store: 'Honda Baytown', day: '2026-11-27', units: Array.from({ length: 40 }, (_, i) => ({ stock: 'S' + i })) } } };
const small = { pool: 'new', stores: { '6191': { store: 'Honda Baytown', units: Array.from({ length: 12 }, (_, i) => ({ stock: 'S' + i })) } } };
check('a store halving is held back', F.guardCounts(big, small, false), { '6191': 'Honda Baytown new 40 -> 12' });
check('FORCE_NEXT lets it through', F.guardCounts(big, small, true), {});
check('a small store is never held (under 20 before)', F.guardCounts({ stores: { '6191': { units: [1, 2, 3] } } }, { pool: 'new', stores: { '6191': { store: 'x', units: [1] } } }, false), {});
check('first report ever is never held', F.guardCounts(undefined, small, false), {});

// ---- senders ----
const allow = ['vauto.com', 'coxautoinc.com', 'me@example.com'];
check('vAuto domain', F.senderAllowed('vAuto Reports <noreply@vauto.com>', allow), true);
check('vAuto subdomain', F.senderAllowed('reports@mail.vauto.com', allow), true);
check('exact address', F.senderAllowed('Me <me@example.com>', allow), true);
check('look-alike domain refused', F.senderAllowed('x@notvauto.com', allow), false);
check('other sender at an allowed address\'s domain refused', F.senderAllowed('other@example.com', allow), false);
check('stranger refused', F.senderAllowed('someone@gmail.com', allow), false);

// ---- the whole run() against fake Gmail/Drive: two daily reports in ONE conversation ----
// vAuto's subject is the same every day, so Gmail threads the reports. v1.0 first cut excluded
// labeled conversations and would have read day 1 only. Both days must publish.
{
  const vm = require('vm');
  const posts = [], alerts = [], props = { LICENSE_KEY: 'LP-TEST' }, files = {};
  const mkAtt = (name, values) => ({ getName: () => name, copyBlob: () => ({ values }) });
  const mkMsg = (id, date, from, values) => ({ getId: () => id, getDate: () => new Date(date), getFrom: () => from,
    getSubject: () => 'Merch w Gap - Community Auto Group', getAttachments: () => [mkAtt('Merch w Gap PT AT CG CC NEW.xlsx', values), mkAtt('Service Appointments.xlsx', [['junk']])] });
  const day1 = [HEAD, row({ 'Dealer Name': 'Community Kia TX', 'Stock #': 'K1', VIN: 'KV1', Vehicle: '2026 Kia K4 LXS', Odometer: 4, Age: 10, Price: 22000 })];
  const day2 = [HEAD, row({ 'Dealer Name': 'Community Kia TX', 'Stock #': 'K2', VIN: 'KV2', Vehicle: '2026 Kia K4 EX', Odometer: 6, Age: 3, Price: 24000 })];
  const thread = { msgs: [mkMsg('m1', '2026-11-27T13:00:00Z', 'vAuto <reports@vauto.com>', day1)], addLabel() {}, getMessages() { return this.msgs; } };
  const spam = { msgs: [mkMsg('s1', '2026-11-27T14:00:00Z', 'x@evil.example', day1)], addLabel() {}, getMessages() { return this.msgs; } };
  const folder = { getId: () => 'f', getFilesByName: n => { let done = !(n in files); return { hasNext: () => !done, next: () => { done = true; return { getBlob: () => ({ getDataAsString: () => files[n] }), setContent: c => { files[n] = c; } }; } }; },
    createFile: (n, c) => { files[n] = c; } };
  let tmp = {};
  const ctx = {
    module: undefined, console,
    GmailApp: { search: () => [thread, spam], getUserLabelByName: () => ({}), createLabel: () => ({}) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => folder }), getFileById: () => ({ setTrashed() {} }) },
    Drive: { Files: { create: (meta, blob) => { tmp = blob; return { id: 't' }; }, remove() {} } },
    SpreadsheetApp: { openById: () => ({ getSheets: () => [{ getDataRange: () => ({ getValues: () => tmp.values }) }] }) },
    MimeType: { GOOGLE_SHEETS: 'sheets', PLAIN_TEXT: 'text' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    UrlFetchApp: { fetch: (u, o) => { posts.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' }; } },
    MailApp: { sendEmail: (to, sub) => alerts.push(sub) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'feed@example.com' }) },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 10) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Logger: { log() {} }, ScriptApp: {},
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  ctx.run();
  check('day 1 published', posts.map(p => p.inventory.stores['6190'].units.map(u => u.stock)), [['K1']]);
  check('unknown sender skipped with one alert', alerts, ['Lead Pro feed: report from an unrecognized sender']);
  thread.msgs.push(mkMsg('m2', '2026-11-28T13:00:00Z', 'vAuto <reports@vauto.com>', day2));   // same conversation
  ctx.run();
  check('day 2 in the SAME conversation is published', posts.map(p => [p.inventory.generated, p.inventory.stores['6190'].units.map(u => u.stock)]),
    [['2026-11-27', ['K1']], ['2026-11-28', ['K2']]]);
  ctx.run();
  check('nothing read twice, no repeat alert', [posts.length, alerts.length], [2, 1]);
  check('license key sent with the upload', posts[0].licenseKey, 'LP-TEST');
  // The fake search above ignores its query, so pin the query too: excluding by label is the bug.
  check('the Gmail search does not exclude labeled conversations', /GmailApp\.search\('[^']*-label/.test(gs), false);
}

// ---- American spelling in what Gil reads ----
check('no British spellings in alerts', /\b(colour|grey|favourite|centre|organis|recognis|cancelled|labelled)/i.test(gs), false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
