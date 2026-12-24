#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('stepback-warmth-902.test.js');
// (v9.7.902) A STEP-BACK MESSAGE CARRIES WARMTH, NOT A FACT. Owner, 12/2: "Build warmth into the logic". On 12/1 the stalled step-back
// drafts bolted a fact onto the goodbye ("the 2023 Lexus RX 350 is front-wheel drive. Would you prefer we keep in touch by text, by email,
// or not at all?"), the agent pressed Expand on nearly every one, and Expand's warmth went out as one stock sentence on lead after lead.
// Executes buildUserPrompt on synthetic stalled leads and _lpBuildSmsRefinePrompt. Placeholder data only.
//
// Usage: node tests/stepback-warmth-902.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: stepback-warmth-902.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const pad = (n) => String(n).padStart(2, '0');
const entry = (m, d, t, k, ti, b) => '[' + pad(m) + '/' + pad(d) + '/2026 ' + t + '] [' + k + '] ' + ti + '\n  ' + b + '\n';
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[11/10/2026 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const PITCH = E('11/12/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, the 2026 Pilot is here and available to see. Would 4:00 PM or 4:45 PM work?');
const RLEAD = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', dealerId: '6191', store: 'Community Honda Baytown', vehicle: '2026 Honda Pilot EX-L', convState: 'active-follow-up',
  leadAgeDays: 30, hasOutbound: true, hasCustomerReply: false, lastInboundMsg: '', history: PITCH + MARK, conversationBrief: PITCH + MARK, context: '', outboundSends: [] };
const STEP_EMAIL = 'Hi Test,\n\nI know the timing is yours. Would you prefer we keep in touch by text, email, or not at all?\n\nAgent Name';
const PLAIN_EMAIL = 'Hi Test,\n\nThe Pilot EX-L has the second-row captain’s chairs you asked about. Is it still on your list?\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const lead = (age, texts, emails) => {
    const e = [];
    for (let i = 0; i < texts; i++) e.push(entry(9, 22 - (i % 20), '10:0' + (i % 10) + ' AM', 'AGENT', 'Outbound Text Message', 'Sent to: (555) 010-0199\n  Checking in on the Pilot.'));
    for (let i = 0; i < emails; i++) e.push(entry(9, 21 - (i % 20), '11:0' + (i % 10) + ' AM', 'AGENT', 'Email reply to prospect', 'Following up on your inquiry.'));
    const c = e.join('') + '=== CURRENT LEAD SUBMITTED HERE ===\n' + entry(9, 1, '9:00 AM', 'NOTE', 'Lead Received', 'Internet lead');
    const d = { agent: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', name: 'Test Buyer', vehicle: '2026 Honda Pilot EX-L', leadSource: 'Cars.com', dealerId: '6191',
      store: 'Community Honda Baytown', convState: 'active-follow-up', hasCustomerReply: false, hasOutbound: true, _isStalled: true, _neverReplied: true, leadAgeDays: age,
      relationshipSignals: { totalOutboundCount: texts + emails, consecutiveOutboundNoReply: texts + emails, lastInboundAgeDays: null } };
    d.context = c; vm.runInContext('leadContext = ' + JSON.stringify(c) + ';', sb);
    const ol = sb.console.log; sb.console.log = () => {}; try { return String(sb.__lp.buildUserPrompt(d)); } finally { sb.console.log = ol; }
  };
  const rf = (email) => { sb.__L = RLEAD; vm.runInContext('lastScrapedData = globalThis.__L; _lpLastVisitDecision = { level: 0 };', sb);
    const ol = sb.console.log; sb.console.log = () => {}; try { return String(vm.runInContext('_lpBuildSmsRefinePrompt', sb)('Test, are you still looking?', email, RLEAD)); } finally { sb.console.log = ol; } };

  console.log(' the main prompt:');
  const p5 = lead(30, 8, 0);
  check('the graceful close-out (rung 5): warmth, not a fact -- and no "give before you ask"', () =>
    [/GRACEFUL CLOSE-OUT/.test(p5), /\nWARMTH, NOT A FACT: this message steps back[^\n]*Do NOT bolt on a vehicle fact, a spec, a certification, a price or an offer[^\n]*Then the one question\./.test(p5), /\nGIVE BEFORE YOU ASK: /.test(p5)], [true, true, false]);
  check('...and it names the stock sentence not to reach for', () => /Vary it: do not write "There's no pressure" or "I'm glad to help whenever the timing is right"/.test(p5), true);
  const p3 = lead(9, 11, 2);
  check('control: an earlier rung (not a step-back) keeps "give before you ask" and gets no warmth line', () => [/\nGIVE BEFORE YOU ASK: /.test(p3), /WARMTH, NOT A FACT/.test(p3)], [true, false]);

  console.log(' the text rewrite:');
  const r1 = rf(STEP_EMAIL);
  check('an email that steps back ("text, email, or not at all?"): the text steps back too, with warmth -- no fact, no "one new thing"', () =>
    [/The email steps back[^']*one short, warm line in your own words[^']*No vehicle fact, spec, certification, price or offer, and do not bring one new thing\./.test(r1), /bring one new thing -- something useful the email gives/.test(r1)], [true, false]);
  const r2 = rf(PLAIN_EMAIL);
  check('control: an email that does not step back keeps "bring one new thing"', () => [/The email steps back/.test(r2), /bring one new thing -- something useful the email gives/.test(r2)], [false, true]);

  console.log(' the Expand chip:');
  check('Expand\'s step-back warmth is in their own words and varied, not the stock sentence', () =>
    [/expand it with warmth instead, in your own words for this customer[^']*and vary it: never the stock/.test(src), /that there is no pressure, that you are glad to help whenever the timing is right, what stays ready for them/.test(src)], [true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
