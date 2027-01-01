#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('reporter-v127.test.js');
// (reporter v1.27, extension 9.7.919) Owner, 12/12: "Build 919 with all four". Two are the report's:
//  BY BUILD. 12/11: the two drafts with real problems came from 9.7.912 and 9.7.914 while 918 was out, and the report could not say
//  who was behind. Per build: sessions, shipped and first-try on the By Store denominator, who generated on it, when it was last
//  seen; the newest is marked and the rest read "behind".
//  TEXT REWRITE. 9.7.919 sends each generation's rewrite outcome (meta.smsRewrite: shipped | held:<why> | skipped:<why>); the report
//  counts them and, per reason, how many of those drafts were sent.
// Drives the shipped _feedbackMeasures, runReport's own aggregation block and buildReport. Placeholder names and data only.
//
// Usage: node tests/reporter-v127.test.js <reporter.js>
const fs = require('fs'), vm = require('vm');
const FILE = process.argv[2];
if (!FILE) { console.error('usage: reporter-v127.test.js <reporter.js>'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const SRC = fs.readFileSync(FILE, 'utf8');
const box = { console: { log() {}, warn() {}, error() {} }, TextDecoder, JSON, Date, Math, Object, String, Number, Array, RegExp, Intl, Promise, URL, Set };
box.globalThis = box; vm.createContext(box);
vm.runInContext(SRC.replace(/^export default\s*\{/m, 'globalThis.__R = {'), box);
const get = (n) => { try { return vm.runInContext('typeof ' + n + ' === "function" ? ' + n + ' : null', box); } catch (e) { return null; } };
const parse = get('parseLogs'), build = get('buildReport'), measures = get('_feedbackMeasures');

// runReport's own aggregation, lifted the way reporter-feedback.test.js lifts it, so the wiring into feedbackData is what is tested
const START = '        const ratings  = { up:0', END = '      }\n    } else {';
const a = SRC.indexOf(START), b = SRC.indexOf(END);
const aggregate = (a > 0 && b > a) ? vm.runInContext('(function(entries){ let feedbackData=null; const dateLabel="2026-12-11";\n' + SRC.slice(a, b) + '\n return feedbackData; })', box) : null;

const T = (hh, mm) => '2026-12-11T' + String(hh + 6).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':00.000Z';   // CST = UTC-6
const row = (ver, user, rating, signal, ts, rw) => ({ id: 'gen_' + Math.random().toString(36).slice(2, 8), ts, rating, signal, regenCount: /regen/.test(signal) ? 1 : 0, chipCount: 0, chipsUsed: [],
  ...(ver ? { extensionVersion: ver } : {}), ...(user ? { user } : {}), meta: Object.assign({ store: 'Community Honda Baytown', agent: 'Rep Name' }, rw != null ? { smsRewrite: rw } : {}) });
const ROWS = [
  row('9.7.919', 'Agent One', 'up', 'implicit_copy', T(13, 46), 'shipped'),
  row('9.7.919', 'Agent One', 'up', 'implicit_copy', T(14, 2), 'held:new-fact:presence'),
  row('9.7.919', 'Agent Two', 'neutral', 'implicit_regen_copy', T(14, 16), 'held:new-fact:color+drive'),
  row('9.7.919', 'Agent Two', 'down', 'implicit_regen_no_copy', T(15, 1), 'held:new-fact:presence'),
  row('9.7.919', 'Agent Two', 'abandoned', 'no_interaction', T(15, 30), 'skipped:no-email'),
  row('9.7.919-dev', 'Agent Three', 'up', 'implicit_copy', T(16, 5), 'shipped'),
  row('9.7.914', 'Agent Four', 'neutral', 'implicit_regen_copy', T(8, 59)),
  row('9.7.912', 'Agent Five', 'down', 'implicit_regen_no_copy', T(9, 0)),
  row('9.7.912', null, 'up', 'implicit_copy', T(9, 30)),
  row(null, 'Agent Six', 'up', 'implicit_copy', T(10, 0))
];
const fm = measures ? measures(ROWS) : null;

console.log(' 1. by build:');
check('newest first, the dev channel beside it, older builds "behind", an unstamped row last', () => fm && fm.byBuild.map(x => [x.v, x.status]),
  [['9.7.919', 'newest'], ['9.7.919-dev', 'newest'], ['9.7.914', 'behind'], ['9.7.912', 'behind'], ['(unstamped)', 'unknown']]);
check('sessions, engaged, shipped and first-try on the By Store denominator (an abandoned row is a session, not engaged)', () => fm && fm.byBuild.filter(x => x.v === '9.7.919').map(x => [x.n, x.engaged, x.shipped, x.firstTry])[0],
  [5, 4, 3, 2]);
check('who generated on it: the license holder, most first; the lead\'s BD agent when a row has no license holder', () => fm && fm.byBuild.map(x => x.who),
  [['Agent Two', 'Agent One'], ['Agent Three'], ['Agent Four'], ['Agent Five', 'Rep Name'], ['Agent Six']]);
check('last seen is the latest row on that build', () => fm && fm.byBuild.filter(x => x.v === '9.7.912')[0].last, T(9, 30));

console.log(' 2. the text rewrite:');
check('rows from 9.7.919+ only: shipped, first draft kept, not run', () => fm && fm.rewrite && [fm.rewrite.n, fm.rewrite.shipped, fm.rewrite.held, fm.rewrite.skipped], [6, 2, 3, 1]);
check('per reason: drafts, and how many of them were sent', () => fm && fm.rewrite && fm.rewrite.codes.map(c => [c.k, c.n, c.sent]),
  [['new-fact:presence', 2, 1], ['new-fact:color+drive', 1, 1]]);
check('control: rows from older builds only -> no rewrite table', () => measures ? measures(ROWS.slice(6)).rewrite : 'no _feedbackMeasures', null);

console.log(' 3. runReport carries both, and the page shows them:');
const fd = aggregate ? aggregate(ROWS) : null;
check('runReport\'s aggregation puts byBuild and rewrite on feedbackData', () => fd && [fd.byBuild.length, fd.rewrite && fd.rewrite.held], [5, 3]);
const T0 = Date.parse('2026-12-11T15:00:00.000Z');
const E = [0, 1, 2].map(i => ({ EventTimestampMs: T0 + i * 1000, WallTimeMs: 4000, Outcome: 'ok', Event: { Request: { URL: 'https://proxy.example.invalid/generate', Method: 'POST' } },
  Logs: [`[cccccccc-0000-4000-8000-00000000000${i}] START tokens=3000 effort=none cacheKey=lp_draft contract=draft ext=9.7.919`, `[cccccccc-0000-4000-8000-00000000000${i}] PRIMARY OK gpt-6-luna 3900ms`,
    `[cccccccc-0000-4000-8000-00000000000${i}] FINAL total=3950ms regenerated=false flagged=false classifyFailed=false`].map(m => ({ Message: [m], TimestampMs: T0 + i * 1000 })) }));
const reqs = parse ? parse(E) : [];
const html = (build && fd) ? build(reqs, '2026-12-11', fd, null, null).html.replace(/\n\s*/g, ' ') : '';
check('the By Build table: newest marked, older ones "behind", shipped and first-try, who, last seen CT', () => [
  /By Build \(newest first\)/.test(html),
  /9\.7\.919 <span[^>]*>newest<\/span><\/td>\s*<td[^>]*>5<\/td>\s*<td[^>]*>75%<\/td>\s*<td[^>]*>50%<\/td>\s*<td[^>]*>Agent Two, Agent One<\/td>\s*<td[^>]*>15:30<\/td>/.test(html),
  /9\.7\.912 <span[^>]*>behind<\/span>/.test(html)], [true, true, true]);
check('the Text rewrite block: counts, and the reasons table', () => [
  /Text rewrite \(6 drafts from 9\.7\.919\+\)/.test(html),
  /Rewrite shipped: 2 \(33%\) &nbsp;·&nbsp; First draft kept: 3 \(50%\) &nbsp;·&nbsp; Not run: 1/.test(html),
  /new-fact:presence<\/td>\s*<td[^>]*>2<\/td>\s*<td[^>]*>1<\/td>/.test(html)], [true, true, true]);
check('a name is written as text, never as markup', () => {
  const m2 = measures ? measures([row('9.7.919', '<b>Agent</b> & Co', 'up', 'implicit_copy', T(12, 0), 'shipped')]) : null;
  const h2 = (build && m2) ? build(reqs, '2026-12-11', Object.assign({}, fd, { byBuild: m2.byBuild, rewrite: m2.rewrite }), null, null).html : '';
  return [/&lt;b&gt;Agent&lt;\/b&gt; &amp; Co/.test(h2), /<b>Agent<\/b>/.test(h2)]; }, [true, false]);
check('control: no rows carry a build or a rewrite code -> neither block', () => {
  const h0 = build && fd ? build(reqs, '2026-12-11', Object.assign({}, fd, { byBuild: [], rewrite: null }), null, null).html : 'x';
  return [/By Build/.test(h0), /Text rewrite \(/.test(h0)]; }, [false, false]);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
