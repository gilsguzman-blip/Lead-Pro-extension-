#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('visit-log-feed.test.js');

/**
 * visit-log-feed.test.js — tools/visit-log-feed/Code.gs v1.7, the Apps Script that reads the
 * emailed VinSolutions visit log and fills the GROUP BDC month tab (Show, SOLD, Sold Count, Sale
 * Date, Year, Make, Model, Stock #). The rules are the ones applied by hand on 12/14; the cases
 * below are the real situations from that day with made-up customers.
 *
 * What must hold, because a wrong sale on the board costs an agent money:
 *   - only blank cells are filled, so nothing typed on the sheet is overwritten and a second
 *     read of the same report changes nothing;
 *   - a visit belongs to the latest appointment made on or before it (12/5 unsold visit and
 *     12/12 sale for one customer go to their own rows);
 *   - one visit that fits two appointments made the same day is NOT written (one sale, two
 *     agents) unless the name or the Vehicle column settles it;
 *   - Deleted visits write nothing; on-order carry-overs keep "ON ORDER";
 *   - a report from an unknown sender is never read.
 */
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'tools', 'visit-log-feed', 'Code.gs');
const gs = fs.readFileSync(FILE, 'utf8');
const F = require(FILE);

let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}

// ---- the report ----
const VH = ['BD Agent', 'Dealer', 'Sales Rep', 'Lead Type', 'Lead Source', 'Customer', 'Stock Number', 'Year', 'Make', 'Model', 'Visit Created Date', 'Visit Result', 'Daytime Phone', 'Evening Phone', 'Cell Phone'];
const vrow = (customer, date, result, car, phones) => {
  const [stock, year, make, model] = car || ['', '', '', ''];
  const [day, eve, cell] = phones || ['', '', ''];
  return ['', 'Community Honda', 'Rep', 'Walk-in', 'Walk In', customer, stock, year, make, model, date, result, day, eve, cell];
};
check('header found under a blank first line', F.vlHeader([[''], VH]) && F.vlHeader([[''], VH]).row, 1);
check('a vAuto or sold-log sheet is not a visit log', F.isVisitLog([['Dealer Name', 'VIN', 'Stock #']]), false);
check('results ranked', ['Sold Delivered', 'Sold Pending', 'Sold Order', 'Unsold', 'Deleted', ''].map(F.vlRank), [3, 3, 2, 1, 0, 0]);
check('phones: last 10 digits, emails are not phones', [F.vlPhone('(281) 555-0101'), F.vlPhone('1-281-555-0101'), F.vlPhone('a@b.com')], ['2815550101', '2815550101', '']);
check('dates in every form the report uses', [F.vlDate('12/14/2026 10:07 AM'), F.vlDate('2026-12-14'), F.vlDate('Dec 14, 2026'), F.vlDate('12/5', null, 2026)].map(x => x && x.m + '/' + x.d + '/' + x.y),
  ['12/14/2026', '12/14/2026', '12/14/2026', '12/5/2026']);
check('only the allowed senders are searched (opening every vAuto Excel took minutes)', F.vlSearchQuery(['vinsolutions.com', 'reportscheduler@motosnap.com']), 'has:attachment newer_than:7d {from:vinsolutions.com from:reportscheduler@motosnap.com}');
check('month tab name', F.vlTabName({ y: 2027, m: 1, d: 3 }), 'JAN27');
check('senders', [F.vlSenderAllowed('VinSolutions <reportscheduler@motosnap.com>', ['reportscheduler@motosnap.com']), F.vlSenderAllowed('x@evil.example', ['vinsolutions.com'])], [true, false]);

// ---- the month tab ----
const SH = ['AGENT', 'SALES', 'NEW/USED', 'FIRST NAME', 'LAST NAME', 'Cell or Email', 'Appt Made', 'APPT', 'SHOW', 'LP', 'Appt Date', 'Time', 'Vehicle', 'Source', 'SOLD', 'Sold Count', 'Sale Date', 'Year', 'Make', 'Model', 'Stock #'];
const srow = (agent, first, last, phone, made, o) => {
  o = o || {};
  return [agent, 'Rep', 'HN', first, last, phone, made, o.appt === undefined ? 'TRUE' : o.appt, o.show || 'FALSE', 'FALSE', made, '10:00 AM', o.vehicle || 'open', 'Phone Up',
    o.sold || '', o.count || 'FALSE', o.date || '', o.year || '', o.make || '', o.model || '', o.stock || ''];
};
const tab = () => [SH,
  srow('KRISTEN', 'Ann', 'Carry', '281-555-0001', '12/1', { show: 'TRUE', sold: 'SOLD', count: '1', date: 'ON ORDER' }),   // 2: on-order carry-over
  srow('TANIA', 'Bea', 'Unsold', '281-555-0002', '12/3'),                                                                    // 3
  srow('ELSA', 'Cal', 'Buyer', '281-555-0003', '12/3'),                                                                      // 4
  srow('JORDYN', 'Dee', 'Typed', '281-555-0004', '12/3', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', date: '12/4', make: 'HONDA', stock: '#H111' }), // 5
  srow('KIMBERLY', 'Sam', 'Twice', '281-555-0005', '12/5', { show: 'TRUE' }),                                                // 6: 12/5 appointment
  srow('KIMBERLY', 'SAM', 'TWICE', '281-555-0995', '12/12'),                                                                 // 7: 12/12 appointment
  srow('VERONICA', 'Pat/Chris', 'Pair', '281-555-0007', '12/11', { show: 'TRUE', vehicle: 'Cr-v' }),                        // 8 \ one sale,
  srow('TANIA', 'Pat/Chris', 'pair', '281-555-0008', '12/11', { show: 'TRUE', vehicle: 'crv' }),                            // 9 / two agents
  srow('ANAHI', 'Kim', 'Shared', '281-555-0010', '12/7', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', vehicle: 'nissan kicks' }), // 10 \ one phone,
  srow('ANAHI', 'Lakim', 'Shared', '281-555-0010', '12/7', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', vehicle: 'ford edge' }), // 11 / two sales
  srow('MELANIE', 'Ed', 'Gone', '281-555-0012', '12/2'),                                                                     // 12
  srow('PATRICIA', 'Flo', 'Early', '281-555-0013', '12/9'),                                                                  // 13
  srow('NOELIA', 'Gus', 'Noappt', '281-555-0014', '12/2', { appt: 'FALSE' }),                                                // 14
  srow('SAM G.', 'Hal', 'Byname', 'hal@example.com', '12/2'),                                                               // 15
  srow('DAHIZE', 'Ivy', 'Marked', '281-555-0016', '12/2', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', date: '12/3' }),     // 16
];
const visits = F.parseVisits([VH, [],
  vrow('Ann Carry', '12/09/2026 10:00 AM', 'Sold Delivered', ['T900', '2027', 'Toyota', 'Camry'], ['', '', '2815550001']),
  vrow('Bea Unsold', '12/03/2026 11:00 AM', 'Unsold', ['H200', '2026', 'Honda', 'Civic Sedan'], ['2815550002', '', '']),
  vrow('Cal Buyer', '12/04/2026 1:00 PM', 'Sold Delivered', ['TB300A', '2021', 'Jeep', 'Compass'], ['', '', '(281) 555-0003']),
  vrow('Dee Typed', '12/04/2026 1:00 PM', 'Sold Delivered', ['H111', '2026', 'Honda', 'CR-V'], ['', '', '2815550004']),
  vrow('Sam Twice', '12/05/2026 9:00 AM', 'Unsold', ['', '', '', ''], ['', '', '2815550005']),
  vrow('Sam Twice', '12/12/2026 4:00 PM', 'Sold Delivered', ['VH500', '2027', 'Honda', 'Civic Sedan'], ['', '', '2815550005']),
  vrow('Patricia Pair', '12/11/2026 2:00 PM', 'Sold Order', ['VL300', '2027', 'Honda', 'CR-V'], ['2815550007', '', '2815550008']),
  vrow('Kim Shared', '12/07/2026 1:00 PM', 'Sold Delivered', ['TB016', '2019', 'Nissan', 'Kicks'], ['', '', '2815550010']),
  vrow('Lakisha Shared', '12/07/2026 1:00 PM', 'Sold Delivered', ['TG454', '2019', 'Ford', 'Edge'], ['', '', '2815550010']),
  vrow('Ed Gone', '12/02/2026 1:00 PM', 'Deleted', ['P1', '2023', 'Ram', '1500'], ['', '', '2815550012']),
  vrow('Flo Early', '12/08/2026 1:00 PM', 'Sold Delivered', ['P2', '2022', 'Kia', 'Soul'], ['', '', '2815550013']),
  vrow('Gus Noappt', '12/02/2026 1:00 PM', 'Sold Delivered', ['P3', '2022', 'Kia', 'Soul'], ['', '', '2815550014']),
  vrow('Hal Byname', '12/02/2026 1:00 PM', 'Sold Delivered', ['P4', '2024', 'Ford', 'F-150'], ['', '', '9995550000']),
  vrow('Ivy Marked', '12/02/2026 1:00 PM', 'Unsold', ['', '', '', ''], ['', '', '2815550016']),
  vrow('', '12/02/2026 1:00 PM', 'Unsold', null, null),
]);
check('visits parsed (a row with no customer dropped)', visits.length, 14);
const plan = F.planVisits(tab(), visits, { tab: 'DEC26', year: 2026 });
const at = (row) => plan.writes.filter(w => w.row === row).map(w => w.field + '=' + (w.value && w.value.date ? w.value.date.m + '/' + w.value.date.d : w.value));

check('on-order carry-over: ON ORDER kept, nothing counted twice', at(2).filter(x => /^(sold|count|saleDate)=/.test(x)), []);
check('carry-over delivered: the car is filled in', at(2), ['year=2027', 'make=TOYOTA', 'model=CAMRY', 'stock=#T900']);
check('unsold visit: Show checked only', at(3), ['show=true']);
check('sold visit: everything filled', at(4), ['show=true', 'sold=SOLD', 'count=true', 'saleDate=12/4', 'year=2021', 'make=JEEP', 'model=COMPASS', 'stock=#TB300A']);
check('a typed row keeps what was typed, fills only blanks', at(5), ['year=2026', 'model=CR-V']);
check('12/5 unsold visit stays with the 12/5 appointment', at(6), []);
check('12/12 sale goes to the 12/12 appointment (found by name: a different phone)', at(7), ['show=true', 'sold=SOLD', 'count=true', 'saleDate=12/12', 'year=2027', 'make=HONDA', 'model=CIVIC SEDAN', 'stock=#VH500']);
check('...and is listed as a name-only match to check', plan.notes.some(n => /row 7 /.test(n.text)), true);
check('one sale under two agents: nothing written to either', [at(8), at(9)], [[], []]);
check('...and reported to you once', plan.problems.filter(p => /rows 8 .* and 9 /.test(p.text)).length, 1);
check('one phone, two sales: settled by name and by the Vehicle column', [at(10), at(11)],
  [['saleDate=12/7', 'year=2019', 'make=NISSAN', 'model=KICKS', 'stock=#TB016'], ['saleDate=12/7', 'year=2019', 'make=FORD', 'model=EDGE', 'stock=#TG454']]);
check('deleted visit writes nothing', at(12), []);
check('a visit before the appointment was made is not its visit', at(13), []);
check('a row without APPT checked is never matched', at(14), []);
check('email in the contact column: matched by name', at(15)[1], 'sold=SOLD');
check('sheet SOLD but the visit says Unsold: reported, kept', [at(16), plan.problems.some(p => /row 16 .*marked SOLD/.test(p.text))], [[], true]);
check('a different Sale Date or Stock # is reported, never overwritten', plan.problems.some(p => /row 5 .*Sale Date on the sheet is 12\/4/.test(p.text)), false);
const p2 = F.planVisits(tab().map((r, i) => i === 4 ? (r = r.slice(), r[20] = '#H999', r) : r), visits, { tab: 'DEC26', year: 2026 });
check('...Stock # mismatch reported', p2.problems.some(p => /row 5 .*Stock # on the sheet is #H999, the log says #H111/.test(p.text)), true);
check('CHEVY and CHEVROLET are the same make', F.planVisits([SH, srow('A', 'Jo', 'Chev', '281-555-0099', '12/1', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', date: '12/2', make: 'CHEVY', stock: '#C1' })],
  F.parseVisits([VH, vrow('Jo Chev', '12/02/2026', 'Sold Delivered', ['C1', '2020', 'Chevrolet', 'Tahoe'], ['', '', '2815550099'])]), { tab: 'DEC26', year: 2026 }).problems, []);
check('a missing column is named', (() => { try { F.planVisits([SH.slice(0, 15)], [], {}); return 'no error'; } catch (e) { return /SALE DATE/.test(e.message); } })(), true);

// (v1.2) A sale moved by hand to another row stays there: Gil put Salcedo's Civic on his 12/5 row.
{
  const g = tab();
  g[5] = srow('KIMBERLY', 'Sam', 'Twice', '281-555-0005', '12/5', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', date: '12/12', year: '2027', make: 'HONDA', model: 'CIVIC SEDAN', stock: '#VH500' });
  const p3 = F.planVisits(g, visits, { tab: 'DEC26', year: 2026 });
  const at3 = (row) => p3.writes.filter(w => w.row === row).map(w => w.field);
  check('a sale already on another row is not written again', at3(7), ['show']);
  check('...and its own row is not flagged for its earlier unsold visit', p3.problems.some(p => /row 6 .*marked SOLD/.test(p.text)), false);
  g[9] = srow('TANIA', 'Pat/Chris', 'pair', '281-555-0008', '12/11', { show: 'TRUE', vehicle: 'crv', sold: 'SOLD', count: 'TRUE', date: 'ON ORDER', stock: '#VL300' });
  const p4 = F.planVisits(g, visits, { tab: 'DEC26', year: 2026 });
  check('a two-agent tie settled by hand is no longer reported', p4.problems.some(p => /rows 8 .* and 9 /.test(p.text)), false);
  g[3] = srow('ELSA', 'Cal', 'Buyer', '281-555-0003', '12/3', { show: 'TRUE', sold: 'SOLD', count: 'TRUE', date: '12/4', stock: '#VH500' });
  check('one Stock # on two rows is reported', F.planVisits(g, visits, { tab: 'DEC26', year: 2026 }).problems.some(p => /rows 4 and 6 both have Stock #VH500/.test(p.text)), true);
}

// (v1.4, 12/14) Missing appointment details: Appt Made = the day before the visit; NEW/USED =
// store letter (L Lafayette, H Honda, A Audi, T Toyota, K Kia) + N or U, unknown is new.
check('store letters', ['Community Honda Lafayette', 'Community Honda', 'Audi Lafayette', 'Community Toyota', 'Community Kia', 'Other Motors'].map(F.vlStoreLetter), ['L', 'H', 'A', 'T', 'K', '']);
check('new/used: unknown and blank are new', ['Used', 'New', 'Unknown', '', 'Certified', 'CPO'].map(F.vlNewUsed), ['U', 'N', 'N', 'N', 'U', 'U']);
check('the day before, across a month and a year', [F.vlDayBefore({ y: 2026, m: 12, d: 1 }), F.vlDayBefore({ y: 2027, m: 1, d: 1 })], [{ y: 2026, m: 11, d: 30 }, { y: 2026, m: 12, d: 31 }]);
{
  const VH2 = VH.concat(['New/Used']);
  const v2 = (customer, dealer, nu, phone, result) => { const r = vrow(customer, '12/12/2026 2:00 PM', result || 'Unsold', null, ['', '', phone]); r[1] = dealer; return r.concat([nu]); };
  const blank = (agent, first, last, phone, nu, made) => { const r = srow(agent, first, last, phone, made === undefined ? '' : made); r[2] = nu; return r; };
  const g = [SH, blank('ELSA', 'Uma', 'Used', '281-555-0201', ''), blank('ELSA', 'Nia', 'Unknown', '281-555-0202', ''), blank('ELSA', 'Lou', 'Laf', '281-555-0203', 'L'),
    blank('ELSA', 'Typ', 'Ed', '281-555-0204', 'KU', '12/10'), blank('ELSA', 'Aud', 'I', '281-555-0205', '')];
  const vs = F.parseVisits([VH2, v2('Uma Used', 'Community Toyota', 'Used', '2815550201'), v2('Nia Unknown', 'Community Kia', 'Unknown', '2815550202'),
    v2('Lou Laf', 'Community Honda Lafayette', 'New', '2815550203'), v2('Typ Ed', 'Community Toyota', 'New', '2815550204'), v2('Aud I', 'Audi Lafayette', 'Used', '2815550205')]);
  const p5 = F.planVisits(g, vs, { tab: 'DEC26', year: 2026 });
  const w5 = (row) => p5.writes.filter(w => w.row === row && (w.field === 'made' || w.field === 'newUsed')).map(w => w.field + '=' + (w.value.date ? w.value.date.m + '/' + w.value.date.d : w.value));
  check('blank Appt Made: the day before the visit; blank NEW/USED: TU', w5(2), ['made=12/11', 'newUsed=TU']);
  check('Unknown is new (KN)', w5(3), ['made=12/11', 'newUsed=KN']);
  check('only the store letter typed: completed (L -> LN)', w5(4), ['made=12/11', 'newUsed=LN']);
  check('typed Appt Made and NEW/USED are kept', w5(5), []);
  check('Audi used: AU', w5(6), ['made=12/11', 'newUsed=AU']);
  const p6 = F.planVisits(g, F.parseVisits([VH, vrow('Uma Used', '12/12/2026 2:00 PM', 'Unsold', null, ['', '', '2815550201'])]), { tab: 'DEC26', year: 2026 });
  check('no New/Used column in the report: NEW/USED not guessed, and you are told once', [p6.writes.some(w => w.field === 'newUsed'), p6.problems.filter(p => /no New\/Used column/.test(p.text)).length], [false, 1]);
}

// Applying the plan, then planning again: nothing left to do (a re-sent report changes nothing).
const grid = tab();
plan.writes.forEach(w => { grid[w.row - 1][w.col - 1] = w.value && w.value.date ? w.value.date.m + '/' + w.value.date.d : (w.value === true ? 'TRUE' : w.value); });
check('the same report read twice changes nothing the second time', F.planVisits(grid, visits, { tab: 'DEC26', year: 2026 }).writes, []);

// ---- the Apps Script run, with Gmail, Drive and the sheet stood in ----
{
  const vm = require('vm');
  const props = {}, mails = [], files = {}, labels = [];
  let grid2 = tab(), sets = [];
  const sheet = {
    getDataRange: () => ({ getValues: () => grid2.map(r => r.slice()) }),
    getRange: (r, c) => ({ setValue: (v) => { sets.push([r, c, v]); grid2[r - 1][c - 1] = v instanceof Date ? (v.getMonth() + 1) + '/' + v.getDate() : (v === true ? 'TRUE' : v); }, setNumberFormat() {} }),
  };
  const csv = [VH, vrow('Bea Unsold', '12/03/2026 11:00 AM', 'Unsold', null, ['2815550002', '', '']), vrow('Cal Buyer', '12/04/2026 1:00 PM', 'Sold Delivered', ['TB300A', '2021', 'Jeep', 'Compass'], ['', '', '2815550003'])];
  const mk = (id, from, att) => ({ getId: () => id, getDate: () => new Date('2026-12-14T14:00:00Z'), getFrom: () => from, getSubject: () => 'Visit report', getAttachments: () => att });
  const csvAtt = (name, values) => ({ getName: () => name, copyBlob: () => ({ getDataAsString: () => JSON.stringify(values) }) });
  const thread = { msgs: [mk('v1', 'VinSolutions <reportscheduler@motosnap.com>', [csvAtt('Table_2589.csv', csv)]), mk('o1', 'reports@vauto.com', [csvAtt('Merch.csv', [['Dealer Name', 'VIN', 'Stock #']])])],
    getMessages() { return this.msgs; }, addLabel(l) { labels.push(l); } };
  const folder = { getId: () => 'f', getFilesByName: n => { let done = !(n in files); return { hasNext: () => !done, next: () => { done = true; return { getBlob: () => ({ getDataAsString: () => files[n] }), setContent: c => { files[n] = c; } }; } }; },
    createFile: (n, c) => { files[n] = c; } };
  const ctx = {
    module: undefined, console,
    GmailApp: { search: () => [thread], getUserLabelByName: () => 'label', createLabel: () => 'label' },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => folder }) },
    MimeType: { GOOGLE_SHEETS: 'sheets', PLAIN_TEXT: 'text' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    MailApp: { sendEmail: (to, sub, body) => mails.push({ sub, body }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'feed@example.com' }) },
    Utilities: { parseCsv: (t) => JSON.parse(t), formatDate: (d, tz, f) => f === 'yyyy-M-d' ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : d.toISOString() },
    SpreadsheetApp: { ProtectionType: { RANGE: 'r', SHEET: 's' }, openById: () => ({ getSpreadsheetTimeZone: () => 'America/Mexico_City', getName: () => 'GROUP BDC', getSheetByName: (t) => (t === 'DEC26' ? sheet : null) }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Logger: { log() {} }, ScriptApp: {},
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  ctx.dryRun();
  check('dryRun writes nothing and emails nothing', [sets.length, mails.length], [0, 0]);
  check('...but remembers the non-visit email, so the next run does not open it again', JSON.parse(props.VL_SEEN), { o1: 'other' });
  ctx.run();
  check('run fills the tab', sets.map(s => s[0] + ':' + s[1]), ['3:9', '4:9', '4:15', '4:16', '4:17', '4:18', '4:19', '4:20', '4:21']);
  check('the sale date is written at noon (a time zone cannot move it a day)', sets.filter(s => s[1] === 17).map(s => s[2].getHours()), [12]);
  check('one summary email', mails.map(m => m.sub), ['Visit log: 2 rows updated']);
  check('the vAuto email is left alone but remembered', [JSON.parse(props.VL_SEEN).v1, JSON.parse(props.VL_SEEN).o1], ['done', 'other']);
  ctx.run();
  check('nothing read twice', [sets.length, mails.length], [9, 1]);
  ctx.rereadAll(); ctx.run();
  check('rereadAll: the report is read again and changes nothing', [sets.length, mails.length], [9, 1]);
  thread.msgs.push(mk('x1', 'someone@evil.example', [csvAtt('Table_2589.csv', csv)]));
  ctx.run();
  check('unknown sender: not read, one email', [sets.length, mails.map(m => m.sub).pop()], [9, 'Visit log: report from an unrecognized sender']);
  // A problem is emailed once, not every day the month-to-date report repeats it.
  grid2 = tab(); sets = [];
  const pair = [VH, vrow('Patricia Pair', '12/11/2026 2:00 PM', 'Sold Order', ['VL300', '2027', 'Honda', 'CR-V'], ['2815550007', '', '2815550008'])];
  thread.msgs.push(mk('p1', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', pair)]), mk('p2', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', pair)]));
  const before = mails.length; ctx.run();
  check('a problem is emailed once across two reports', mails.slice(before).map(m => /TO CHECK/.test(m.body)), [true]);
  // A month with no tab yet.
  thread.msgs.push(mk('j1', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', [VH, vrow('Bea Unsold', '01/02/2027 11:00 AM', 'Unsold', null, ['2815550002', '', ''])])]));
  ctx.run();
  check('no JAN27 tab yet: said so in the email', /NO TAB FOR: JAN27/.test(mails[mails.length - 1].body), true);
  // A renamed column: one email naming it, nothing written, no crash.
  grid2 = tab().map((r, i) => i === 0 ? r.map(h => (h === 'Sale Date' ? 'Date Sold' : h)) : r); sets = [];
  thread.msgs.push(mk('c1', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', csv)]));
  ctx.run();
  check('a renamed column: nothing written, the email names it', [sets.length, /missing column\(s\): SALE DATE/.test(mails[mails.length - 1].body)], [0, true]);

  // (v1.5) Locked columns: the rest is written, one email, and the report is tried again next run.
  grid2 = tab(); sets = []; let locked = true;
  const realGetRange = sheet.getRange;
  // Like Google: the write is accepted, and the lock is reported when writes are sent (flush).
  let pendingLocked = false;
  let flushes = 0;
  ctx.SpreadsheetApp.flush = () => { flushes++; if (pendingLocked) { pendingLocked = false; throw new Error('You are trying to edit a protected cell or object.'); } };
  // Two locks on O:X, as on DEC26 12/22: one lists this account, the older one does not.
  const prot = (c1, c2, ok) => ({ canEdit: () => ok(), getRange: () => ({ getRow: () => 1, getLastRow: () => 1000, getColumn: () => c1, getLastColumn: () => c2 }) });
  sheet.getProtections = (t) => t === 'r' ? [prot(15, 24, () => true), prot(15, 24, () => !locked), prot(1, 1, () => false)] : [];
  sheet.getRange = (r, c) => { const g = realGetRange(r, c); return { setValue: (v) => { if (locked && c >= 15) { pendingLocked = true; return; } g.setValue(v); }, setNumberFormat() {} }; };
  thread.msgs.push(mk('L1', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', csv)]));
  const m0 = mails.length; ctx.run();
  check('locked columns: no crash, the unlocked Show boxes are written', sets.map(s => s[0] + ':' + s[1]), ['3:9', '4:9']);
  check('...one email naming the locked columns', mails.slice(m0).filter(m => /locked for .*SOLD, Sold Count/.test(m.body)).length, 1);
  check('...and the report is not marked done', JSON.parse(props.VL_SEEN).L1, undefined);
  ctx.run();
  check('...the next run tries again without a second email', mails.length - m0, 1);
  locked = false; ctx.run();
  check('...and goes through once the lock is lifted', [sets.filter(s => s[1] >= 15).length, JSON.parse(props.VL_SEEN).L1], [7, 'done']);
  check('...the flush ran once per run, not once per cell (v1.6 timed out)', flushes, 3);
  // A lock the up-front check cannot see: caught at the flush, no crash, tried again next run.
  grid2 = tab(); sets = []; locked = true; sheet.getProtections = () => [];
  thread.msgs.push(mk('L2', 'reportscheduler@motosnap.com', [csvAtt('Table_2589.csv', csv)]));
  ctx.run();
  check('a lock not listed: no crash, the report is not marked done', JSON.parse(props.VL_SEEN).L2, undefined);
  sheet.getRange = realGetRange;
}

// ---- (v1.8) SALES filled from the report's Sales Rep ----
{
  const g = tab(); g[2][1] = ''; g[3][1] = '**HONDA**'; g[11][1] = '';   // rows 3, 4, 12
  const vv = F.parseVisits([VH,
    ['', 'Community Honda', 'Kevin Aviles', '', '', 'Bea Unsold', '', '', '', '', '12/03/2026 11:00 AM', 'Unsold', '2815550002', '', ''],
    ['', 'Community Honda', 'joe wallace', '', '', 'Cal Buyer', 'TB300A', '2021', 'Jeep', 'Compass', '12/04/2026 1:00 PM', 'Sold Delivered', '2815550003', '', ''],
    ['', 'Community Honda', 'New Hire', '', '', 'Ed Gone', '', '', '', '', '12/02/2026 1:00 PM', 'Unsold', '2815550012', '', '']]);
  const p = F.planVisits(g, vv, { tab: 'DEC26', year: 2026, salesList: ['Kevin Aviles', 'Joe Wallace'] });
  check('SALES: blank or a **STORE** placeholder is filled, spelled as on the dropdown', p.writes.filter(w => w.field === 'sales').map(w => w.row + ':' + w.value), ['3:Kevin Aviles', '4:Joe Wallace']);
  check('...a name not on the dropdown is not written, it is reported', p.problems.filter(x => /not on the Sales dropdown/.test(x.text)).length, 1);
  check('...a salesperson already typed is kept', F.planVisits(tab(), vv, { tab: 'DEC26', year: 2026, salesList: ['Kevin Aviles'] }).writes.filter(w => w.field === 'sales').length, 0);
  check('...no dropdown on the tab: the report name is used as is', F.vlSalesName('Kevin Aviles', null), 'Kevin Aviles');
}

// ---- (v1.9) Lead Source ROI report -> Total Leads ----
{
  const LH = ['Dealer', 'Lead Type', 'Inventory Type', 'Good Leads', 'Sold in Timeframe', 'Appts Set', 'Appts Shown', 'Total Gross'];
  const rep = [[''], LH,
    ['Community Toyota', '', '', 30, 0, 0, 0, 0], ['Community Toyota', 'Internet', '', 24, 0, 0, 0, 0],
    ['Community Toyota', 'Internet', 'New', 10, 0, 0, 0, 0], ['Community Toyota', 'Internet', 'Unknown', 5, 0, 0, 0, 0],
    ['Community Toyota', 'Internet', 'Used', 6, 0, 0, 0, 0], ['Community Toyota', 'Internet', 'Certified', 3, 0, 0, 0, 0],
    ['Community Toyota', 'Phone', '', 6, 0, 0, 0, 0], ['Community Toyota', 'Phone', 'New', 4, 0, 0, 0, 0], ['Community Toyota', 'Phone', 'Unknown', 2, 0, 0, 0, 0],
    ['Community Honda Lafayette', 'Internet', 'New', 20, 0, 0, 0, 0], ['Community Honda Lafayette', 'Internet', 'Unknown', 7, 0, 0, 0, 0],
    ['Community Honda Lafayette', 'Internet', 'Certified', 2, 0, 0, 0, 0], ['Community Honda Lafayette', 'Phone', 'Used', 3, 0, 0, 0, 0],
    ['TOTAL', '', '', 99, 0, 0, 0, 0]];
  check('a lead report is recognized, a visit log is not', [F.isLeadReport(rep), F.isLeadReport([VH])], [true, false]);
  const L = F.parseLeadReport(rep);
  check('Toyota: certified is used, unknown is new, phone is every phone lead, subtotals skipped', L.T, { new: 15, used: 9, phone: 6 });
  check('Lafayette: unknown split in half, the odd one to new', L.L, { new: 24, used: 5, phone: 3 });
  const grid = [['', 'Total Leads'], ['Toyota', ''], ['Toyota New', ''], ['Toyota Used', ''], ['Phone', ''], ['Honda Lafayette', ''], ['Lafayette New', ''], ['Lafayette Used', ''], ['Phone', '']];
  const sets = [];
  const sh = { getRange: (r, c, nr) => nr ? { getValues: () => Array.from({ length: 40 }, (_, i) => grid[i] || ['', '']) } : { setValue: v => { sets.push([r, c, v]); grid[r - 1][1] = v; } }, getProtections: () => [] };
  const ss = { getSheetByName: t => (t === 'DEC26' ? sh : null) };
  const vm = require('vm'), ctx = { module: { exports: {} }, SpreadsheetApp: { ProtectionType: { RANGE: 'r', SHEET: 's' } }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) }, Logger: { log() {} } };
  vm.createContext(ctx); vm.runInContext(gs, ctx);
  ctx.module.exports.applyLeads(ss, 'DEC26', L, false);
  check('written under each store: New, Used, Phone in column AA', sets.map(x => x[0] + ':' + x[1] + '=' + x[2]), ['3:27=15', '4:27=9', '5:27=6', '7:27=24', '8:27=5', '9:27=3']);
  check('the same report again writes nothing', ctx.module.exports.applyLeads(ss, 'DEC26', L, false).log[0], 'DEC26 Total Leads: already up to date');
  // (v1.9.2) One report per store: each fills only its own store.
  const kiaOnly = [LH, ['Community Kia', 'Internet', 'New', 9, 0, 0, 0, 0], ['Community Kia', 'Internet', 'Certified', 2, 0, 0, 0, 0], ['Community Kia', 'Phone', 'New', 4, 0, 0, 0, 0], ['Community Kia', '', '', 15, 0, 0, 0, 0]];
  check('a one-store report gives only that store', JSON.stringify(F.parseLeadReport(kiaOnly)), JSON.stringify({ K: { new: 9, used: 2, phone: 4 } }));
  const noDealer = [['Lead Source ROI - Audi Lafayette'], LH.slice(1), ['Internet', 'Used', 5, 0, 0, 0, 0], ['Phone', 'New', 1, 0, 0, 0, 0]];
  check('no Dealer column: the store is taken from the title', JSON.stringify(F.parseLeadReport(noDealer)), JSON.stringify({ A: { new: 0, used: 5, phone: 1 } }));
  check('no Dealer column, no store anywhere: nothing read', JSON.stringify(F.parseLeadReport(noDealer.slice(1), 'Report-1.xlsx')), '{}');
  check('no JAN27 tab yet: reported, nothing written', ctx.module.exports.applyLeads(ss, 'JAN27', L, false).problems.length, 1);
}

// ---- American spelling in what Gil reads ----
check('no British spellings', /\b(colour|grey|favourite|centre|organis|recognis|cancelled|labelled|apologis)/i.test(gs), false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
