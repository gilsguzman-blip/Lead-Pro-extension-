#!/usr/bin/env node
'use strict';
// (v1.29) Owner, 12/19: "Build it". WHAT THE EXPAND CHIP DID. Extension 9.7.935 sends back once an Expand press whose text did not grow
// 20% or left its question in the middle, and records the outcome as meta.expand (grew, retried:shipped, retried:kept:<why>,
// skipped:<why>). 12/18: all five Expand presses came from 9.7.931, one grew about 8%, and the report had no way to show what Expand did
// on 935. _feedbackMeasures counts the codes, runReport carries them as feedbackData.expand, and the page prints one line beside the
// Shorter line. Placeholder data only.
//
// Usage: node tests/reporter-v129.test.js <reporter.js>
const fs = require('fs'), vm = require('vm');
const FILE = process.argv[2];
if (!FILE) { console.error('usage: reporter-v129.test.js <reporter.js>'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const SRC = fs.readFileSync(FILE, 'utf8');
const box = { console: { log() {}, warn() {}, error() {} }, TextDecoder, JSON, Date, Math, Object, String, Number, Array, RegExp, Intl, Promise, URL, Set, Map };
box.globalThis = box; vm.createContext(box);
vm.runInContext(SRC.replace(/^export default\s*\{/m, 'globalThis.__R = {'), box);
const get = (n) => { try { return vm.runInContext('typeof ' + n + ' === "function" ? ' + n + ' : null', box); } catch (e) { return null; } };
const parse = get('parseLogs'), build = get('buildReport'), measures = get('_feedbackMeasures'), byLead = get('_rejectedByLead');
const START = '        const ratings  = { up:0', END = '      }\n    } else {';
const a = SRC.indexOf(START), b = SRC.indexOf(END);
const aggregate = (a > 0 && b > a) ? vm.runInContext('(function(entries){ let feedbackData=null; const dateLabel="2026-12-18";\n' + SRC.slice(a, b) + '\n return feedbackData; })', box) : null;

const T = (hh, mm, ss) => '2026-12-18T' + String(hh + 6).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss || 0).padStart(2, '0') + '.000Z';   // CST = UTC-6
let n = 0;
const row = (lead, rating, signal, ts, chips, extra) => ({ id: 'gen_t' + (++n), ts, rating, signal, regenCount: /regen/.test(signal) ? 1 : 0, chipCount: (chips || []).length,
  chipsUsed: chips || [], extensionVersion: '9.7.935', user: 'Agent One',
  meta: Object.assign({ store: 'Community ' + ({ '3129134503': 'Honda Lafayette', '3129200363': 'Kia Baytown', '3129202478': 'Toyota Baytown', '3129274445': 'Honda Baytown', '3129375395': 'Kia Baytown' }[lead] || 'Honda Baytown'),
    leadSource: 'Test Source', scenario: 'standard', convState: 'first-touch', agent: 'Rep Name' }, lead ? { autoLeadId: lead, customerId: '4000000001' } : {}, extra || {}) });
const PLAIN = [row('3000000001', 'up', 'implicit_copy', T(9, 0)), row('3000000002', 'up', 'explicit', T(10, 0)), row('3000000003', 'neutral', 'implicit_regen_copy', T(11, 0))];
const EX = [['weak_up', 'grew'], ['weak_up', 'retried:shipped'], ['up', 'retried:shipped'], ['weak_up', 'retried:kept:not-longer'], ['down', 'retried:kept:question-not-last'],
  ['neutral', 'retried:kept:not-longer'], ['down', 'skipped:no-email']]
  .map(([r, c], i) => row('300000003' + i, r, r === 'down' ? 'implicit_chip_no_copy' : 'implicit_chip_copy', T(15, i), ['expand'], { expand: c }));
const SH = [row('3000000040', 'up', 'implicit_chip_copy', T(16, 0), ['shorter'], { shorter: 'cut' })];

console.log(' 1. the Expand outcome (extension 9.7.935):');
const fm = measures ? measures(PLAIN.concat(EX, SH)) : null;
check('counted from meta.expand: presses, grew, retried and shipped, retried and kept (why), skipped, sent', () => fm && fm.expand &&
  [fm.expand.n, fm.expand.grew, fm.expand.shipped, fm.expand.kept, fm.expand.skipped, fm.expand.sent, fm.expand.why.map(w => w.k + ' ' + w.n)],
  [7, 1, 2, 3, 1, 5, ['not-longer 2', 'question-not-last 1']]);
check('...and the Shorter count beside it is its own (one press, not eight)', () => fm && fm.shorter && [fm.shorter.n, fm.shorter.cut], [1, 1]);
check('control: rows from before 9.7.935 carry no code -> no Expand measure', () => measures ? measures(PLAIN.concat(SH)).expand : 'no _feedbackMeasures', null);
check('control: a code longer than 40 characters is cut, not dropped', () => { if (!measures) return 'no _feedbackMeasures';
  const r = measures([row('3000000050', 'up', 'implicit_chip_copy', T(17, 0), ['expand'], { expand: 'retried:kept:' + 'x'.repeat(60) })]).expand; return r && [r.kept, r.why[0].k.length]; }, [1, 27]);

console.log(' 2. runReport carries it, and the page shows it:');
const fd = aggregate ? aggregate(PLAIN.concat(EX, SH)) : null;
check('runReport puts expand on feedbackData beside shorter', () => fd && [fd.expand && fd.expand.n, fd.shorter && fd.shorter.n], [7, 1]);
const T0 = Date.parse('2026-12-18T15:00:00.000Z');
const E = [0, 1].map(i => ({ EventTimestampMs: T0 + i * 1000, WallTimeMs: 4000, Outcome: 'ok', Event: { Request: { URL: 'https://proxy.example.invalid/generate', Method: 'POST' } },
  Logs: [`[dddddddd-0000-4000-8000-00000000000${i}] START tokens=3000 effort=none cacheKey=lp_draft contract=draft ext=9.7.935`, `[dddddddd-0000-4000-8000-00000000000${i}] PRIMARY OK gpt-6-luna 3900ms`,
    `[dddddddd-0000-4000-8000-00000000000${i}] FINAL total=3950ms regenerated=false flagged=false classifyFailed=false`].map(m => ({ Message: [m], TimestampMs: T0 + i * 1000 })) }));
const reqs = parse ? parse(E) : [];
const page = (f) => (build && f) ? build(reqs, '2026-12-18', f, null, null).html.replace(/\n\s*/g, ' ') : '';
const html = page(fd);
check('the Expand line under Top Chips Used, after the Shorter line', () => {
  const i = html.indexOf('Shorter (9.7.920+)'), j = html.indexOf('Expand (9.7.935+)');
  return [/Expand \(9\.7\.935\+\): 7 presses &middot; grew 20%\+ on the first try: 1 &middot; retried and the longer text shipped: 2 &middot; retried, first text kept: 3 \(not-longer 2, question-not-last 1\) &middot; skipped: 1 &middot; sent: 5<\/div>/.test(html), i > 0 && j > i]; }, [true, true]);
check('one press reads "1 press"', () => /Expand \(9\.7\.935\+\): 1 press &middot;/.test(page(aggregate ? aggregate(PLAIN.concat(EX.slice(0, 1))) : null)), true);
check('control: a v1.28 feedbackData (no expand) renders no Expand line, and the Shorter line is unchanged', () => {
  const h0 = page(fd ? Object.assign({}, fd, { expand: undefined }) : null);
  return [/Expand \(9\.7\.935/.test(h0), /Shorter \(9\.7\.920\+\): 1 press &middot; cut 15%\+ on the first try: 1/.test(h0)]; }, [false, true]);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
