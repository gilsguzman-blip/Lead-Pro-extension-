#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('inbound-turns-912.test.js');
// (v9.7.912) A TEXT-THREAD LOG IS NOT THE CUSTOMER'S MESSAGE. Toyota Baytown lead 3127580071 (Fullpath, 12/9): the inbound text note
// held the whole exchange, one turn per ISO timestamp -- our automated "Some exciting Toyota inventory", their "looking for a 2026 black
// leather seats for Toyota RAV4 hybrid", and our automated "I found a 2026 RAV4 Hybrid Limited in Storm Cloud with a black interior".
// The inventory answer took the bot's "Limited" as the trim and its "black interior" as a black paint: "the 2026 RAV4 Limited hybrid
// in black: NONE in stock". Owner, 12/9: "Customer only suggested wanting black leather interior." And the interior they want now
// starts the inventory answer, with the units that have it first.
// Executes _lpTimestampedTurns, populateFromData and _lpWhatWeHave. Placeholder data only.
//
// Usage: node tests/inbound-turns-912.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: inbound-turns-912.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const LOG = '2026-12-08T22:35:33.0000000+00:00 outgoing [Automated]: Hi Test, it’s Ella. Some exciting Toyota inventory here at Community Toyota. Browse: https://example.com/s/aa Reply STOP to opt out. '
  + '2026-12-09T00:18:02.0000000+00:00 incoming: looking for a 2026 black leather seats for Toyota RAV4 hybrid '
  + '2026-12-09T00:18:14.0000000+00:00 outgoing [Automated]: I found a 2026 RAV4 Hybrid Limited in Storm Cloud with a black interior. Check details here: https://example.com/s/bb';
const NOW = new Date(2026, 11, 9, 11, 0).getTime();
let n = 0;
const U = (trim, color, interior) => ({ stock: 'TEST' + (++n) + 'R', stockNum: 'TEST' + n + 'R', vin: '', vehicle: '2026 Toyota RAV4 ' + trim, year: 2026, make: 'Toyota', model: 'RAV4 ' + trim,
  condition: 'new', certified: false, class: 'SUV', color, interior, drive: 'AWD', odometer: 5, daysOnLot: 10, price: 40000 });
const INV = [U('Limited', 'Pearl', 'Black'), U('Limited', 'Cloud', 'Black'), U('XSE', 'Midnight Black Metallic', 'Black'), U('LE', 'Midnight Black Metallic', 'Gray'), U('Woodland', 'Cloud', 'Black')];
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Toyota RAV4', condition: 'New', dealerId: '6189', store: 'Community Toyota Baytown',
  leadSource: 'FullPath', convState: 'first-touch', leadAgeDays: 0, totalNoteCount: 3, relationshipSignals: { unansweredQuestions: [] }, history: '', conversationBrief: '', context: '',
  lastInboundMsg: LOG }, x || {});

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  run('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  sb.__U = INV; run('_lpValueFactCache["6189"] = { inv: { units: globalThis.__U, generated: new Date().toISOString() }, fetchedAt: Date.now(), invSettledAt: Date.now() };');
  const pfd = (x) => quiet(() => { const d = LEAD(x); run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(d); return d; });

  console.log(' 1. the customer\'s turns of a timestamped text log, never ours:');
  check('lead 3127580071: their one turn kept, our two automated ones dropped, links and "Reply STOP" gone', () => { const r = fn('_lpTimestampedTurns')(LOG); return [r.theirs, r.kept, r.dropped]; },
    ['looking for a 2026 black leather seats for Toyota RAV4 hybrid', 1, 2]);
  check('populateFromData reads it as their message (the log is kept aside)', () => { const d = pfd(); return [d.lastInboundMsg, d._lpInboundRaw === LOG]; },
    ['looking for a 2026 black leather seats for Toyota RAV4 hybrid', true]);
  check('control: an ordinary message is left as it is; a log with no turn of theirs leaves nothing of ours', () =>
    [pfd({ lastInboundMsg: 'Is the RAV4 still available?' }).lastInboundMsg, pfd({ lastInboundMsg: '2026-12-08T22:35:33Z outgoing [Automated]: Some exciting inventory here.' }).lastInboundMsg],
    ['Is the RAV4 still available?', '']);

  console.log(' 2. the inventory answer: the RAV4 hybrid with a black interior, not "the Limited in black":');
  const w = () => { const d = pfd(); return quiet(() => fn('_lpWhatWeHave')(d)); };
  check('"They asked about the 2026 RAV4 with a black interior" -- no Limited, no black paint (it said "the 2026 RAV4 Limited hybrid in black: NONE")', () => {
    const t = (w() || {}).text || ''; return [/They asked about the 2026 RAV4 with a black interior\./.test(t), /Limited hybrid in black|in black: NONE/.test(t)]; }, [true, false]);
  check('IN STOCK lists the units with a black interior, across trims and paints; the gray-interior LE is left off', () => {
    const t = (w() || {}).text || ''; return [/IN STOCK -- [^\n]*Limited \(Pearl, Black interior[^\n]*Woodland \(Cloud, Black interior/.test(t) || /IN STOCK -- [^\n]*Woodland[^\n]*Limited \(Pearl, Black interior/.test(t), /LE \(Midnight Black Metallic, Gray interior/.test(t)]; }, [true, false]);
  check('control: a paint and an interior together still read as before ("a red one with black interior" -> red is the paint)', () =>
    /They asked about the 2026 RAV4 in red\./.test(((quiet(() => fn('_lpWhatWeHave')(pfd({ lastInboundMsg: 'Do you have a red one with black interior?' }))) || {}).text) || ''), true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
