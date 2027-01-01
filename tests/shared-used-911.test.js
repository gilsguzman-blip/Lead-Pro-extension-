#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('shared-used-911.test.js');
// (v9.7.911) THE BAYTOWN STORES SHARE THEIR PRE-OWNED INVENTORY. Kia Baytown lead 3125073179 (12/9): "We want a jeep wrangler", and
// our 12/7 call note says she was "more interested in the red wrangler then the Telluride". Kia Baytown's own feed had no Jeep, so the
// off-franchise block said "we CANNOT sell ... We have NO Jeep units", and the draft said "we're a Kia store and don't sell Jeep
// Wranglers" -- while Toyota Baytown held two used Wranglers, one Flame Red. Owner, 12/9: "used inventory is shared"; Audi and Honda
// Lafayette "do not share inventory"; never "at our sister store" -- "We just need to acknowledge we have that option to the customer."
// Executes _lpSharedUsedUnits and populateFromData with stubbed feeds. Placeholder names and stock numbers only.
//
// Usage: node tests/shared-used-911.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: shared-used-911.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const U = (y, make, model, color, stock, cond) => ({ stock, stockNum: stock, vehicle: y + ' ' + make + ' ' + model, year: y, make, model, color, condition: cond || 'used' });
const KIA = [U(2027, 'Kia', 'Telluride EX', 'Wolf Gray', 'TEST001K', 'new')];
const TOYOTA = [U(2017, 'Jeep', 'Wrangler Unlimited Sport', 'Granite Crystal Metallic Clearcoat', 'TEST001T'), U(2009, 'Jeep', 'Wrangler Unlimited X', 'Flame Red Clearcoat', 'TEST002T'),
  U(2026, 'Toyota', 'Tacoma SR5', 'Ice Cap', 'TEST003T', 'new')];
const HONDA = [U(2022, 'Jeep', 'Compass Latitude Lux', 'Bright White Clearcoat', 'TEST001H')];
const AUDI = [U(2026, 'Jeep', 'Wrangler Rubicon', 'Bright White Clearcoat', 'TEST001A')];
const E = (date, time, tag, title, body) => '[' + date + ' ' + time + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const HIST = E('12/09/2026', '9:32 AM', 'CUSTOMER', 'Inbound Text Message', 'Can we do financing over the phone and start the process. We want a jeep wrangler')
  + E('12/07/2026', '4:12 PM', 'AGENT', 'Outbound phone call (Contacted)', 'By: Agent Name said they were also more interested in the red wrangler then the Telluride');
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', phone: '(555) 010-0199', vehicle: '2027 Kia Telluride', condition: 'New',
  dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Kia Digital - 3rd Party Lead', convState: 'active-follow-up', leadAgeDays: 7, hasOutbound: true,
  hasCustomerReply: true, totalNoteCount: 30, relationshipSignals: {}, history: HIST, conversationBrief: HIST, context: '',
  lastInboundMsg: 'Can we do financing over the phone and start the process. We want a jeep wrangler' }, x || {});

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const setInv = (id, units) => { sb.__u = units; run('_lpValueFactCache["' + id + '"] = { inv: { units: globalThis.__u } };'); };
  setInv('6190', KIA); setInv('6189', TOYOTA); setInv('6191', HONDA); setInv('21135', AUDI); setInv('24399', []);
  const ctx = (x) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(LEAD(x)); return String(run('leadContext')); });
  const blk = (c) => (c.match(/^.*(?:OFF-FRANCHISE REQUEST|PRE-OWNED JEEP).*$/m) || ['(no block)'])[0];

  console.log(' 1. the Baytown stores\' used units of the make:');
  check('a Kia Baytown lead: Toyota Baytown\'s two used Wranglers and Honda Baytown\'s used Compass; never a new unit', () =>
    quiet(() => run('_lpSharedUsedUnits')('jeep', '6190', null)).map(u => u.stock).sort(), ['TEST001H', 'TEST001T', 'TEST002T']);
  check('control: Honda Lafayette shares with no one (Audi Lafayette\'s used Wrangler is not offered)', () => quiet(() => run('_lpSharedUsedUnits')('jeep', '24399', null)).length, 0);

  console.log(' 2. lead 3125073179: the Wranglers are the angle, not "we don\'t sell Jeeps":');
  const c = blk(ctx());
  check('"PRE-OWNED JEEP WRANGLER IN STOCK -- THIS IS THE ANGLE", the red one first (the call note says "the red wrangler")', () =>
    [/^🚗 PRE-OWNED JEEP WRANGLER IN STOCK — THIS IS THE ANGLE/.test(c), /We hold 2 pre-owned Jeep Wranglers right now: 2009 Jeep Wrangler Unlimited X in Flame Red Clearcoat \(shared pre-owned inventory\); 2017 Jeep Wrangler Unlimited Sport/.test(c)], [true, true]);
  check('never which store, never its stock number, never "here"; the salesperson arranges seeing it', () =>
    [/Toyota|sister store/i.test(c), /TEST00[12]T/.test(c), /never which store it is at or where it sits, never that it is "here", on our lot or ready to see today, and never the words "shared inventory"\. The salesperson will arrange seeing it\./.test(c)], [false, false, true]);
  check('no "We have NO Jeep units" and no "we CANNOT sell"', () => [/We have NO Jeep units/.test(c), /we CANNOT sell/.test(c)], [false, false]);
  check('control: they ask for a NEW Jeep -> still straight that a Kia store cannot get one new, with the used ones offered', () =>
    /If they want it new, be straight that this is a Kia store and cannot get a new Jeep/.test(blk(ctx({ lastInboundMsg: 'We want a new jeep wrangler' }))), true);
  check('control: a Honda Lafayette lead asking for a Jeep -> the original block (no sharing in Lafayette)', () => {
    const t = blk(ctx({ dealerId: '24399', store: 'Community Honda Lafayette', vehicle: '2026 Honda Pilot' })); return [/OFF-FRANCHISE REQUEST/.test(t), /We have NO Jeep units/.test(t), /PRE-OWNED JEEP/.test(t)]; }, [true, true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
