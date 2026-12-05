#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('trade-sig-907.test.js');
// (v9.7.907) TWO FIXES FROM THE 12/4 EXPORT.
//  (1) Kia Baytown lead 3122049965 (Trade Pending): the Vehicle of Interest field held "2024 Kia Telluride", VinSolutions' trade
//      record on the same lead "2024 Kia Telluride SX-Prestige X-Line / 29,766 miles", the note "Interested in newer Telluride";
//      every draft asked "the 2024 Telluride or the 2027 Telluride Hybrid?" -- two thumbs down. When the trade record is the same
//      year, make and model (and any trim the VOI names) and no unit is on the lead, the VOI is their trade (v9.7.864's handling).
//  (2) Audi Lafayette lead 3125812324: the agent's name is "First  Last" (two spaces) in VinSolutions; the model signs with one,
//      the signature strip looked for two, and the email went out with two signature blocks.
// Executes _lpVoiIsTrade, populateFromData, and the shipped enforceEmailPhone and enforceSmsSig (lifted). Placeholder data only.
//
// Usage: node tests/trade-sig-907.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: trade-sig-907.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const TRADE = '2024 Kia Telluride SX-Prestige X-Line\n\t29,766 miles - Automatic 8-Speed\n\t$32,000 value';
const NOTE = '[12/04/2026 7:57 AM] [NOTE] General Note\n  By: Agent Name Interested in newer Telluride during service appointment. Wants finance amount to be at 60k max.\n';
const LEAD = (x) => Object.assign({ autoLeadId: 'TEST001A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2024 Kia Telluride',
  condition: 'New', stockNum: '', vin: '', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Trade Pending', convState: 'active-follow-up', leadAgeDays: 8,
  totalNoteCount: 6, hasTrade: true, tradeDescription: TRADE, phone: '(555) 010-0199', email: 'test@example.com',
  relationshipSignals: { unansweredQuestions: [], customerCommitments: [], agentCommitments: [] }, history: NOTE, conversationBrief: NOTE, context: NOTE }, x || {});
const EMAIL = 'Subject: Your search\n\nTest,\n\nI can check what options may fit.\n\nAre you looking for a new or pre-owned one?\n\nAgentname Rep\nAudi Concierge\nAudi Lafayette\n(555) 010-0100';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const vit = (x) => { const r = run('_lpVoiIsTrade')(LEAD(x)); return r ? [r.src || 'note', r.quote] : null; };

  console.log(' 1. lead 3122049965: the Vehicle of Interest is the trade on VinSolutions\' own trade record:');
  check('"2024 Kia Telluride" and the trade record "2024 Kia Telluride SX-Prestige X-Line / 29,766 miles" -> their trade, quoted without the value', () =>
    vit(), ['record', '2024 Kia Telluride SX-Prestige X-Line, 29,766 miles']);
  check('a VOI that names a trim the trade has ("2024 Kia Telluride SX-Prestige") -> the same', () => (vit({ vehicle: '2024 Kia Telluride SX-Prestige' }) || [])[0], 'record');
  check('control: a different year (2027 VOI, 2024 trade) is an upgrade -- the VOI stays', () => vit({ vehicle: '2027 Kia Telluride' }), null);
  check('control: another model, another trim, or a unit on the lead -> the VOI stays', () =>
    [vit({ vehicle: '2024 Kia Sorento' }), vit({ vehicle: '2024 Kia Telluride EX' }), vit({ stockNum: 'TEST002B' })], [null, null, null]);
  const ctx = quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(LEAD()); return String(run('leadContext')); });
  check('the prompt: no "Vehicle of Interest: 2024 Kia Telluride"; "THEIR TRADE IS THE 2024 KIA TELLURIDE ... never offer it"', () =>
    [/Vehicle of Interest: 2024 Kia Telluride/.test(ctx), /THEIR TRADE IS THE 2024 KIA TELLURIDE: VinSolutions' own trade-in record on this lead is the same car \("2024 Kia Telluride SX-Prestige X-Line, 29,766 miles"\), so it is the car they own\.[^\n]*never offer it/.test(ctx), /\$32,000/.test((ctx.match(/THEIR TRADE IS[^\n]*/) || [''])[0])],
    [false, true, false]);

  console.log(' 2. lead 3125812324: an agent name with two spaces signs the email once:');
  const a = src.indexOf('  function enforceEmailPhone(email, correctPhone) {'), fnSrc = src.slice(a, src.indexOf('\n  }\n', a) + 4);
  const emailSig = (name) => new Function('window', 'lastScrapedData', 'DEALER_ID_MAP', 'selectedStore', 'lookupPhone', '_leadProProfile', 'console', fnSrc + '\nreturn enforceEmailPhone;')(
    { _leadProResolvedSigner: { firstName: 'Agentname', name, title: 'Audi Concierge', phone: '(555) 010-0100' }, _leadProDealerData: null },
    { dealerId: '21135', name: 'Test Buyer' }, { '21135': 'Audi Lafayette' }, '', () => '', {}, { log() {}, warn() {} })(EMAIL, '(555) 010-0100');
  check('"Agentname  Rep" (two spaces) -> one signature block, the name with one space (it had two blocks)', () => {
    const o = emailSig('Agentname  Rep'); return [(o.match(/Audi Concierge/g) || []).length, /Agentname  Rep/.test(o), /\n\nAgentname Rep\nAudi Concierge\nAudi Lafayette\n\(555\) 010-0100$/.test(o)]; }, [1, false, true]);
  check('control: "Agentname Rep" (one space) -> unchanged, one block', () => (emailSig('Agentname Rep').match(/Audi Concierge/g) || []).length, 1);
  const sa = src.indexOf('  function enforceSmsSig(sms) {'), sigFn = src.slice(sa, src.indexOf('\n  }\n', sa) + 4);
  const smsSig = (name) => new Function('window', 'lastScrapedData', 'DEALER_ID_MAP', 'selectedStore', 'lookupPhone', 'console', sigFn + '\nreturn enforceSmsSig;')(
    { _leadProResolvedSigner: { firstName: 'Agentname', name, title: 'Audi Concierge', phone: '(555) 010-0100' } },
    { dealerId: '21135', totalNoteCount: 2, leadAgeDays: 1 }, { '21135': 'Audi Lafayette' }, '', () => '', { log() {} });
  check('the text: a two-space name is signed once, as the first name', () => {
    const o = smsSig('Agentname  Rep')('Test, the Sportage is here. Would you like to come take a look?\nAgentname Rep'); return [(o.match(/Agentname/g) || []).length, /  Rep/.test(o)]; }, [1, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
