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
// (v1.6, 12/3) vAuto writes the drivetrain header on two lines: "Drivetrain\nType".
const HEAD = ['Dealer Name', 'Stock #', 'VIN', 'Vehicle', 'Certified', 'Class', 'Body', 'Color', 'Interior', 'Drivetrain\nType', 'Transmission', 'Engine', 'Odometer', 'Age', 'Price', 'Deleted Date', 'Tags', 'New/Used'];
const row = (o) => HEAD.map(h => (h in o ? o[h] : h === 'New/Used' ? 'N' : ''));   // (v1.9) N unless the row says otherwise
const RH = ['Dealer', 'Sales Rep', 'Lead Type', 'Lead Source', 'Customer', 'Stock Number', 'Year', 'Make', 'Model', 'Trim', 'Sold Date', 'Lead Status', 'Lead Status Type', 'Sold Datetime', 'Inventory Type'];   // (12/23) Inventory Type added
const rr = (dealer, stock, y, mk, md, tr, st, type, dt, sd, it) => [dealer, 'Rep Person', 'Phone', 'Phone  Up', 'Pat Customer', stock, y, mk, md, tr, sd === undefined ? dt : sd, st, type, dt, it === undefined ? 'New' : it];
const SOLD_HEAD = ['GlobalCustomerID','AutoLeadID','SoldStatus','SoldDate','LeadCreatedDate','FirstName','MiddleName','LastName','CompanyName','Address','City','State','PostalCode','DayPhone','EvePhone','CellPhone','Email','EmailAlt','LeadSource','DealNumber','SellingPrice','FrontGross','BackGross','SoldNote','SalesRepName','SplitSalesRep','VehicleYear','VehicleMake','VehicleModel','VehicleStockNumber','VehicleVIN','InventoryType'];
const srow = (st, date, y, mk, md, stock, vin, it) => SOLD_HEAD.map(h => ({ SoldStatus: st, SoldDate: date, FirstName: 'Pat', LastName: 'Customer', Address: '1 Main St', CellPhone: '5550001111',
  Email: 'pat@example.com', DealNumber: '65472', SellingPrice: '30000', FrontGross: '1200', SalesRepName: 'Rep Name', VehicleYear: y, VehicleMake: mk, VehicleModel: md,
  VehicleStockNumber: stock, VehicleVIN: vin, InventoryType: it }[h] || ''));
const newRows = [
  ['vAuto report: Merch w Gap'], [''],                // title rows above the header
  HEAD,
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'TE025193', VIN: '7FARS4H9XTE025193', Vehicle: '2026 Honda CR-V Hybrid Sport-L', Certified: 'No', Color: 'Platinum White Pearl', 'Drivetrain\nType': 'AWD', Transmission: 'eCVT', Engine: '2.0L  I4 DOHC 16V ', Odometer: 5, Age: 226, Price: 38742 }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'TB088544', VIN: '5FNYG1H8XTB088544', Vehicle: '2026 Honda Passport TrailSport Elite', Certified: 'No', 'Drivetrain\nType': 'Front Wheel Drive', Odometer: 9, Age: 105, Price: 50404 }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'SOLD1', VIN: 'SOLDVIN', Vehicle: '2026 Honda Civic Sport', Odometer: 3, Age: 40, 'Deleted Date': '11/27/2026' }),
  row({ 'Dealer Name': 'Some Other Rooftop', 'Stock #': 'X1', VIN: 'XVIN', Vehicle: '2026 Honda Pilot EX-L', Odometer: 4, Age: 1 }),
  row({ 'Dealer Name': 'Audi Lafayette', 'Stock #': 'A1', VIN: 'WAUVIN1', Vehicle: '2026 Audi Q5 2.0T Premium Plus quattro', Certified: 'No', Odometer: 12, Age: 30, Price: '', Tags: 'in-transit ' }),
];
const rows = F.rowsFromValues(newRows);
check('header found below title rows', rows.length, 5);
check('empty cells become null', rows[4].Price, null);
let threw = null; try { F.rowsFromValues([['a', 'b'], ['c', 'd']]); } catch (e) { threw = e.message; }
check('no VIN header is an error, not an empty publish', /No header row/.test(threw || ''), true);

const R = F.normalizeRows(rows, '2026-11-28');
// (v1.8, 12/22) vAuto's Tags: In-Transit marks a car on its way
check('in transit: read from Tags as vAuto writes it', ['In-Transit', 'in-transit ', 'in-transit,in-transit ', 'In Transit', 'sold', 'new', '', null].map(F._inTransit || (() => 'no _inTransit')),
  [true, true, true, true, false, false, false, false]);
check('in transit: the tagged car carries inTransit: true; others carry no such field', [R.stores['21135'].units[0].inTransit, 'inTransit' in R.stores['6191'].units[0]], [true, false]);
check('stats as the Data Tool counts them', R.stats, { rows: 5, kept: 3, other: 1, deleted: 1, new: 3, used: 0 });
check('stores', Object.keys(R.stores).sort(), ['21135', '6191']);
check('unit shape is the Data Tool shape', R.stores['6191'].units[0], {
  stock: 'TE025193', vin: '7FARS4H9XTE025193', vehicle: '2026 Honda CR-V Hybrid Sport-L', year: 2026, make: 'Honda', model: 'CR-V Hybrid Sport-L',
  condition: 'new', certified: false, class: null, body: null, color: 'Platinum White Pearl', interior: null, drive: 'AWD', engine: '2.0L I4 DOHC 16V', transmission: 'eCVT', odometer: 5, daysOnLot: 226, price: 38742 });
check('drivetrain: read under the two-line header, spelled out or not', [R.stores['6191'].units[1].drive, R.stores['21135'].units[0].drive], ['FWD', null]);
check('drivetrain: only FWD, AWD, 4WD or RWD; anything else is left out', ['4WD', 'rwd', '4x4', 'All Wheel Drive', '2WD', 'Part-time', '', null].map(F._drive || (() => 'no _drive')),
  ['4WD', 'RWD', '4WD', 'AWD', null, null, null, null]);
check('drivetrain: a report without the column still reads (every car null)', F.normalizeRows(F.rowsFromValues([HEAD.filter(h => !/Drivetrain|Engine|Transmission/.test(h)),
  ['Community Honda TX', 'Q1', 'QVIN1', '2026 Honda Pilot EX-L', 'No', '', '', 'Black', '', 4, 10, 45000, '', '', 'N']]), '2026-12-03').stores['6191'].units[0].drive, null);
// (v1.7, 12/4) vAuto's Engine and Transmission columns, as written (spaces collapsed, at most 80 characters).
check('engine and transmission: kept as vAuto writes them; empty -> null', [R.stores['6191'].units[1].engine, R.stores['6191'].units[1].transmission, (F._spec || (() => 'no _spec'))('x'.repeat(90)).length], [null, null, 80]);
check('engine and transmission: a report without the columns still reads (null)', (() => { const u = F.normalizeRows(F.rowsFromValues([HEAD.filter(h => !/Engine|Transmission/.test(h)),
  ['Community Honda TX', 'Q1', 'QVIN1', '2026 Honda Pilot EX-L', 'No', '', '', 'Black', '', 'AWD', 4, 10, 45000, '', '', 'N']]), '2026-12-03').stores['6191'].units[0]; return [u.engine, u.transmission, u.drive]; })(), [null, null, 'AWD']);
let miss = null; try { F.normalizeRows([{ 'Dealer Name': 'x', VIN: 'y' }], '2026-11-28'); } catch (e) { miss = e.message; }
check('a changed layout is refused by name', miss, 'Missing column(s): Stock #, Vehicle, Age, New/Used. The vAuto report layout changed.');

// ---- report names (Gil, 11/29): the name says it is an inventory report, and nothing about the cars (v1.9) ----
check('the two report names, with spaces, underscores, a date or "(1)"', ['Merch w Gap PT AT CG CC NEW.xlsx', 'Merch w Gap PT AT CG CC.xlsx', 'Merch_w_Gap_PT_AT_CG_CC_NEW.xls',
  'Merch_w_Gap_PT_AT_CG_CC-Community_Auto_Group_TX-2026-11-30-1013_1.xlsx', 'Merch w Gap PT AT CG CC NEW (1).xlsx'].map(F.isInventoryReportName || (() => 'no isInventoryReportName')), [true, true, true, true, true]);
check('any other spreadsheet is ignored', (F.isInventoryReportName || (() => 'none'))('Service Appointments.xlsx'), false);

// ---- (v1.9, 12/23) new vs used: each car's own mark. Owner: "I added New/Used to the vAuto feed report. No more guessing by other means" ----
const usedRows = F.rowsFromValues([HEAD,
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U1', VIN: 'UVIN1', Vehicle: '2021 Honda Accord Sport', Certified: 'Yes', Odometer: 41000, Age: 12, Price: 24995, 'New/Used': 'U' }),
  row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U2', VIN: 'UVIN2', Vehicle: '2018 Jeep Wrangler Unlimited Sport', Certified: 'No', Odometer: 70000, Age: 50, Price: 23995, 'New/Used': 'U' }),
]);
const U = F.normalizeRows(usedRows, '2026-11-27');
const kinds = (list, day) => { const r = F.normalizeRows(F.rowsFromValues([HEAD].concat(list)), day || '2026-12-23'); return Object.keys(r.stores).reduce((a, d) => a.concat(r.stores[d].units.map(u => u.stock + ':' + u.condition)), []); };
const hb = (stock, veh, nu, x) => row(Object.assign({ 'Dealer Name': 'Community Honda TX', 'Stock #': stock, VIN: 'V' + stock, Vehicle: veh, Odometer: 5, Age: 3, 'New/Used': nu }, x || {}));
check('U is used, or CPO when certified', U.stores['6191'].units.map(u => u.condition), ['cpo', 'used']);
check('the mark, as vAuto may write it; anything else is unreadable', ['N', 'n', ' New ', 'U', 'used', 'USED ', '', null, undefined, 'X', 'CPO', 'Nissan', 0].map(F._newUsed || (() => 'no _newUsed')),
  ['new', 'new', 'new', 'used', 'used', 'used', null, null, null, null, null, null, null]);
check('miles, model year and certified decide nothing: a new demo at 7,500 miles and a leftover 2025 are new; a used 2027 at 300 miles is used',
  kinds([hb('A1', '2026 Honda Pilot Touring', 'N', { Odometer: 7500 }), hb('A2', '2025 Honda Prologue EX', 'N'), hb('A3', '2027 Honda CR-V EX', 'U', { Odometer: 300 })]), ['A1:new', 'A2:new', 'A3:used']);
check('a car marked N is new even with Certified set', kinds([hb('A4', '2026 Honda Pilot EX-L', 'N', { Certified: 'Yes' })]), ['A4:new']);
check('the close-out: the last 2026s beside 2028s are still new', kinds([hb('B1', '2026 Honda Pilot EX-L', 'N', { Odometer: 3400 }), hb('B2', '2028 Honda Pilot EX-L', 'N')], '2027-10-01'), ['B1:new', 'B2:new']);
check('a used lot full of low-mile cars, none certified, is still used (v1.8 called it new)', kinds([hb('C1', '2026 Honda Civic LX', 'U', { Odometer: 700 }), hb('C2', '2026 Honda Civic EX', 'U', { Odometer: 600 })]), ['C1:used', 'C2:used']);
let refN = null; try { F.normalizeRows(F.rowsFromValues([HEAD.filter(h => h !== 'New/Used'), hb('D1', '2026 Honda Pilot EX-L', 'N').slice(0, -1)]), '2026-12-23'); } catch (e) { refN = e.message; }
check('a report without the column is refused, naming it', refN, 'Missing column(s): New/Used. The vAuto report layout changed.');
let refB = null; try { F.normalizeRows(F.rowsFromValues([HEAD, hb('D1', '2026 Honda Pilot EX-L', ''), hb('D2', '2026 Honda Pilot EX-L', '?')]), '2026-12-23'); } catch (e) { refB = e.message; }
check('a report whose column holds no N or U is refused', refB, 'The New/Used column has no N or U in it.');
const NB = F.normalizeRows(F.rowsFromValues([HEAD, hb('E1', '2026 Honda Pilot EX-L', 'N'), hb('E2', '2026 Honda Pilot EX-L', '')]), '2026-12-23');
check('a car with no mark is left out and named, never assumed; the rest go on', [NB.stores['6191'].units.map(u => u.stock), NB.unmarked, NB.stats.new, NB.stats.kept], [['E1'], ['Honda Baytown E2'], 1, 1]);
check('no rule but the mark is left in the script', [/detectPool|namedPool|poolFromName/.test(gs), typeof F.detectPool], [false, 'undefined']);
// which kept list a report replaces
const list = (n, u) => { const r = []; for (let i = 0; i < n; i++) r.push(hb('N' + i, '2026 Honda Pilot EX-L', 'N')); for (let i = 0; i < u; i++) r.push(hb('U' + i, '2023 Honda Pilot EX-L', 'U', { Odometer: 30000 })); return F.normalizeRows(F.rowsFromValues([HEAD].concat(r)), '2026-12-24'); };
const parts = (r) => (F.splitByKind ? F.splitByKind(r) : []).map(p => p.pool + ' ' + Object.keys(p.stores).reduce((a, d) => a + p.stores[d].units.length, 0));
check('a new-car report replaces the new list, a used one the used list', [parts(list(30, 0)), parts(list(0, 30))], [['new 30'], ['used 30']]);
check('one report with both kinds replaces both lists', parts(list(30, 20)), ['new 30', 'used 20']);
check('...and a store with only one kind keeps its other list as it was', (() => { const r = [hb('S1', '2026 Honda Pilot EX-L', 'N'), hb('S2', '2023 Honda Pilot EX-L', 'U'), hb('S3', '2026 Kia K4 LXS', 'N', { 'Dealer Name': 'Community Kia TX' })];
  return (F.splitByKind ? F.splitByKind(F.normalizeRows(F.rowsFromValues([HEAD].concat(r)), '2026-12-24')) : []).map(p => p.pool + ' ' + Object.keys(p.stores).sort().join()); })(), ['new 6190,6191', 'used 6191']);
check('a few new cars in the used report stay with it, marked new, and never replace the new list', (() => { const r = list(2, 40); return [parts(r), r.stores['6191'].units.filter(u => u.condition === 'new').length]; })(), [['used 42'], 2]);
check('no Community cars in it: nothing is replaced', parts(F.normalizeRows(F.rowsFromValues([HEAD, hb('H1', '2027 Honda CR-V EX', 'N', { 'Dealer Name': 'Some Other Rooftop' })]), '2026-12-24')), []);

// ---- merge: a used-only report never removes new cars ----
let cache = {};
cache.new = F.mergePool(cache.new, R);   // R: every car marked N
cache.used = F.mergePool(cache.used, U);
let P = F.combinePools(cache);
check('payload date is the newest report', P.generated, '2026-11-28');
check('Honda Baytown has new + used', P.stores['6191'].units.map(u => u.stock).sort(), ['TB088544', 'TE025193', 'U1', 'U2']);
check('used ages carried forward one day', P.stores['6191'].units.filter(u => u.condition !== 'new').map(u => u.daysOnLot), [13, 51]);
check('new ages unchanged', P.stores['6191'].units.filter(u => u.condition === 'new').map(u => u.daysOnLot), [226, 105]);
check('counts and conditions', P.storeUnitCounts['6191'], { store: 'Honda Baytown', units: 4, priced: 4, conditions: { new: 2, cpo: 1, used: 1 } });
check('Audi kept with only its new pool', P.stores['21135'].count, 1);
const U2 = F.normalizeRows(F.rowsFromValues([HEAD, row({ 'Dealer Name': 'Community Honda TX', 'Stock #': 'U3', VIN: 'UVIN3', Vehicle: '2020 Honda Pilot EX-L', Certified: 'No', Odometer: 60000, Age: 5, 'New/Used': 'U' })]), '2026-11-29');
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
const defaults = (fs.readFileSync(path.join(__dirname, '..', 'tools', 'vauto-gmail-feed', 'Code.gs'), 'utf8').match(/var DEFAULT_SENDERS = '([^']+)'/) || [])[1].split(',');
check('the VinSolutions "Sold Log" scheduler address is allowed by default (12/1)', F.senderAllowed('Report Scheduler <reportscheduler@motosnap.com>', defaults), true);
check('...but only that address, not all of motosnap.com', F.senderAllowed('anyone@motosnap.com', defaults), false);

// ---- the whole run() against fake Gmail/Drive: two daily reports in ONE conversation ----
// vAuto's subject is the same every day, so Gmail threads the reports. v1.0 first cut excluded
// labeled conversations and would have read day 1 only. Both days must publish.
{
  const vm = require('vm');
  const posts = [], dposts = [], alerts = [], props = { LICENSE_KEY: 'LP-TEST' }, files = {}, tzSet = [];
  // A stand-in for the Lafayette deal log sheet (two tabs). Deal-log uploads are kept apart from
  // the inventory uploads the checks below count.
  let dealTabs = { HONDA: [['Customer', 'RECAPPED', 'Unit', 'Stock#', 'DATE', 'New', 'Used'], ['X', 'RTB', '26 CIVIC', 'TE042989', '11/25/26', '1', '']],
                   AUDI: [['Customer', 'RECAPPED', 'Unit', 'Stock#', 'DATE', 'New', 'Used'], ['Y', 'RECAPPED', '26 Q5', 'T2054741', '11/06/26', '1', '']] };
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
    MimeType: { GOOGLE_SHEETS: 'sheets', PLAIN_TEXT: 'text' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    UrlFetchApp: { fetch: (u, o) => { const b = JSON.parse(o.payload); (b.inventory.stores.deallog ? dposts : posts).push(b); return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' }; } },
    MailApp: { sendEmail: (to, sub) => alerts.push(sub) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'feed@example.com' }), getScriptTimeZone: () => 'America/Chicago' },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 10), parseCsv: (t) => JSON.parse(t), DigestAlgorithm: { MD5: 'md5' },
      computeDigest: (alg, body) => [...require('crypto').createHash('md5').update(body).digest()], base64Encode: (b) => Buffer.from(b).toString('base64') },
    // openById serves both: the vAuto Excel converted to a temporary sheet (getSheets) and the
    // deal log sheet (getSheetByName).
    SpreadsheetApp: { openById: () => ({ setSpreadsheetTimeZone: z => { tzSet.push(z); }, getSheets: () => [{ getDataRange: () => ({ getValues: () => tmp.values }) }],
      getName: () => 'NOVEMBER 26', getSheetByName: (t) => dealTabs[t] ? { getDataRange: () => ({ getDisplayValues: () => dealTabs[t] }) } : null }) },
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
  const soldCsv = [SOLD_HEAD, srow('Delivered', '11/28/2026 19:55', '2026', 'Kia', 'K4', 'K2', 'KV2', 'N')];
  thread.msgs.push({ getId: () => 'm3', getDate: () => new Date('2026-11-29T13:00:00Z'), getFrom: () => 'VinSolutions <reports@vinsolutions.com>', getSubject: () => 'Sold Log',
    getAttachments: () => [{ getName: () => 'SoldLogExport_2026-11-29_1.csv', copyBlob: () => ({ getDataAsString: () => JSON.stringify(soldCsv) }) }] });
  ctx.run();
  const last = posts[posts.length - 1].inventory;
  check('sold-log email publishes soldlog beside the stores, inventory kept', [Object.keys(last.stores).sort(), last.stores.soldlog.units.map(u => u.status)], [['6190', 'soldlog'], ['sold']]);
  check('PRIVACY: nothing about the customer in the upload', /Pat|Customer|5550001111|example\.com|Rep Name/.test(JSON.stringify(posts)), false);
  // deal log: published once per change, as dealer=deallog, both tabs
  check('deal log published once (unchanged on later runs)', dposts.length, 1);
  check('deal log carries both tabs by store', dposts[0].inventory.stores.deallog.units.map(u => u.store + ' ' + u.stock).sort(), ['21135 T2054741', '24399 TE042989']);
  dealTabs.HONDA = dealTabs.HONDA.concat([['Z', 'B.O', '26 CR-V', 'P2802', '11/10/26', '', '']]);
  ctx.run();
  check('a new row in the sheet publishes again', [dposts.length, dposts[1].inventory.stores.deallog.count], [2, 3]);
  delete dealTabs.AUDI; ctx.run();
  check('a missing tab: one alert, nothing published, last good deal log stays', [dposts.length, alerts.filter(a => /deal log/.test(a)).length], [2, 1]);
  check('PRIVACY: no customer in a deal-log upload', /"X"|"Y"|"Z"|Customer/.test(JSON.stringify(dposts)), false);
  // v1.3 (12/1): Gil's scheduled VinSolutions report, whatever it is called, CSV or Excel
  const soldRows2 = [SOLD_HEAD, srow('Delivered', '2026-12-01 10:15:00', '2027', 'Honda', 'CR-V', 'VNAME1', 'VINBYNAME00000001', 'N')];
  const soldRows3 = [SOLD_HEAD, srow('Pending Finance', '2026-12-01 13:05:00', '2027', 'Kia', 'K5', 'VXLSX1', 'VINBYXLSX00000001', 'N')];
  const nInv = posts.length, nAlerts = alerts.length;
  thread.msgs.push({ getId: () => 'm4', getDate: () => new Date('2026-12-01T16:30:00Z'), getFrom: () => 'VinSolutions <reports@vinsolutions.com>', getSubject: () => 'Sold Report 10 AM',
    getAttachments: () => [{ getName: () => 'Daily Sold Report.csv', copyBlob: () => ({ getDataAsString: () => JSON.stringify(soldRows2) }) },
                           { getName: () => 'Notes.csv', copyBlob: () => ({ getDataAsString: () => JSON.stringify([['a', 'b'], ['1', '2']]) }) }] });
  ctx.run();
  let lastSold = posts[posts.length - 1].inventory.stores.soldlog.units;
  check('sold log under any name (CSV) is read by its columns', [posts.length - nInv, lastSold.some(u => u.vin === 'VINBYNAME00000001' && u.soldDate === '2026-12-01T10:15')], [1, true]);
  check('an unrelated CSV is ignored quietly (no alert)', alerts.length - nAlerts, 0);
  thread.msgs.push({ getId: () => 'm5', getDate: () => new Date('2026-12-01T19:30:00Z'), getFrom: () => 'VinSolutions <reports@vinsolutions.com>', getSubject: () => 'Sold Report 1 PM',
    getAttachments: () => [{ getName: () => 'Sold Report.xlsx', copyBlob: () => ({ values: soldRows3 }) }] });
  ctx.run();
  lastSold = posts[posts.length - 1].inventory.stores.soldlog.units;
  check('sold log sent as Excel is read too, earlier sales kept', [lastSold.some(u => u.vin === 'VINBYXLSX00000001' && u.status === 'pending'), lastSold.some(u => u.vin === 'VINBYNAME00000001')], [true, true]);
  // the actual emailed report layout, as Excel (dates come back from Sheets as Date)
  const repVals = [RH, rr('Community Honda', 'P4941', 2027, 'Honda', 'HR-V', 'LX', 'Delivered', 'Sold', new Date(2026, 11, 1, 9, 5))];
  thread.msgs.push({ getId: () => 'm6', getDate: () => new Date('2026-12-01T21:30:00Z'), getFrom: () => 'VinSolutions <reports@vinsolutions.com>', getSubject: () => 'Report 2458',
    getAttachments: () => [{ getName: () => 'Report-2458.xlsx', copyBlob: () => ({ values: repVals }) }] });
  ctx.run();
  const rep = posts[posts.length - 1].inventory.stores.soldlog.units.find(u => u.stock === 'P4941' && u.store === '6191');
  check('the emailed Report-2458.xlsx layout is read and published with its store', rep && [rep.status, rep.soldDate], ['sold', '2026-12-01T09:05']);
  // (v1.10) Kia sells one; then a report with only Honda Baytown in it, twice in a day
  const rpt = (id, date, rows) => ({ getId: () => id, getDate: () => new Date(date), getFrom: () => 'VinSolutions <reports@vinsolutions.com>', getSubject: () => 'Report', getAttachments: () => [{ getName: () => 'Report-1.xlsx', copyBlob: () => ({ values: [RH].concat(rows) }) }] });
  const hondaRow = rr('Community Honda', 'P4941', 2027, 'Honda', 'HR-V', 'LX', 'Delivered', 'Sold', new Date(2026, 11, 1, 9, 5), undefined, 'Certified'), sNow = () => posts[posts.length - 1].inventory.stores.soldlog;
  let a0 = alerts.length;
  thread.msgs.push(rpt('r1', '2026-12-02T14:00:00Z', [hondaRow, rr('Community Kia', 'KS1', 2027, 'Kia', 'K5', 'LXS', 'Delivered', 'Sold', new Date(2026, 11, 2, 9, 0))])); ctx.run();
  check('run(): a report that covers its stores sends no email', alerts.length - a0, 0);
  thread.msgs.push(rpt('r2', '2026-12-03T14:00:00Z', [hondaRow])); ctx.run();
  check('run(): a one-store report is published, the Kia sale stays, certified is read', [sNow().units.some(u => u.stock === 'KS1' && u.store === '6190'), sNow().units.find(u => u.stock === 'P4941' && u.store === '6191').condition], [true, 'cpo']);
  check('...with one email, and nothing extra in the upload', [alerts.slice(a0), Object.keys(sNow()).sort()], [['Lead Pro feed: the sold report is incomplete'], ['count', 'store', 'units']]);
  thread.msgs.push(rpt('r3', '2026-12-03T19:00:00Z', [hondaRow])); ctx.run();
  check('...and not a second one the same day', alerts.length - a0, 1);
  thread.msgs.push(rpt('r4', '2026-12-04T14:00:00Z', [hondaRow])); ctx.dryRun();
  check('...a dry run sends none', alerts.length - a0, 1);
  ctx.run();
  check('...but again the next day', alerts.length - a0, 2);
  // (v1.9) one report carrying new and used, one car with no mark; then a report from before the column was added
  const nP = posts.length, nA = alerts.length, kia = (stock, veh, nu, mi) => row({ 'Dealer Name': 'Community Kia TX', 'Stock #': stock, VIN: 'V' + stock, Vehicle: veh, Odometer: mi, Age: 4, Price: 20000, 'New/Used': nu });
  const inv = (id, date, values) => ({ getId: () => id, getDate: () => new Date(date), getFrom: () => 'vAuto <reports@vauto.com>', getSubject: () => 'Merch w Gap', getAttachments: () => [mkAtt('Merch w Gap PT AT CG CC.xlsx', values)] });
  thread.msgs.push(inv('m7', '2026-12-24T13:00:00Z', [HEAD, kia('K7', '2026 Kia K4 LXS', 'N', 2500), kia('K8', '2026 Kia K4 LXS', 'U', 400), kia('K9', '2026 Kia K4 EX', '', 5)]));
  ctx.run();
  const pub = posts[posts.length - 1].inventory.stores['6190'];
  check('run(): new and used from one report, each by its own mark; the older list is replaced', [posts.length - nP, pub.units.map(u => u.stock + ':' + u.condition).sort()], [1, ['K7:new', 'K8:used']]);
  check('run(): a car with no mark is left out, with one email saying so', alerts.slice(nA), ['Lead Pro feed: 1 car(s) with no New/Used mark, not published']);
  thread.msgs.push(inv('m8', '2026-12-25T13:00:00Z', [HEAD.slice(0, -1), kia('K1', '2026 Kia K4 LXS', 'N', 5).slice(0, -1)]));
  ctx.run();
  check('run(): a report without New/Used publishes nothing and sends one email', [posts.length - nP, alerts.slice(nA + 1)], [1, ['Lead Pro feed: could not read a vAuto report']]);
  check('license key sent with the upload', posts[0].licenseKey, 'LP-TEST');
  // The fake search above ignores its query, so pin the query too: excluding by label is the bug.
  check('the Gmail search does not exclude labeled conversations', /GmailApp\.search\('[^']*-label/.test(gs), false);
}

// ---- v1.1: the VinSolutions sold log ----
const soldVals = [SOLD_HEAD,
  srow('Delivered', '11/28/2026 19:55', '2027', 'Toyota', 'Camry', 'VT0002', '4TESTVIN000000001', 'N'),
  srow('Pending Finance', '11/27/2026 10:00', '2026', 'Honda', 'CR-V', 'TE1', 'vinpend0000000002', 'N'),
  srow('On Order', '11/20/2026 9:00', '2027', 'Kia', 'K5', 'V1', 'KVINORDER00000003', 'N'),
  srow('Delivered', '11/3/2026 18:02', '2027', 'Honda', 'CR-V', 'VH0001', 'VINDUP00000000004', 'N'),
  srow('Delivered', '11/25/2026 12:00', '2027', 'Honda', 'CR-V', 'VH0001', 'VINDUP00000000004', 'N'),   // sold again later
  srow('Delivered', '11/21/2026 9:00', '2019', 'Ford', 'F-150', 'NOVIN1', '', 'U'),
  srow('Delivered', '11/21/2026 9:00', '', '', '', '', '', 'U'),                                            // no VIN, no stock: dropped
];
const SOLD = F.parseSoldLog(F.rowsFromValues(soldVals));
check('sold log: header found by VehicleVIN', F.rowsFromValues(soldVals).length, 7);
check('sold log: one record per car, latest wins', SOLD.length, 5);
check('statuses mapped', SOLD.map(r => r.status).sort(), ['onorder', 'pending', 'sold', 'sold', 'sold']);
check('date as text, padded', SOLD.find(r => r.stock === 'V1').soldDate, '2026-11-20T09:00');
check('re-sold car keeps the later sale', SOLD.find(r => r.stock === 'VH0001').soldDate, '2026-11-25T12:00');
check('VIN upper-cased', SOLD.find(r => r.stock === 'TE1').vin, 'VINPEND0000000002');
check('record shape', SOLD.find(r => r.stock === 'VT0002'), { vin: '4TESTVIN000000001', stock: 'VT0002', store: null, vehicle: '2027 Toyota Camry', year: 2027, make: 'Toyota', model: 'Camry',
  condition: 'new', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-28T19:55' });
const soldTxt = JSON.stringify(SOLD);
check('PRIVACY: no customer, deal or salesperson data survives', /Pat|Customer|Main St|5550001111|example\.com|65472|30000|1200|Rep Name/.test(soldTxt), false);
check('PRIVACY: only SOLD_SAFE fields', [...new Set(SOLD.flatMap(Object.keys))].every(k => F.SOLD_SAFE.includes(k)), true);
check('a Date from Google Sheets reads as written (local time, not UTC)', F.parseSoldLog([{ SoldStatus: 'Delivered', SoldDate: new Date(2026, 10, 30, 14, 35), VehicleVIN: 'X', VehicleStockNumber: 'S' }])[0].soldDate, '2026-11-30T14:35');
check('an Excel date number is read too', F.parseSoldLog([{ SoldStatus: 'Delivered', SoldDate: 46354.8125, VehicleVIN: 'X1', VehicleStockNumber: 'S' }])[0].soldDate, '2026-11-28T19:30');
let soldMiss = null; try { F.parseSoldLog([{ SoldStatus: 'x', VehicleVIN: 'y' }]); } catch (e) { soldMiss = e.message; }
check('a changed sold-log layout is refused by name', soldMiss, 'Sold log is missing column(s): SoldDate, VehicleStockNumber.');
check('sold log file name', [F.isSoldLogName('SoldLogExport_2026-11-30_1.csv'), F.isSoldLogName('SoldLogExport.xlsx'), F.isSoldLogName('Merch w Gap.csv')], [true, false, false]);

// (11/30) the second upload of the day published 552 cars with no date: every export form must read
const sd = d => { try { return F.parseSoldLog([{ SoldStatus: 'Delivered', SoldDate: d, VehicleVIN: 'X', VehicleStockNumber: 'S' }])[0].soldDate; } catch (e) { return 'REFUSED'; } };
check('date forms an export or Excel writes', ['11/28/2026 21:24', '11/28/2026 9:24 PM', '11/28/2026 9:24:00 PM', '11/28/26 7:55 pm', '2026-11-28 21:24:00', '2026-11-28T21:24:00.000Z',
  'Nov 28 2026 9:24 PM', 'Saturday, November 28, 2026 9:24 PM', '46354.8125', 46354.8125, '11-28-2026 21:24'].map(sd),
  ['2026-11-28T21:24', '2026-11-28T21:24', '2026-11-28T21:24', '2026-11-28T19:55', '2026-11-28T21:24', '2026-11-28T21:24', '2026-11-28T21:24', '2026-11-28T21:24', '2026-11-28T19:30', '2026-11-28T19:30', '2026-11-28T21:24']);
check('12 AM / 12 PM', [sd('11/28/2026 12:05 AM'), sd('11/28/2026 12:30 PM')], ['2026-11-28T00:05', '2026-11-28T12:30']);
let undatedErr = null; try { F.parseSoldLog([{ SoldStatus: 'Delivered', SoldDate: '28.11.2026', VehicleVIN: 'X', VehicleStockNumber: 'S' }, { SoldStatus: 'Delivered', SoldDate: '28.11.2026', VehicleVIN: 'Y', VehicleStockNumber: 'T' }]); } catch (e) { undatedErr = e.message; }
check('a sold log whose dates cannot be read is refused, naming the form', /Could not read the SoldDate of 2 of 2 cars \(it reads "28\.11\.2026"\)\. Nothing was published/.test(undatedErr || ''), true);
check('an undated record never replaces a dated one', F.mergeSold({ units: [{ vin: 'A', stock: 'a', soldDate: '2026-11-28T10:00' }] }, [{ vin: 'A', stock: 'a', soldDate: null }], '2026-11-30').units[0].soldDate, '2026-11-28T10:00');

// ---- 12/1: the emailed VinSolutions report layout (Report-2458.xlsx): store, no VIN ----
const REP = F.rowsFromValues([RH,
  rr('Community Honda', 'P4941', 2027, 'Honda', 'HR-V', 'LX', 'Delivered', 'Sold', new Date(2026, 10, 28, 19, 20)),
  rr('Community Toyota', 'VT0001', 2027, 'Toyota', 'Camry', 'Nightshade', 'Delivered', 'Sold', new Date(2026, 10, 30, 14, 35), undefined, 'Unknown'),
  rr('Community Honda Lafayette', 'P2803', 2026, 'Honda', 'CR-V Hybrid', 'Sport-L', 'On Order', 'Sold', new Date(2026, 10, 30, 17, 51), undefined, 'Certified'),
  rr('Community Kia', 'VK0001', 2027, 'Kia', 'K5', 'GT-Line', 'Pending Finance', 'Sold', '', new Date(2026, 10, 27, 9, 0)),   // no Sold Datetime: Sold Date used
  rr('Audi Lafayette', '63201A', 2020, 'Audi', 'Q5', '', 'Delivered', 'Sold', new Date(2026, 10, 20, 11, 0), undefined, 'Used'),
  rr('Community Honda', 'X1', 2027, 'Honda', 'Pilot', 'EX-L', 'Active Lead', 'Active', new Date(2026, 10, 29, 10, 0)),     // open lead, not a sale
  rr('Holmes Honda', 'H1', 2027, 'Honda', 'CR-V', 'EX', 'Delivered', 'Sold', new Date(2026, 10, 29, 10, 0)),               // never Holmes
  rr('Community Toyota', '', 2027, 'Toyota', 'RAV4', 'LE', 'Delivered', 'Sold', new Date(2026, 10, 29, 10, 0)),             // no stock #: nothing to match
]);
check('report layout: header found by Stock Number, recognized as a sold log', [REP.length, F.isSoldLogRows(REP)], [8, true]);
const RS = F.parseSoldLog(REP);
check('report: sales only, five Community stores only, rows with a stock #', RS.map(r => r.stock).sort(), ['63201A', 'P2803', 'P4941', 'VK0001', 'VT0001']);
check('report record shape (store, model + trim, no VIN)', RS.find(r => r.stock === 'P4941'), { vin: null, stock: 'P4941', store: '6191', vehicle: '2027 Honda HR-V LX', year: 2027, make: 'Honda', model: 'HR-V LX', condition: 'new', status: 'sold', statusText: 'Delivered', soldDate: '2026-11-28T19:20' });
check('report: store ids', RS.map(r => r.stock + ':' + r.store).sort(), ['63201A:21135', 'P2803:24399', 'P4941:6191', 'VK0001:6190', 'VT0001:6189']);
check('report: missing Sold Datetime falls back to Sold Date', RS.find(r => r.stock === 'VK0001').soldDate, '2026-11-27T09:00');
// (v1.10, 12/23) Owner: "Sold log has that field added now new/used/certified"
check('report: new, used or certified is its own Inventory Type, whatever the stock # looks like; Unknown is no mark', RS.map(r => r.stock + ':' + r.condition).sort(), ['63201A:used', 'P2803:cpo', 'P4941:new', 'VK0001:new', 'VT0001:null']);
const slc = (it, head) => { const o = { 'Dealer': 'Community Honda', 'Stock Number': 'P1234', Year: 2019, 'Lead Status': 'Delivered', 'Sold Datetime': '12/1/2026 10:00' }; if (it !== undefined) o[head || 'Inventory Type'] = it; return F.parseSoldLog([o])[0].condition; };
check('...every form of the mark, under either header', [['New'], ['used '], ['CERTIFIED'], ['N', 'InventoryType'], ['U', 'InventoryType'], ['C', 'InventoryType'], ['Unknown'], [''], [null], []].map(a => slc(...a)), ['new', 'used', 'cpo', 'new', 'used', 'cpo', null, null, null, null]);
check('report PRIVACY: no customer, sales rep or lead source', /Pat Customer|Rep Person|Phone  Up/.test(JSON.stringify(RS)), false);
const RM = F.mergeSold({ units: [{ vin: null, stock: 'P4941', store: '6190', soldDate: '2026-11-15T10:00', status: 'sold' }] }, RS, '2026-12-01');
{ // (v1.10) a report speaks only for the stores in it
  const o = (stock, store, d, x) => Object.assign({ vin: null, stock, store, soldDate: '2026-12-' + d + 'T10:00', status: 'sold', condition: 'used' }, x);
  const five = { units: [o('H1', '6191', '03'), o('H2', '6191', '04', { status: 'pending' }), o('T1', '6189', '05'), o('K1', '6190', '06', { status: 'onorder' }), o('OLD', '6190', '01')] };
  const one = F.mergeSold(five, [o('H1', '6191', '03', { condition: 'new' }), o('H3', '6191', '02')], '2026-12-23');
  check('merge: a one-store report releases that store\'s fallen-through deal and keeps the other stores\' sales', one.units.map(u => u.stock).sort(), ['H1', 'H3', 'K1', 'OLD', 'T1']);
  check('...and names the stores it left out in its own dates', (one.kept || []).sort(), ['6189', '6190']);
  const all = F.mergeSold(five, [o('H1', '6191', '02'), o('T9', '6189', '05'), o('K9', '6190', '06')], '2026-12-23');
  check('merge: a report with every store replaces them all, nothing to name', [all.units.map(u => u.stock).sort(), all.kept], [['H1', 'K9', 'OLD', 'T9'], []]);
  const noStore = F.mergeSold(five, [{ vin: 'V9', stock: 's', store: null, soldDate: '2026-12-02T10:00', status: 'sold' }], '2026-12-23');
  check('merge: the VIN export names no store, so it still speaks for all of them', noStore.units.map(u => u.stock).sort(), ['OLD', 's']);
  const bare = [o('H1', '6191', '03', { condition: null }), o('H8', '6191', '03', { condition: null })], kept = F.mergeSold(five, bare, '2026-12-23');
  check('merge: a car with no mark keeps the one on file; a new one stays unmarked; the report itself is not altered', [['H1', 'H8'].map(s => kept.units.find(u => u.stock === s).condition), bare[0].condition], [['used', null], null]);
  check('merge: a mark in the report wins over the one on file', one.units.find(u => u.stock === 'H1').condition, 'new');
  const notes = F.soldNotes || (() => ['(none)']);
  check('notes: stores left out are named; no Inventory Type at all is said; a complete report says nothing', [notes([o('a', '6191', '03')], ['6190', '21135']), notes(bare, []), notes([bare[0], o('a', '6191', '03')], []), notes([], [])],
    [['It has no sales for Kia Baytown, Audi Lafayette. Sales already on file there were kept, but new ones are missing until the report covers every store.'], ['It has no Inventory Type (New, Used, Certified), so its cars carry no new or used.'], [], []]);
}
check('merge: same stock # at another store is a different car', RM.units.filter(u => u.stock === 'P4941').map(u => u.store).sort(), ['6190', '6191']);

// history: the log is month to date
const prev = { units: [
  { vin: 'OCT', stock: 'o', soldDate: '2026-10-28T10:00', status: 'sold' },     // before the new log: kept
  { vin: 'AUG', stock: 'a', soldDate: '2026-08-01T10:00', status: 'sold' },     // over 60 days: dropped
  { vin: 'VINPEND0000000002', stock: 'TE1', soldDate: '2026-11-10T10:00', status: 'pending' },  // in range: new log decides
  { vin: 'FELLTHROUGH', stock: 'f', soldDate: '2026-11-22T10:00', status: 'pending' },        // in range (log starts 11/20), gone from new log: released
] };
const M = F.mergeSold(prev, SOLD, '2026-11-30');
check('history kept before the new log, 60-day limit, fallen-through deal released', M.units.map(u => u.vin || u.stock).sort(),
  ['4TESTVIN000000001', 'KVINORDER00000003', 'NOVIN1', 'OCT', 'VINDUP00000000004', 'VINPEND0000000002']);
check('in-range record comes from the new log', M.units.find(u => u.vin === 'VINPEND0000000002').soldDate, '2026-11-27T10:00');
check('through', M.through, '2026-11-28T19:55');
const Dec1 = F.mergeSold(M, [{ vin: 'DEC', stock: 'd', soldDate: '2026-12-01T10:00', status: 'sold' }], '2026-12-01');
check('Dec 1 log (one day) still remembers Nov 28', Dec1.units.some(u => u.vin === '4TESTVIN000000001'), true);

// payload carries the sold log as its own entry
const PS = F.combinePools({ new: cache.new, sold: M });
check('payload has soldlog beside the stores', [PS.stores.soldlog.store, PS.stores.soldlog.count], ['Sold log', 6]);
check('sold log only: date from the log', F.combinePools({ sold: M }).generated, '2026-11-28');
check('soldlog is never a halving-guard candidate (not in a pool)', 'soldlog' in (cache.new.stores || {}), false);

// a number formatted as a date (Audi stock 240057) comes back as the number
const dv = F.rowsFromValues([['Dealer Name', 'Stock #', 'VIN', 'Vehicle', 'Age', 'Deleted Date'],
  ['Audi Lafayette', new Date(2557, 3, 1), 'WA1ABCFJXVA001801', '2027 Audi Q3 S Line quattro', 46, new Date(2026, 10, 1)]]);
check('Stock # that Sheets turned into a date is 240057 again', dv[0]['Stock #'], 240057);
check('a real date column stays a date', dv[0]['Deleted Date'] instanceof Date, true);

// the sold-log code is the SAME text in the Data Tool and here
const blk = t => { const a = t.indexOf('/* SOLDLOG-BEGIN'), b = t.indexOf('/* SOLDLOG-END */'); return a >= 0 && b > a ? t.slice(a, b) : null; };
check('SOLDLOG block identical in datatool/index.html and Code.gs', blk(dt) !== null && blk(dt) === blk(gs), true);

// ---- v1.2: the store deal log (live Google Sheet; header row 15 on 11/30) ----
const DHEAD = ['Customer', 'FM/SM', 'RECAPPED', 'Unit', 'Stock#', 'FG', 'BG', 'TOTAL GROSS', 'Salesman 1', 'Salesman 2', 'SOURCE', 'BANK', 'DATE', 'RDR Date', 'New', 'Used'];
const drow = (st, unit, stock, date, nu) => ['PAT CUSTOMER', 'K-', st, unit, stock, '$1,234.00', '$500.00', '$1,734.00', 'REP ONE', 'REP TWO', 'WEB', 'AHFC', date, '', nu === 'N' ? '1' : '', nu === 'U' ? '1' : ''];
const dvals = [['HONDA', '', '', 'GOAL', 'GROSS MTD'], ['', '', '', '', '$316,137.31'], [], ['Total Sold', '130'], [], DHEAD,
  drow('RECAPPED', '27 HR-V', 'VM728948', '10/31/26', 'N'),
  drow('RTB', '26 CIVIC', 'te042989', '11/25/26', 'N'),
  drow('B.O', '26 CR-V', 'P2802', '11/10/26', ''),
  drow('LOCATE', '27 HR-V', 'LOCATE', '11/27/26', 'N'),
  drow('NTS/locate', '27 CR-V', '', '11/20/26', 'N'),
  drow('NTS', '27 CR-V', 'VL002136', '11/23/26', 'N'),
  drow('RTB', '27 CR-V', 'VL002136', '11/28/26', 'N'),
  drow('RECAPPED', '21 VW', '19269A', '11/7/26', 'U'),
  ['', '', '', '', '', '', '', '$0.00']];
const DL = F.parseDealLog(dvals, '24399');
check('deal log: header found below the totals block, blank/LOCATE stock skipped, duplicates folded', DL.map(d => d.stock).sort(), ['19269A', 'P2802', 'TE042989', 'VL002136', 'VM728948']);
check('deal record shape (stock upper-cased, 2-digit year)', DL.find(d => d.stock === 'TE042989'), { store: '24399', stock: 'TE042989', vehicle: '26 CIVIC', condition: 'new', status: 'RTB', dealDate: '2026-11-25' });
check('same stock twice: the later row wins', DL.find(d => d.stock === 'VL002136').status, 'RTB');
check('one-digit day', DL.find(d => d.stock === '19269A').dealDate, '2026-11-07');
check('B.O kept as written (the app decides)', DL.find(d => d.stock === 'P2802').status, 'B.O');
check('PRIVACY: no customer, gross, salesperson, source or bank', /PAT|CUSTOMER|REP|AHFC|WEB|\$/.test(JSON.stringify(DL)), false);
check('PRIVACY: only DEAL_SAFE fields', [...new Set(DL.flatMap(Object.keys))].every(k => F.DEAL_SAFE.includes(k)), true);
let dbad = null; try { F.parseDealLog(dvals, '99999'); } catch (e) { dbad = e.message; }
check('a tab mapped to any store but the five Community stores is refused (never Holmes)', /not one of the five Community stores/.test(dbad || ''), true);
let dhd = null; try { F.parseDealLog([['a', 'b'], ['c', 'd']], '24399'); } catch (e) { dhd = e.message; }
check('a sheet without the header is refused, not published empty', /No header row/.test(dhd || ''), true);
check('default deal log: the Lafayette sheet, HONDA -> Honda Lafayette, AUDI -> Audi Lafayette', Object.values(F.DEFAULT_DEAL_LOGS)[0], { HONDA: '24399', AUDI: '21135' });

// ---- v1.4 (12/1): an email that failed to read can be re-read after the cause is fixed ----
{
  const vm = require('vm'); const g = fs.readFileSync(path.join(__dirname, '..', 'tools', 'vauto-gmail-feed', 'Code.gs'), 'utf8');
  const props = { LICENSE_KEY: 'LP-TEST' }, posts = [], alerts = [], tzSet = []; let driveOk = false;
  const vals = [HEAD, row({ 'Dealer Name': 'Community Kia TX', 'Stock #': 'K9', VIN: 'KV9', Vehicle: '2027 Kia K4 LX', Odometer: 3, Age: 2, Price: 21000 })];
  const msg = { getId: () => 'e1', getDate: () => new Date('2026-12-01T09:00:00Z'), getFrom: () => 'vAuto <reports@vauto.com>', getSubject: () => 'Merch',
    getAttachments: () => [{ getName: () => 'Merch w Gap PT AT CG CC NEW-Community Auto Group TX-2026-12-01-0354.xlsx', copyBlob: () => ({ values: vals }) }] };
  const thread = { getMessages: () => [msg], addLabel() {} };
  const files = {}, folder = { getId: () => 'f', getFilesByName: n => { let d = !(n in files); return { hasNext: () => !d, next: () => { d = true; return { getBlob: () => ({ getDataAsString: () => files[n] }), setContent: c => { files[n] = c; } }; } }; }, createFile: (n, c) => { files[n] = c; } };
  let tmp; const ctx = { module: undefined, console,
    GmailApp: { search: () => [thread], getUserLabelByName: () => ({}), createLabel: () => ({}) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => folder }), getFileById: () => ({ setTrashed() {} }) },
    SpreadsheetApp: { openById: () => ({ setSpreadsheetTimeZone: z => { tzSet.push(z); }, getSheets: () => [{ getDataRange: () => ({ getValues: () => tmp.values }) }], getName: () => 'x', getSheetByName: () => null }) },
    MimeType: { GOOGLE_SHEETS: 's', PLAIN_TEXT: 't' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    UrlFetchApp: { fetch: (u, o) => { posts.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => '{}' }; } },
    MailApp: { sendEmail: (t, sub) => alerts.push(sub) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x@y' }), getScriptTimeZone: () => 'America/Chicago' },
    Utilities: { formatDate: d => d.toISOString().slice(0, 10), parseCsv: t => JSON.parse(t), DigestAlgorithm: { MD5: 'md5' }, computeDigest: (a, b) => [...require('crypto').createHash('md5').update(b).digest()], base64Encode: b => Buffer.from(b).toString('base64') },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Logger: { log() {} }, ScriptApp: {} };
  props.DEAL_LOGS = '{}';
  Object.defineProperty(ctx, 'Drive', { get() { if (!driveOk) throw new ReferenceError('Drive is not defined'); return { Files: { create: (m, b) => { tmp = b; return { id: 't' }; }, remove() {} } }; } });
  vm.createContext(ctx); vm.runInContext(g, ctx);
  ctx.run();
  check('a report that fails to read ("Drive is not defined") is remembered as failed, one alert', [JSON.parse(props.SEEN).e1, alerts.filter(a => /could not read/.test(a)).length, posts.filter(p => p.inventory.stores['6190']).length], ['error', 1, 0]);
  ctx.run();
  check('not retried on its own (no alert every 30 minutes)', alerts.filter(a => /could not read/.test(a)).length, 1);
  driveOk = true; ctx.reread(); ctx.run();
  check('after the fix, reread() brings it back and it publishes', [JSON.parse(props.SEEN).e1, posts.some(p => p.inventory.stores['6190'] && p.inventory.stores['6190'].units[0].stock === 'K9')], ['done', true]);
  check('the converted sheet is given the script time zone (a 5:52 PM sale read as 7:52 PM, 12/1)', tzSet.includes('America/Chicago'), true);
  // an email an older version marked done without reading: rereadAll() brings everything back
  props.SEEN = JSON.stringify({ e1: 'done' }); const before = posts.length;
  ctx.run(); check('a done email is not read again by itself', posts.length, before);
  ctx.rereadAll(); ctx.run(); check('rereadAll() reads it again', posts.length > before, true);
}

// ---- American spelling in what Gil reads ----
check('no British spellings in alerts', /\b(colour|grey|favourite|centre|organis|recognis|cancelled|labelled)/i.test(gs), false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
