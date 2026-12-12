#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('still-lastq-915.test.js');
// (v9.7.915) THREE FOR THE LEADS THAT HAVE GONE QUIET. Owner: "Build 915 with all three".
//  (1) GIVE, WARMLY, THEN ASK on both stalled paths: the never-replied ladder (914) and now the engaged-then-quiet 🔴 STALLED block,
//      one wording (LP_GIVE_WARMLY_RULE), carried to the text rewrite on both. A step-back still names one specific thing of theirs.
//  (2) OUR LAST QUESTION, STILL UNANSWERED: when the newest message is ours and it asked a question, the prompt quotes it and says
//      not to ask it again in any wording (a hybrid question asked at 9:57 AM was asked again in other words at 3:22 PM).
//  (3) THE STILL-INTERESTED QUESTION on a quiet lead is dropped by the house guard when another question remains.
// Executes _lpOurLastQuestion, populateFromData, buildUserPrompt, _lpStillInterestedGuard and _lpHouseGuard. Placeholder data only.
//
// Usage: node tests/still-lastq-915.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: still-lastq-915.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const entry = (md, t, k, ti, b) => '[' + md + '/2026 ' + t + '] [' + k + '] ' + ti + '\n  ' + b + '\n';
const OURS = entry('12/09', '9:57 AM', 'AGENT', 'Outbound Text Message', 'Sent to: (555) 010-0199\n  Hi Test, the 2026 Kia Telluride hybrids are arriving this month. Is a hybrid a must-have, or would you consider a gas Telluride too?');
const THEIRS = entry('12/08', '4:10 PM', 'CUSTOMER', 'Inbound Text Message', 'Looking for a Telluride, what do you have?');
const REPLY = entry('12/09', '10:30 AM', 'CUSTOMER', 'Inbound Text Message', 'Either one works.');
const LEADMK = '=== CURRENT LEAD SUBMITTED HERE ===\n' + entry('12/01', '9:00 AM', 'NOTE', 'Lead Received', 'Internet lead');

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log; sb.console.log = () => {}; try { return g(); } finally { sb.console.log = ol; } };
  const LEAD = (hist, extra) => Object.assign({ agent: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', name: 'Test Buyer',
    vehicle: '2026 Kia Telluride', leadSource: 'Cars.com', dealerId: '6190', store: 'Community Kia Baytown', convState: 'active-follow-up',
    hasCustomerReply: true, hasOutbound: true, history: hist + LEADMK, conversationBrief: '', context: hist + LEADMK }, extra || {});

  console.log(' 1. our last question, still unanswered, is quoted:');
  check('the newest message is ours and asked a question -> its last question sentence, with the date', () => fn('_lpOurLastQuestion')(LEAD(OURS + THEIRS)),
    { date: '12/09', question: 'Is a hybrid a must-have, or would you consider a gas Telluride too?' });
  check('control: they replied after it -> nothing to quote', () => fn('_lpOurLastQuestion')(LEAD(REPLY + OURS + THEIRS)), null);
  check('control: our newest message asked nothing -> nothing to quote', () =>
    fn('_lpOurLastQuestion')(LEAD(entry('12/09', '9:57 AM', 'AGENT', 'Outbound Text Message', 'Hi Test, the hybrids are arriving this month.') + THEIRS)), null);
  const pfd = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(d); return run('leadContext'); });
  check('populateFromData puts the OUR LAST QUESTION line in the lead details, with the do-not-ask-again rule', () => {
    const c = pfd(LEAD(OURS + THEIRS));
    return [/🔁 OUR LAST QUESTION \(12\/09, still unanswered\): "Is a hybrid a must-have, or would you consider a gas Telluride too\?"/.test(c), /Do NOT ask it again in any wording/.test(c)];
  }, [true, true]);
  check('control: no line on a first touch, or once they have replied', () =>
    [/OUR LAST QUESTION/.test(pfd(LEAD(OURS + THEIRS, { convState: 'first-touch' }))), /OUR LAST QUESTION/.test(pfd(LEAD(REPLY + OURS + THEIRS)))], [false, false]);

  console.log(' 2. the gone-quiet 🔴 STALLED block gives, warmly, then asks -- and the rewrite is held to it:');
  const bup = (flags) => quiet(() => { const d = LEAD(OURS + THEIRS, { activeFlags: flags }); run('leadContext = ' + JSON.stringify(d.context) + '; window._lpActiveProhibitions = [];');
    const p = sb.__lp.buildUserPrompt(d); return { p, pro: run('window._lpActiveProhibitions.slice()') }; });
  check('the 🔴 STALLED block carries GIVE, WARMLY, THEN ASK, and the text rewrite gets it once', () => {
    const r = bup(['stalled']), i = r.p.indexOf('🔴 STALLED:'), blk = i >= 0 ? r.p.slice(i, i + 3000) : '';
    return [i >= 0, /- GIVE, WARMLY, THEN ASK: open with what you can do for them/.test(blk), r.pro.filter(x => /^GIVE, WARMLY, THEN ASK/.test(x)).length];
  }, [true, true, 1]);
  check('a step-back still names one specific thing of theirs (their car or trade, what is done, what we keep ready)', () =>
    /A step-back still names one specific thing of theirs: their car or trade by name, what is already done \(an application, an appraisal\), or what we keep ready for them\./.test(run('LP_GIVE_WARMLY_RULE')), true);
  check('control: not stalled -> no 🔴 STALLED block, nothing pushed', () => { const r = bup([]); return [/🔴 STALLED:/.test(r.p), r.pro.length]; }, [false, 0]);

  console.log(' 3. the still-interested question on a quiet lead:');
  const g = (hist, text, extra) => quiet(() => { sb.__L = LEAD(hist, extra); run('lastScrapedData = globalThis.__L'); return fn('_lpStillInterestedGuard')(text, 'sms'); });
  const RAM = 'Test, the 2025 Ram 1500 Big Horn is still here and I can hold a time for you. Are you still looking for one? Would Saturday morning or afternoon work better?\nAgent Name';
  check('ours is newest, another question remains -> the still-interested question goes', () => g(OURS + THEIRS, RAM),
    'Test, the 2025 Ram 1500 Big Horn is still here and I can hold a time for you. Would Saturday morning or afternoon work better?\nAgent Name');
  check('...and through _lpHouseGuard', () => quiet(() => { sb.__L = LEAD(OURS + THEIRS); run('lastScrapedData = globalThis.__L'); return /Are you still looking/.test(run('_lpHouseGuard')(RAM, 'sms')); }), false);
  check('control: it is the only question -> left alone', () => g(OURS + THEIRS, 'Test, the Ram is still here. Are you still looking for one?\nAgent Name'),
    'Test, the Ram is still here. Are you still looking for one?\nAgent Name');
  check('control: they wrote last -> left alone', () => g(REPLY + OURS + THEIRS, RAM), RAM);
  check('control: first touch -> left alone', () => g(OURS + THEIRS, RAM, { convState: 'first-touch' }), RAM);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
