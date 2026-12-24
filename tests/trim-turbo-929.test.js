#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('trim-turbo-929.test.js');
// (v9.7.929) THE UNASKED-POWERTRAIN GUARD (v9.7.908) READ A TRIM'S NAME AS AN ENGINE FACT, DELETED A SUBJECT LINE, AND LEFT AN
// "ALSO" WITH NOTHING BEFORE IT. 12/15, on 928:
//  - Kia Baytown lead 3124226367 (thumbed down): the K4 LXS had sold; the sentence offering the "2026 Kia K4 GT-Line Turbo in Snow
//    White Pearl" went out of both drafts, leaving "Would you be open to that trim instead of the LXS?" and, in the email, "I can
//    confirm it's ready", about the car that sold.
//  - Honda Lafayette lead 3122510158 (Civic Type R, not sent): the email came out with an empty subject line and opened on "If you'd
//    like, I can also confirm any specific detail".
// Owner, 12/16: "All three". (1) A capitalized "Turbo" after a model or trim word is part of the car's name. (2) A subject line is
// never cut. (3) The sentence after one the guard took out loses its "also". (4) Found on the way, there since 916: the car a cut
// engine clause named carried its verb into the next one ("the Camry here has a is in Celestial Silver").
// Executes _lpUnaskedPowertrainGuard and _lpHouseGuard. Placeholder data only.
//
// Usage: node tests/trim-turbo-929.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: trim-turbo-929.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
// Nobody has raised an engine, a transmission, gas or hybrid, or the drivetrain.
const LEAD = (x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', vehicle: '2026 Kia K4 LXS', condition: 'New', stockNum: 'K0001',
  vin: '', dealerId: '6190', store: 'Kia Baytown', leadSource: 'Truecar', convState: 'first-touch', leadAgeDays: 13, totalNoteCount: 2,
  lastInboundMsg: '', relationshipSignals: { unansweredQuestions: [] }, history: '', conversationBrief: '', context: '' }, x || {});
const TYPE_R = { vehicle: '2026 Honda Civic Type R', dealerId: '24399', store: 'Honda Lafayette', stockNum: 'T0001' };

const K4_SMS = 'Test, the 2026 Kia K4 LXS you asked about has sold. We have a 2026 Kia K4 GT-Line Turbo in Snow White Pearl here now. Would you be open to that trim instead of the LXS?\nAgent Name';
const K4_EMAIL = 'Subject: A comparable Kia K4 in Snow White Pearl\n\nTest,\n\nThe 2026 Kia K4 LXS you asked about has sold. We have a 2026 Kia K4 GT-Line Turbo in Snow White Pearl, and I can confirm it’s ready and have everything staged before you come in.\n\nWould you be open to the GT-Line Turbo instead of the LXS?\n\nAgent Name\nInternet Sales Coordinator\nCommunity Kia Baytown\n(555) 010-0199';
const TR_EMAIL = 'Subject: The Civic Type R’s 6-speed manual\n\nTest,\n\nThe 2026 Civic Type R has a 6-speed manual transmission and 315 horsepower. If you’d like, I can also confirm any specific detail about the car for you.\n\nIs the manual transmission the key feature you’re looking for?\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const logs = [];
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const setLead = (x) => { sb.__L = LEAD(x); run('lastScrapedData = globalThis.__L'); };
  const guard = (t, x, ch) => quiet(() => { setLead(x); logs.length = 0; return run('_lpUnaskedPowertrainGuard')(t, ch || 'sms'); });
  const house = (t, x, ch) => quiet(() => { setLead(x); logs.length = 0; return run('_lpHouseGuard')(t, ch || 'sms'); });
  const diag = () => logs.filter(l => /\[LP POWERTRAIN UNASKED DIAG\]/.test(l)).join(' / ');

  console.log(' 1. lead 3124226367: the car offered in place of the sold one stays in the draft:');
  check('text: "We have a 2026 Kia K4 GT-Line Turbo in Snow White Pearl here now." stays (928: gone, leaving "that trim" with nothing to point at)', () => guard(K4_SMS), K4_SMS);
  check('...and nothing is logged as dropped', () => { guard(K4_SMS); return diag(); }, '');
  check('email: "We have a 2026 Kia K4 GT-Line Turbo ..., and I can confirm it\'s ready ..." stays (928: "I can confirm it\'s ready", about the sold LXS)', () => guard(K4_EMAIL, null, 'email'), K4_EMAIL);
  check('the same email through the whole house guard keeps the offered car', () => /We have a 2026 Kia K4 GT-Line Turbo in Snow White Pearl, and I can confirm/.test(house(K4_EMAIL, null, 'email')), true);
  check('other trim names: "SX Turbo", "N Line Turbo", "GT-Line Turbo" with no year', () => [
    guard('Test, we have a 2026 Seltos SX Turbo in Fusion Black here. Would 2 PM work?\nAgent Name', { vehicle: '2026 Kia Seltos S' }),
    guard('Test, the 2026 Elantra N Line Turbo in Ultimate Red is on the lot. Would 2 PM work?\nAgent Name', { vehicle: '2026 Hyundai Elantra SEL' }),
    guard('Test, the GT-Line Turbo is ready for you to see. Would 2 PM work?\nAgent Name')].map(t => t.split('.')[0]),
    ['Test, we have a 2026 Seltos SX Turbo in Fusion Black here', 'Test, the 2026 Elantra N Line Turbo in Ultimate Red is on the lot', 'Test, the GT-Line Turbo is ready for you to see']);

  console.log(' 2. a turbo stated as a fact still goes:');
  check('"... has a turbocharged engine." goes; the car\'s name does not shield it', () =>
    guard('Test, the 2026 Kia K4 GT-Line Turbo has a turbocharged engine. Would 2 PM work?\nAgent Name'), 'Test, would 2 PM work?\nAgent Name');
  check('"It\'s a Turbo" and "The Turbo pulls hard" are claims, not names', () => [
    guard('Test, it’s a Turbo. Would 2 PM work?\nAgent Name'), guard('Test, the K4 is here. The Turbo pulls hard. Would 2 PM work?\nAgent Name')],
    ['Test, would 2 PM work?\nAgent Name', 'Test, the K4 is here. Would 2 PM work?\nAgent Name']);
  check('"the K4 GT-Line Turbo here has a 1.6L, and it\'s in Snow White Pearl" -> the car carries to the "it" (916), "Turbo" and all', () =>
    guard('Test, the K4 GT-Line Turbo here has a 1.6L, and it’s in Snow White Pearl. Would 2 PM work?\nAgent Name'),
    'Test, the K4 GT-Line Turbo here is in Snow White Pearl. Would 2 PM work?\nAgent Name');

  check('(916, fixed on the way) "the Camry here has a 2.5L, and it\'s in Celestial Silver" -> "the Camry here is in Celestial Silver" (928: "the Camry here has a is in ...")', () => [
    guard('Test, the Camry here has a 2.5L, and it\u2019s in Celestial Silver. Would 2 PM work?\nAgent Name', { vehicle: '2026 Toyota Camry SE', dealerId: '6189', store: 'Toyota Baytown' }),
    guard('Test, the Camry here comes with a CVT, and it is in Celestial Silver. Would 2 PM work?\nAgent Name', { vehicle: '2026 Toyota Camry SE', dealerId: '6189', store: 'Toyota Baytown' })],
    ['Test, the Camry here is in Celestial Silver. Would 2 PM work?\nAgent Name', 'Test, the Camry here is in Celestial Silver. Would 2 PM work?\nAgent Name']);
  check('control (916): "the 2025 4Runner SR5 here is rear-wheel drive, and it\'s in Underground" carries the car as before', () =>
    guard('Test, the 2025 4Runner SR5 here is rear-wheel drive, and it\u2019s in Underground. Would 2 PM work?\nAgent Name', { vehicle: '2025 Toyota 4Runner SR5', dealerId: '6189', store: 'Toyota Baytown', condition: 'Used' }),
    'Test, the 2025 4Runner SR5 here is in Underground. Would 2 PM work?\nAgent Name');

  console.log(' 3. lead 3122510158: the subject line stays; the "also" after the cut sentence goes:');
  const tr = () => guard(TR_EMAIL, TYPE_R, 'email');
  check('the subject line is left as written (928: an empty line where the subject was)', () => tr().split('\n')[0], 'Subject: The Civic Type R’s 6-speed manual');
  check('the body opens "If you\'d like, I can confirm ..." (928: "I can also confirm", with nothing before it)', () => tr().split('\n\n')[2], 'If you’d like, I can confirm any specific detail about the car for you.');
  check('the question is untouched, and the stated facts are gone', () => [tr().split('\n\n')[3], /6-speed manual transmission and|315 horsepower/.test(tr().split('\n\n').slice(1).join('\n\n'))],
    ['Is the manual transmission the key feature you’re looking for?', false]);
  check('the diag names the "also" it took out', () => { tr(); return /\| also: "If you’d like, I can also confirm any specific detail about the car for you\."/.test(diag()); }, true);
  check('"Also, ..." opening the next paragraph goes too, with the next word capitalized', () =>
    guard('Test,\n\nThe 2026 Sienna is hybrid-only.\n\nAlso, the second row has captain’s chairs. Would 2 PM work?\n\nAgent Name', { vehicle: '2026 Toyota Sienna LE', dealerId: '6189', store: 'Toyota Baytown' }, 'email'),
    'Test,\n\nThe second row has captain’s chairs. Would 2 PM work?\n\nAgent Name');
  check('the name left over from a cut sentence opens the next one, and its "also" goes ("Test, I can confirm ...")', () =>
    guard('Test, the 2026 Sienna is hybrid-only. I can also confirm the second-row setup before your visit. Would 10 AM work?\nAgent Name', { vehicle: '2026 Toyota Sienna LE', dealerId: '6189', store: 'Toyota Baytown' }),
    'Test, I can confirm the second-row setup before your visit. Would 10 AM work?\nAgent Name');

  console.log(' 4. controls:');
  check('an "also" with nothing cut before it stays', () => guard('Test, the K4 is here. I can also send a walkaround video. Would 2 PM work?\nAgent Name'), 'Test, the K4 is here. I can also send a walkaround video. Would 2 PM work?\nAgent Name');
  check('a clause cut, the sentence kept: the next "also" stays', () =>
    guard('Test, the 2026 CR-V is in Canyon River Blue, and it comes with all-wheel drive. I can also send a video. Would 2 PM work?\nAgent Name', { vehicle: '2027 Honda CR-V EX-L', dealerId: '6191', store: 'Honda Baytown' }),
    'Test, the 2026 CR-V is in Canyon River Blue. I can also send a video. Would 2 PM work?\nAgent Name');
  check('a customer who asked about the engine gets the turbo fact, as before', () =>
    guard('Test, the K4 GT-Line Turbo has a turbocharged 1.6L. Would 2 PM work?\nAgent Name', { lastInboundMsg: 'What engine does the GT-Line have?' }), 'Test, the K4 GT-Line Turbo has a turbocharged 1.6L. Would 2 PM work?\nAgent Name');
  check('a draft with no claim is returned as it came, subject and all', () => guard('Subject: Your K4\n\nTest,\n\nI can also send a video. Would 2 PM work?\n\nAgent Name', null, 'email'),
    'Subject: Your K4\n\nTest,\n\nI can also send a video. Would 2 PM work?\n\nAgent Name');
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
