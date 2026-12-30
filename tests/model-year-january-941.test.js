#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('model-year-january-941.test.js');
// (v9.7.941) A NEW 2026 IS NOT A PRIOR MODEL YEAR ON JANUARY 1. Owner, 12/23: "Build 9.7.941".
// Found while running the whole list on January dates for 9.7.940: the main prompt compared a lead's model year with the calendar year, so
// at midnight on New Year's Day every 2026 lead with no confirmed unit would have been given the prior-model-year note ("DROP the year 2026
// entirely") in place of what the store has in stock, with the lot full of new 2026s. One rule now, _lpPriorModelYear: two or more years
// behind the calendar. The lane a lead shops in (937) reads the same one.
// Executes the shipped _lpPriorModelYear, _lpLeadLane, buildUserPrompt and _lpWhatWeHave with the clock set. Placeholder data only.
//
// Usage: node tests/model-year-january-941.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: model-year-january-941.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g.slice(0, 700)); } }

const CT = (y, m, d) => Date.UTC(y, m - 1, d, 16, 0);   // 10:00 AM Central (11:00 AM in July)
const DEC = CT(2026, 12, 30), JAN1 = CT(2027, 1, 1), JAN = CT(2027, 1, 6), JUL = CT(2027, 7, 1), Y28 = CT(2028, 1, 4);
const U = (stock, y, trim, color, cond, price) => ({ stock, vin: '', vehicle: y + ' Honda Pilot ' + trim, year: y, make: 'Honda', model: 'Pilot ' + trim, condition: cond, certified: false,
  class: 'SUV', body: '4D Sport Utility', color, odometer: cond === 'new' ? 5 : 21000, daysOnLot: 10, price });
const LOT = [U('H0001', '2026', 'EX-L', 'Sonic Gray Pearl', 'new', 45000), U('H0002', '2026', 'Touring', 'Platinum White Pearl', 'new', 51000), U('H0003', '2027', 'Touring', 'Crystal Black Pearl', 'new', 52500),
  U('H0004', '2023', 'Touring', 'Modern Steel Metallic', 'used', 36000), U('H0005', '2026', 'EX-L', 'Radiant Red Metallic', 'used', 41000)];
const ONLY27 = LOT.filter(u => u.year !== '2026');

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.console.log = () => {}; sb.console.warn = () => {}; sb.__NOW = DEC;
  const run = (e) => vm.runInContext(e, sb);
  run('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__NOW).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__NOW); } FD.now = function(){ return globalThis.__NOW; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  // the INVENTORY section of the main prompt for one lead, on one date
  const inv = (ms, veh, cond, x) => {
    x = x || {}; sb.__NOW = ms;
    const c = new Date(ms), day = String(c.getUTCMonth() + 1).padStart(2, '0') + '/' + String(c.getUTCDate()).padStart(2, '0') + '/' + c.getUTCFullYear();
    const said = x.said === undefined ? 'Do you have it in stock?' : x.said;
    const h = (said ? '[' + day + ' 8:50 AM] [CUSTOMER] Inbound Text Message\n  ' + said + '\n[' + day + ' 8:30 AM] [AGENT] Outbound Text Message\n  Test, thanks for reaching out about the Pilot.\n' : '') + '[' + day + ' 8:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n';
    const d = Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: veh, condition: cond, stockNum: '', vin: '', dealerId: '24399', store: 'Community Honda Lafayette',
      leadSource: 'Thirdparty Honda -', convState: said ? 'active-follow-up' : 'first-touch', leadAgeDays: 0, hasOutbound: !!said, hasCustomerReply: !!said, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com',
      customerZip: '12345', lastInboundMsg: said, relationshipSignals: { unansweredQuestions: [], lastInboundAgeDays: 0 }, history: h, conversationBrief: h, context: h, autoLeadId: 'TEST941' }, x.lead || {});
    run('_lpValueFactCache')['24399'] = x.lot === null ? undefined : { inv: { units: x.lot || LOT }, vf: { incentives: [] }, fetchedAt: ms - 5000, invSettledAt: ms - 1000, _settled: true };
    sb.__L = d; run('activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L; window._lpGrabStartedAt = 0;'); sb.populateFromData(d);
    const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
    const i = p.indexOf('INVENTORY: '); if (i < 0) return '(no INVENTORY section)';
    const e = p.slice(i).search(/\n(?!- |  )/); return e < 0 ? p.slice(i) : p.slice(i, i + e);
  };
  const prior = (t) => /prior model year/i.test(t);

  console.log(' 1. the rule:');
  check('on 12/30/2026: a 2024 is a prior model year; a 2025, a 2026 and a 2027 are not', () => { sb.__NOW = DEC; const P = run('_lpPriorModelYear'); return ['2023', '2024', '2025', '2026', '2027'].map(P); }, [true, true, false, false, false]);
  check('on 1/1/2027: a 2025 is; a 2026, a 2027 and a 2028 are not', () => { sb.__NOW = JAN1; const P = run('_lpPriorModelYear'); return ['2024', '2025', '2026', '2027', '2028'].map(P); }, [true, true, false, false, false]);
  check('a 2026 on the first of every month of 2027: never; on 1/4/2028: yes, and a 2027 is not', () => { const P = run('_lpPriorModelYear'), r = [];
    for (let m = 1; m <= 12; m++) { sb.__NOW = CT(2027, m, 1); r.push(P(2026)); } sb.__NOW = Y28; return [r.some(Boolean), P(2026), P(2027)]; }, [false, true, false]);
  check('no year, or one that cannot be read, is not a prior year', () => { const P = run('_lpPriorModelYear'); return [0, '', null, undefined, 'Pilot'].map(P); }, [false, false, false, false, false]);
  check('the lane reads the same rule: a 2025 with no condition shops pre-owned from 1/1/2027, a 2026 does not say', () => { const L = run('_lpLeadLane'), at = (ms) => { sb.__NOW = ms; return ['2024 Honda Pilot', '2025 Honda Pilot', '2026 Honda Pilot'].map(v => L({ vehicle: v })); };
    return [at(DEC), at(JAN1)]; }, [['pre', '', ''], ['pre', 'pre', '']]);

  console.log(' 2. a 2026 lead reads the same on 12/30, 1/1, 1/6 and 7/1:');
  const shapes = [
    ['new, asks if we have it, one here', '2026 Honda Pilot Touring', 'New', {}, /The 2026 Pilot Touring: IN STOCK -- 2026 Pilot Touring \(Platinum White Pearl\)\./],
    ['new, a first reach-out (the lead is the question)', '2026 Honda Pilot Touring', 'New', { said: '' }, /The 2026 Pilot Touring: IN STOCK/],
    ['new, a color asked about', '2026 Honda Pilot Touring', 'New', { said: 'Do you have one in white?' }, /The 2026 Pilot Touring in white: IN STOCK/],
    ['new, only the 2027s are left', '2026 Honda Pilot Touring', 'New', { lot: ONLY27 }, /We have the 2027 Pilot Touring available: 2027 Pilot Touring \(Crystal Black Pearl\)\./],
    ['pre-owned, one here', '2026 Honda Pilot EX-L', 'Used', {}, /The 2026 Pilot EX-L: IN STOCK -- 2026 Pilot EX-L \(Radiant Red Metallic\)\.|The Pilot EX-L: IN STOCK -- 2026 Pilot EX-L \(Radiant Red Metallic\)\./],
    ['no condition on the lead', '2026 Honda Pilot', '', {}, /they named a 2026; only a unit listed as a 2026 is one\./],
    ['inventory not loaded', '2026 Honda Pilot Touring', 'New', { lot: null }, /No specific unit confirmed \(no stock number or VIN\)\. The customer asked about 2026 Honda Pilot Touring/],
    ['a VIN and no stock number', '2026 Honda Pilot Elite', 'New', { lead: { vin: 'TESTVIN0000000001' } }, /VIN-ONLY HANDLING/],
    ['a stock number the lot does not hold', '2026 Honda Pilot Elite', 'New', { lead: { stockNum: 'H0099' } }, /A stock number is on the lead, but today's live inventory feed does not show that unit/],
    ['...and we have others of that trim (v9.7.949)', '2026 Honda Pilot Touring', 'New', { lead: { stockNum: 'H0099' } }, /The 2026 Pilot Touring: IN STOCK -- 2026 Pilot Touring \(Platinum White Pearl\)\./]];
  for (const [name, v, c, x, rx] of shapes)
    check(name, () => { const a = [DEC, JAN1, JAN, JUL].map(ms => inv(ms, v, c, x)); return [rx.test(a[0]), a.every(t => t === a[0]), a.some(prior)]; }, [true, true, false]);

  console.log(' 3. an older one still gets the prior-model-year note:');
  check('a 2024 on 12/30 and on 1/6: drop the year', () => [DEC, JAN].map(ms => /a 2024 Honda Pilot Touring, which is a prior model year\. RULES: \(1\) Reference the MODEL ONLY/.test(inv(ms, '2024 Honda Pilot Touring', 'Used', {}))), [true, true]);
  check('a 2025 from 1/1/2027, and a 2026 from 1/1/2028', () => [inv(JAN1, '2025 Honda Pilot Touring', 'New', {}), inv(Y28, '2026 Honda Pilot Touring', 'New', {})].map(prior), [true, true]);
  check('a new 2025 through 12/31/2026: what we have, the 2026 of that trim, and nothing about a year it is not', () => { const t = inv(DEC, '2025 Honda Pilot Touring', 'New', {}); return [/We have the 2026 Pilot Touring available/.test(t), prior(t)]; }, [true, false]);
  check('a 2024 with a VIN and no stock number keeps both warnings', () => { const t = inv(JAN, '2024 Honda Pilot Touring', 'Used', { lead: { vin: 'TESTVIN0000000001' } }); return [prior(t), /VIN-ONLY HANDLING/.test(t)]; }, [true, true]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
