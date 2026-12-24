#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('shorter-920.test.js');
// (v9.7.920) Owner, 12/12: "Build 920 with both". The extension's half: SHORTER CUTS, OR IT TRIES ONCE MORE.
// Toyota Baytown lead 3129202478 (12/12, on 918): Shorter was pressed and the text came back 241 characters from 241 -- the same
// message with "go over" changed to "review". Kia Baytown lead 3129200363 the same morning: 298 -> 285 on the second press.
// The text on screen when Shorter is pressed is kept (_lpShorterArm); a new text that did not lose at least 15% is sent back once with
// a hard character target (_lpShorterEnsure), and the retry ships only if it passes every check (_lpShorterCheck).
// Executes _lpShorterArm, _lpShorterEnsure (worker stubbed, request captured) and _lpFeedbackCaptureMeta; the two call sites are
// checked by position. The draft text is the model's own 12/12 wording with the name replaced. Placeholder data only.
//
// Usage: node tests/shorter-920.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: shorter-920.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

// The proxy's rewrite marker, read from the newest proxy in the repo: the retry must carry it to get the short-reply rule (v7.88).
const WDIR = path.join(__dirname, '..', 'worker');
const PROXY = (fs.existsSync(WDIR) ? fs.readdirSync(WDIR) : []).filter(n => /^cloudflare-worker-v\d+\.\d+\.js$/.test(n))
  .sort((a, b) => parseFloat(a.match(/v(\d+\.\d+)/)[1]) - parseFloat(b.match(/v(\d+\.\d+)/)[1])).pop();
const MARKER = PROXY ? ((fs.readFileSync(path.join(WDIR, PROXY), 'utf8').match(/const SMS_REFINE_MARKER = '([^']+)'/) || [])[1] || '') : '';

const SIG = '\nAgent\nInternet Sales Coordinator | Test Store\n(555) 010-0100';
// on screen when Shorter was pressed (241 characters with the export's 6-character name placeholder; 239 with "Test")
const BEFORE = 'Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. Thanks for your inquiry about the 2026 Land Cruiser! I can have the numbers ready, and you can drive it while we go over them. Would 9:15 AM or 10:00 AM today work better?';
// what Shorter brought back on 12/12: the same length
const SAME = 'Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. Thanks for your inquiry about the 2026 Land Cruiser! I can have the numbers ready, and you can drive it while we review them. Would 9:15 or 10:00 this morning work better?';
const GOOD = 'Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. I can have the numbers ready for a drive. Would 9:15 or 10:00 this morning work?';
const CUT = 'Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. I can have the numbers ready. Would 9:15 AM or 10:00 AM today work better?';
const LEAD = { autoLeadId: '3000000001', customerId: '4000000001', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', store: 'Community Toyota Baytown', leadSource: 'Test Source', convState: 'first-touch', vehicle: '', history: '', context: '' };

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const has = (nm) => run('typeof ' + nm + ' === "function"');
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };
  const src = fs.readFileSync(f, 'utf8');
  const _gid = sb.document.getElementById;

  console.log(' 1. the text on screen is kept when Shorter is pressed:');
  run('lastScrapedData = ' + JSON.stringify(LEAD) + ';');
  sb.document.getElementById = (id) => id === 'output-sms' ? { value: BEFORE + SIG } : _gid(id);
  check('Shorter keeps the text body as it stands (no signature) and the lead it belongs to', () => quiet(() => {
    if (!has('_lpShorterArm')) return 'no _lpShorterArm in this build';
    run('_lpShorterArm("shorter")'); const fr = run('window._lpShorterFrom');
    return fr ? [fr.body === BEFORE, fr.lead] : null; }), [true, '3000000001']);
  check('control: any other chip keeps nothing', () => quiet(() => { if (!has('_lpShorterArm')) return 'no _lpShorterArm in this build';
    run('_lpShorterArm("add-appt")'); return run('window._lpShorterFrom'); }), null);
  sb.document.getElementById = _gid;
  check('the chip click keeps it after naming the chip and before generating, and lets it go when the generate ends', () => {
    const c = src.indexOf("document.querySelectorAll('.regen-chip').forEach(function(chip) {");
    const k = src.indexOf('window._lpRegenChipKey = key;', c), a = src.indexOf('_lpShorterArm(key)', c), g = src.indexOf('generateAll().finally(', c);
    const z = src.indexOf('window._lpShorterFrom = null;', g), end = src.indexOf('});\n});', g);
    return c > 0 && k > c && a > k && g > a && z > g && z < end; }, true);

  console.log(' 2. a text that did not get shorter is sent back once, and the retry ships only if it passes:');
  const ensure = async (raw, reply, o) => {
    o = o || {};
    sb.__reply = reply; sb.__calls = []; sb.__d = Object.assign({}, LEAD, o.d || {});
    run('window._lpRegenChipKey = ' + JSON.stringify(o.chip || 'shorter') + '; window._lpShorterOutcome = "";'
      + 'window._lpShorterFrom = ' + JSON.stringify(o.from === undefined ? { lead: '3000000001', body: BEFORE, at: 1 } : o.from) + ';'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function (u, opt) { globalThis.__calls.push(JSON.parse(opt.body));'
      + '  if (globalThis.__reply === "THROW") return Promise.reject(new Error("network down"));'
      + '  var body = globalThis.__reply === "FALLBACK" ? { candidates: [{ _fallback: true, content: { parts: [{ text: "{}" }] } }] }'
      + '    : { candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] };'
      + '  var r = { json: function () { return Promise.resolve(body); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    if (!has('_lpShorterEnsure')) return 'no _lpShorterEnsure in this build';
    const ol = sb.console.log; sb.console.log = () => {};
    let out; try { out = await run('_lpShorterEnsure(' + JSON.stringify(raw) + ', globalThis.__d)'); } finally { sb.console.log = ol; }
    return { out, code: run('window._lpShorterOutcome'), calls: sb.__calls.length, req: sb.__calls[0] || null };
  };
  const target = Math.max(90, Math.round(BEFORE.length * 0.65));
  await acheck('THE 12/12 TEXT: 239 -> 239 is sent back once with a hard target, and the retry ships with the signature kept', async () => {
    const r = await ensure(SAME + SIG, GOOD); if (typeof r === 'string') return r;
    return [r.calls, r.code, r.out === GOOD + SIG, r.req.contents[0].parts[0].text.indexOf('at most ' + target + ' characters') > -1]; },
    [1, 'retried:shipped', true, true]);
  await acheck('the retry opens on the proxy\'s rewrite marker (its short-reply rule), and is not marked as a full draft', async () => {
    const r = await ensure(SAME + SIG, GOOD); if (typeof r === 'string') return r;
    const sys = r.req.system_instruction.parts[0].text;
    return [!!MARKER, sys.indexOf(MARKER) === 0, sys.indexOf('\u27E6LP_CACHE_BREAKPOINT\u27E7') < 0]; },
    [true, true, true]);
  await acheck('a text that already lost 15% or more ships as it came, with no second call ("cut")', async () => {
    const r = await ensure(CUT + SIG, GOOD); if (typeof r === 'string') return r; return [r.calls, r.code, r.out === CUT + SIG]; },
    [0, 'cut', true]);
  const kept = async (reply, o) => { const r = await ensure(SAME + SIG, reply, o); if (typeof r === 'string') return r; return [r.calls, r.code, r.out === SAME + SIG]; };
  await acheck('a retry that is still not shorter is not shipped', () => kept(SAME.replace('Thanks for', 'Thank you for')), [1, 'retried:kept:not-shorter', true]);
  await acheck('a retry that drops a time is not shipped', () => kept('Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. I can have the numbers ready. Would 9:15 this morning work?'), [1, 'retried:kept:dropped-time', true]);
  await acheck('a retry that drops the question is not shipped', () => kept('Test, the 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. I can have the numbers ready for 9:15 or 10:00 this morning.'), [1, 'retried:kept:dropped-question', true]);
  await acheck('a retry that adds a number is not shipped', () => kept('Test, the 2027 Land Cruiser 1958 in Ice is $500 off. I can have the numbers ready. Would 9:15 or 10:00 this morning work?'), [1, 'retried:kept:new-number', true]);
  await acheck('a retry that adds a color is not shipped', () => kept('Test, the 2027 Land Cruiser 1958 in Ice has a White Cloth interior. I can have the numbers ready. Would 9:15 or 10:00 this morning work?'), [1, 'retried:kept:new-fact', true]);
  await acheck('a retry that says the car is here, when its presence is not confirmed, is not shipped', () =>
    kept('Test, the 2027 Land Cruiser 1958 in Ice is here and ready for a drive. Would 9:15 or 10:00 this morning work?', { d: { vehicle: '2027 Toyota Land Cruiser 1958', _lpPresenceConfirmed: false } }),
    [1, 'retried:kept:new-fact', true]);
  await acheck('a retry that drops the customer\'s name is not shipped', () => kept('The 2027 Land Cruiser 1958 in Ice has a Black Cloth interior. I can have the numbers ready. Would 9:15 or 10:00 this morning work?'), [1, 'retried:kept:dropped-name', true]);
  await acheck('a retry cut to almost nothing is not shipped', () => kept('Test, 9:15 or 10:00?'), [1, 'retried:kept:over-cut', true]);
  await acheck('the worker\'s safe fallback, and a failed call, keep the draft', async () => [await kept('FALLBACK'), await kept('THROW')],
    [[1, 'retried:kept:fallback', true], [1, 'retried:kept:error', true]]);
  await acheck('control: with another chip pressed nothing runs and nothing is recorded', async () => {
    const r = await ensure(SAME + SIG, GOOD, { chip: 'add-appt' }); if (typeof r === 'string') return r; return [r.calls, r.code, r.out === SAME + SIG]; },
    [0, '', true]);
  await acheck('control: a text kept for another lead is never measured against this one', async () => {
    const r = await ensure(SAME + SIG, GOOD, { from: { lead: '3000000002', body: BEFORE, at: 1 } }); if (typeof r === 'string') return r; return [r.calls, r.code]; },
    [0, 'skipped:other-lead']);

  console.log(' 3. where it runs, and what the feedback row says:');
  check('generateAll starts it empty, and runs it after the text rewrite and before the opener check and every other guard', () => {
    const g = src.indexOf('async function generateAll'), so = src.indexOf("window._lpShorterOutcome = ''", g), rf = src.indexOf('await _lpRefineSms(', g);
    const se = src.indexOf('rawSms = await _lpShorterEnsure(rawSms, lastScrapedData)', g), op = src.indexOf('// Light-touch SMS opener check', g);
    return g > 0 && so > g && rf > so && se > rf && op > se; }, true);
  check('the feedback row carries the outcome (meta.shorter)', () => quiet(() => {
    run('lastScrapedData = ' + JSON.stringify(LEAD) + '; window._lpShorterOutcome = "retried:shipped"; _lpFeedbackCaptureMeta();');
    return run('_lpFeedback.meta.shorter'); }), 'retried:shipped');
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
