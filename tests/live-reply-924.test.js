#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('live-reply-924.test.js');
// (v9.7.924) "CUSTOMER REPLIED" ON A CUSTOMER WHO HAD NOT. Kia Baytown lead 3129550094 (log448, log449): the prompt carried
// "LIVE CONVERSATION: Customer replied within the last few hours ... references exactly what the customer said" on a Facebook
// lead the customer had not written on since submitting it; the log read "hasOutbound:true | hasCustomerReply:undefined -> LIVE
// CONVERSATION (replied)" while the persona resolver in the same log read hasCustomerReply: false.
// Cause: the frame merge carries hasCustomerReply only when it is true (PASS 1 ORs it across lead frames and never writes false),
// so the v9.7.712 split's "d.hasCustomerReply === false" never held on a real lead, and an absent flag kept the old "replied"
// reading. Replied now means what it means elsewhere in the file: the scraped flag or a customer entry (_hasCustomerReplied,
// v9.7.301, on the page text and on the transcript), or a call where someone talked with them (_lpTalkedOnCall, v9.7.833).
// (The v9.7.786 push-back guard has the same "=== false" test, but v9.7.788 already requires a customer entry after a priced
// message of ours, so it is left as it is.) Runs the frame merge's own boolean rule and populateFromData. Placeholder data only.
//
// Usage: node tests/live-reply-924.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: live-reply-924.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function ago(days, hm) {
  const d = new Date(Date.now() - days * 86400000);
  return (d.getMonth() + 1 + '').padStart(2, '0') + '/' + (d.getDate() + '').padStart(2, '0') + '/' + d.getFullYear() + ' ' + hm;
}
const BOT = { ms: Date.now() - 3600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out about the 2027 Kia Telluride.' };
const SNIPPET = 'Lead Details  Source: Facebook  Vehicle: 2027 Kia Telluride LX  Notes and History  Outbound Email  Lead received';
// What one lead frame scraped for lead 3129550094's shape: the assistant has emailed, the customer has not written.
const FRAME = { autoLeadId: 'TEST024A', name: 'Test Buyer', agent: 'Agent Name', vehicle: '2027 Kia Telluride LX', dealerId: '6190', store: 'Community Kia Baytown',
  leadSource: 'Facebook', convState: 'first-touch', leadAgeDays: 0, totalNoteCount: 3, isLiveConversation: true, hasOutbound: true, hasCustomerReply: false,
  hasApptSet: false, relationshipSignals: { unansweredQuestions: [] }, history: '', context: '', pageSnippet: SNIPPET, conversationBrief: '', outboundSends: [BOT] };
const CALL = (body) => '[' + ago(0, '9:00 AM') + '] [AGENT] Outbound phone call (Contacted)\n  By: Agent Name\n  ' + body + '\n';
const THEIR_TEXT = '[' + ago(0, '9:00 AM') + '] [CUSTOMER] Inbound Text Message\n  Saturday works\n';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);

  console.log(' 1. the frame merge (existing): a false never arrives');
  // PASS 1's own boolean rule, lifted: these flags are set when a lead frame says true, and never otherwise.
  const rm = src.match(/if \((\[[^\]]*'hasCustomerReply'[^\]]*\])\.includes\(k\)\) \{\s*if\s*\(d\[k\]\)\s*m\[k\]\s*=\s*true;/);
  const merged = (() => { if (!rm) return null; const list = vm.runInNewContext(rm[1]); const m = {};
    for (const k of Object.keys(FRAME)) { if (list.includes(k)) { if (FRAME[k]) m[k] = true; } else m[k] = FRAME[k]; } return m; })();
  check('(existing) the merge ORs hasCustomerReply across lead frames: a frame\'s false leaves it absent, a true carries', () =>
    merged && [('hasCustomerReply' in merged), merged.hasOutbound, ('hasApptSet' in merged)], [false, true, false]);

  console.log(' 2. the live-conversation line, on the merged lead:');
  const pfd = (d) => { const logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {};
    try { run('activeFlags = new Set(); leadContext = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
      const c = String(run('leadContext') || '');
      return { r: [/LIVE CONVERSATION: Customer replied/.test(c), /AND THEY HAVE NOT REPLIED/.test(c), /nobody has written to them yet/.test(c)], logs }; }
    finally { sb.console.log = ol; sb.console.warn = ow; } };
  const live = pfd(Object.assign({}, merged || FRAME));
  check('lead 3129550094 shape: the assistant wrote, the customer has not -> "THEY HAVE NOT REPLIED", not "Customer replied"', () => live.r, [false, true, false]);
  check('...and the diagnostic says so, with what the reader read', () =>
    live.logs.some(l => /^\[LP LIVE CONVERSATION DIAG\] hasOutbound:true \| hasCustomerReply:undefined \| read as replied:false -> FRESH INQUIRY, NOT REPLIED/.test(l)), true);
  check('control: the customer replied (a lead frame said so) -> LIVE CONVERSATION', () => pfd(Object.assign({}, merged || FRAME, { hasCustomerReply: true })).r, [true, false, false]);
  check('control: no flag, but the page shows their text ("[CUSTOMER] Inbound Text Message") -> LIVE CONVERSATION', () =>
    pfd(Object.assign({}, merged || FRAME, { hasCustomerReply: undefined, pageSnippet: SNIPPET + '\n[' + ago(0, '9:00 AM') + '] [CUSTOMER] Inbound Text Message\n  Saturday works' })).r, [true, false, false]);
  check('control: nobody has written yet -> the original FRESH INQUIRY', () =>
    pfd(Object.assign({}, merged || FRAME, { hasOutbound: undefined, outboundSends: [] })).r, [false, false, true]);

  console.log(' 3. what else counts as replied (no flag; the scraped flag counts only texts and emails):');
  check('their text in the transcript -> LIVE CONVERSATION', () => pfd(Object.assign({}, merged || FRAME, { history: THEIR_TEXT })).r, [true, false, false]);
  check('a call where someone talked with them ("Talked with the customer, coming in Saturday") -> not "have NOT replied"', () =>
    pfd(Object.assign({}, merged || FRAME, { history: CALL('Talked with the customer, coming in Saturday to see the LX') })).r, [true, false, false]);
  check('control: a call that did not connect ("Left voicemail") -> still "THEY HAVE NOT REPLIED"', () =>
    pfd(Object.assign({}, merged || FRAME, { history: CALL('Left voicemail') })).r, [false, true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
