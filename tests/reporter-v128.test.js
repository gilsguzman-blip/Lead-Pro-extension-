#!/usr/bin/env node
'use strict';
// (v1.28) Owner, 12/12: "Build 920 with both". The reporter's half: A REJECTED DRAFT IS COUNTED, AND SO IS WHAT HAPPENED TO ITS LEAD.
// 12/12: "Rejected Sessions (10)" was one agent pressing chips on five leads, and every one of the five was sent within a minute of its
// last chip. _rejectedByLead groups the day's rejected drafts by lead and says how each lead ended; runReport carries it as
// feedbackData.downLeads; the page heads the section "10 drafts on 5 leads, all 5 sent later" over one row per lead and keeps the
// per-draft table folded beneath. Also the Shorter line (extension 9.7.920's meta.shorter). The chip chains are 12/12's own, by lead
// id and time; every other value is a placeholder.
//
// Usage: node tests/reporter-v128.test.js <reporter.js>
const fs = require('fs'), vm = require('vm');
const FILE = process.argv[2];
if (!FILE) { console.error('usage: reporter-v128.test.js <reporter.js>'); process.exit(2); }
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
const aggregate = (a > 0 && b > a) ? vm.runInContext('(function(entries){ let feedbackData=null; const dateLabel="2026-12-12";\n' + SRC.slice(a, b) + '\n return feedbackData; })', box) : null;

const T = (hh, mm, ss) => '2026-12-12T' + String(hh + 6).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss || 0).padStart(2, '0') + '.000Z';   // CST = UTC-6
let n = 0;
const row = (lead, rating, signal, ts, chips, extra) => ({ id: 'gen_t' + (++n), ts, rating, signal, regenCount: /regen/.test(signal) ? 1 : 0, chipCount: (chips || []).length,
  chipsUsed: chips || [], extensionVersion: '9.7.920', user: 'Agent One',
  meta: Object.assign({ store: 'Community ' + ({ '3129134503': 'Honda Lafayette', '3129200363': 'Kia Baytown', '3129202478': 'Toyota Baytown', '3129274445': 'Honda Baytown', '3129375395': 'Kia Baytown' }[lead] || 'Honda Baytown'),
    leadSource: 'Test Source', scenario: 'standard', convState: 'first-touch', agent: 'Rep Name' }, lead ? { autoLeadId: lead, customerId: '4000000001' } : {}, extra || {}) });
const DAY = [   // 12/12, as the export has it
  row('3129134503', 'down', 'implicit_chip_no_copy', T(8, 10, 12), ['lead-distance']),
  row('3129134503', 'down', 'implicit_chip_no_copy', T(8, 10, 17), ['add-appt']),
  row('3129134503', 'down', 'implicit_chip_no_copy', T(8, 10, 29), ['add-appt']),
  row('3129134503', 'down', 'implicit_chip_no_copy', T(8, 10, 36), ['no-appt']),
  row('3129134503', 'weak_up', 'implicit_chip_copy', T(8, 10, 50), ['add-appt']),
  row('3129200363', 'down', 'implicit_chip_no_copy', T(8, 12, 3), ['shorter']),
  row('3129200363', 'down', 'implicit_chip_no_copy', T(8, 12, 7), ['shorter']),
  row('3129200363', 'down', 'implicit_chip_no_copy', T(8, 12, 17), ['add-appt']),
  row('3129200363', 'weak_up', 'implicit_chip_copy', T(8, 12, 31), ['add-appt']),
  row('3129202478', 'down', 'implicit_chip_no_copy', T(8, 13, 49), ['shorter']),
  row('3129202478', 'weak_up', 'implicit_chip_copy', T(8, 14, 7), ['add-appt']),
  row('3129274445', 'down', 'implicit_chip_no_copy', T(10, 5, 9), ['add-appt']),
  row('3129274445', 'weak_up', 'implicit_chip_copy', T(10, 5, 34), ['shorter']),
  row('3129375395', 'down', 'implicit_chip_no_copy', T(14, 42, 43), ['add-appt']),
  row('3129375395', 'weak_up', 'implicit_chip_copy', T(14, 42, 56), ['shorter']),
  row('3000000009', 'up', 'implicit_copy', T(9, 0)),
  row('3000000008', 'up', 'explicit', T(11, 0))
];
const MORE = [   // controls: sent before and abandoned after; an explicit 👎 never followed up; a rejected row with no lead id
  row('3000000010', 'up', 'implicit_copy', T(9, 0)),
  row('3000000010', 'down', 'implicit_regen_no_copy', T(9, 30)),
  row('3000000011', 'down', 'explicit', T(11, 0)),
  row('', 'down', 'implicit_regen_no_copy', T(12, 0))
];

console.log(' 1. rejected drafts, by lead:');
const g1 = byLead ? byLead(DAY) : null;
check('12/12: 10 rejected drafts on 5 leads, and all 5 leads were sent later', () => g1 && [g1.drafts, g1.leads, g1.sent], [10, 5, 5]);
check('per lead, in time order: the drafts left unsent, and the chips in the order they were pressed', () => g1 && g1.rows.map(r => [r.lead, r.drafts, r.chips.join(' > ')]), [
  ['3129134503', 4, 'lead-distance > add-appt > add-appt > no-appt'], ['3129200363', 3, 'shorter > shorter > add-appt'], ['3129202478', 1, 'shorter'],
  ['3129274445', 1, 'add-appt'], ['3129375395', 1, 'add-appt']]);
check('how each ended: the session that was sent, and the chip it carried', () => g1 && g1.rows.map(r => r.sent && [r.sent.ts, r.sent.chips.join('+')]), [
  [T(8, 10, 50), 'add-appt'], [T(8, 12, 31), 'add-appt'], [T(8, 14, 7), 'add-appt'], [T(10, 5, 34), 'shorter'], [T(14, 42, 56), 'shorter']]);
const g2 = byLead ? byLead(DAY.concat(MORE)) : null;
check('a lead sent BEFORE its rejected draft, an explicit 👎 left there, and a row with no lead id: not sent', () => g2 && [g2.drafts, g2.leads, g2.sent,
  g2.rows.filter(r => !r.sent).map(r => [r.lead || '(none)', r.explicit])], [13, 8, 5, [['3000000010', 0], ['3000000011', 1], ['(none)', 0]]]);
check('control: a day with no rejected draft has no groups', () => byLead ? [byLead(DAY.filter(r => r.rating !== 'down')).leads] : 'no _rejectedByLead', [0]);

console.log(' 2. the Shorter outcome (extension 9.7.920):');
const SH = [['up', 'cut'], ['up', 'retried:shipped'], ['weak_up', 'retried:kept:dropped-time'], ['down', 'retried:kept:not-shorter'], ['neutral', 'skipped:other-lead']]
  .map(([r, c], i) => row('300000002' + i, r, r === 'down' ? 'implicit_chip_no_copy' : 'implicit_chip_copy', T(13, i), ['shorter'], { shorter: c }));
const fm = measures ? measures(DAY.concat(SH)) : null;
check('counted from meta.shorter: presses, cut, retried and shipped, retried and kept (why), skipped, sent', () => fm && fm.shorter &&
  [fm.shorter.n, fm.shorter.cut, fm.shorter.shipped, fm.shorter.kept, fm.shorter.skipped, fm.shorter.sent, fm.shorter.why.map(w => w.k + ' ' + w.n)],
  [5, 1, 1, 2, 1, 4, ['dropped-time 1', 'not-shorter 1']]);
check('control: rows from before 9.7.920 carry no code -> no Shorter line', () => measures ? measures(DAY).shorter : 'no _feedbackMeasures', null);

console.log(' 3. runReport carries both, and the page shows them:');
const fd = aggregate ? aggregate(DAY.concat(SH)) : null;
check('runReport puts downLeads and shorter on feedbackData, and every rejected draft is still counted', () => fd && [fd.downLeads && [fd.downLeads.drafts, fd.downLeads.leads, fd.downLeads.sent],
  fd.downSessions.length, fd.shorter && fd.shorter.n], [[11, 6, 5], 11, 5]);
const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const E = [0, 1].map(i => ({ EventTimestampMs: T0 + i * 1000, WallTimeMs: 4000, Outcome: 'ok', Event: { Request: { URL: 'https://proxy.example.invalid/generate', Method: 'POST' } },
  Logs: [`[cccccccc-0000-4000-8000-00000000000${i}] START tokens=3000 effort=none cacheKey=lp_draft contract=draft ext=9.7.920`, `[cccccccc-0000-4000-8000-00000000000${i}] PRIMARY OK gpt-6-luna 3900ms`,
    `[cccccccc-0000-4000-8000-00000000000${i}] FINAL total=3950ms regenerated=false flagged=false classifyFailed=false`].map(m => ({ Message: [m], TimestampMs: T0 + i * 1000 })) }));
const reqs = parse ? parse(E) : [];
const fdDay = aggregate ? aggregate(DAY) : null;
const page = (f) => (build && f) ? build(reqs, '2026-12-12', f, null, null).html.replace(/\n\s*/g, ' ') : '';
const html = page(fdDay);
check('the heading: "Rejected Sessions (10) · 10 drafts on 5 leads, all 5 sent later"', () =>
  /Rejected Sessions \(10\)<span[^>]*> &middot; 10 drafts on 5 leads, <span[^>]*>all 5 sent later<\/span><\/span>/.test(html), true);
check('one row per lead: when, the drafts left, the chips in order, how it ended, a link to the lead', () => {
  const t = (html.split('Chips / regens, in order')[1] || '').split('</table>')[0];
  return [(t.match(/<tr>/g) || []).length,   // the split starts after the header row
    /<td[^>]*>08:10<\/td>\s*<td[^>]*>Honda Lafayette<\/td>\s*<td[^>]*>Test Source<\/td>\s*<td[^>]*>4<\/td>\s*<td[^>]*>lead-distance &rarr; add-appt &rarr; add-appt &rarr; no-appt<\/td>\s*<td[^>]*><span[^>]*>sent 08:10<\/span> after add-appt<\/td>\s*<td[^>]*><a href="[^"]*AutoLeadID=3129134503[^"]*"/.test(t),
    /<td[^>]*>08:12<\/td>\s*<td[^>]*>Kia Baytown<\/td>\s*<td[^>]*>Test Source<\/td>\s*<td[^>]*>3<\/td>/.test(t)]; }, [5, true, true]);
check('the per-draft table is kept, folded under it, with all 10 drafts', () => {
  const d = (html.split('<details')[1] || '').split('</details>')[0];
  return [/Every rejected draft \(10\)/.test(d), (d.match(/<tr>/g) || []).length - 1]; }, [true, 10]);
check('a day with leads left unsent says so in red', () => /13 drafts on 8 leads, 5 sent later, <span style="color:#f87171">3 not sent<\/span>/.test(page(aggregate ? aggregate(DAY.concat(MORE)) : null)), true);
check('the Shorter line under Top Chips Used', () => /Shorter \(9\.7\.920\+\): 5 presses &middot; cut 15%\+ on the first try: 1 &middot; retried and the shorter text shipped: 1 &middot; retried, first text kept: 2 \(dropped-time 1, not-shorter 1\) &middot; skipped: 1 &middot; sent: 4/.test(page(fd)), true);
check('control: a v1.27 feedbackData (no downLeads, no shorter) still renders the per-draft table, unfolded', () => {
  const h0 = page(fdDay ? Object.assign({}, fdDay, { downLeads: null, shorter: null }) : null);
  return [/Rejected Sessions \(10\)/.test(h0), /<details/.test(h0), /Shorter \(9\.7\.920/.test(h0), /see Signal column/.test(h0)]; }, [true, false, false, true]);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
