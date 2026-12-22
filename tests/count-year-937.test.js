#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('count-year-937.test.js');
// (v9.7.937) A COUNT OF THE LOT, LABELED WITH THE LEAD'S YEAR. Owner, 12/20: "Build 937".
// Honda Baytown lead 3121800301 (12/19, FullPath, stalled, on 936): after Expand the text read "I'd be happy to check our 28 pre-owned
// 2016 Honda Pilots". Neither the first draft nor the email has a 28 or a 2016. Since 935 a stalled follow-up gets the lot's inventory;
// the lead named a 2016 Pilot with no condition, so every Pilot counted (new and pre-owned, every year), and the text rewrite was told
// "Our live inventory has 28 of the 2016 Honda Pilot in stock". (The main prompt gave that lead the prior-model-year note instead.)
// 1. A lead that names a model year two or more years old, with no condition, shops pre-owned (_lpLeadLane); its own condition wins.
// 2. The inventory answer's heading carries a year only when every unit counted is that year (a 2026 lead with no condition read "WHAT
//    WE HAVE IN THE 2026 PILOT" over pre-owned 2019-2023 Pilots), and a line says which units are that year.
// 3. The rewrite's in-stock line says what the units are ("3 pre-owned Honda Pilots (model years 2019 to 2023) ... none of them is a 2016").
// 4. The rewrite's fact check catches a number in neither the first draft nor the email (new-fact:number). Backed: digits or a number word
//    there, "36k" for 36,000, the vehicle's name, a phone number. Appointment times keep their own check.
// Executes the shipped _lpLeadLane, _lpUnitsLabel, _lpWhatWeHave, buildUserPrompt, _lpBuildSmsRefinePrompt, _lpRewriteNewFacts,
// _lpRefineOutcomeCode and _lpRefineSms (worker stubbed). Placeholder data only.
//
// Usage: node tests/count-year-937.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: count-year-937.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const AM11 = CT(2026, 12, 19, 11, 0);
const E = (day, clock, tag, title, body) => '[' + day + ' ' + clock + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = (d) => '[' + d + ' 9:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const U = (stock, veh, color, cond) => ({ stock, stockNum: stock, vin: 'TESTVIN' + stock, vehicle: veh, year: +veh.slice(0, 4), make: veh.split(' ')[1], model: veh.split(' ').slice(2).join(' '),
  condition: cond, certified: false, class: 'SUV', body: '4D Sport Utility', color, odometer: cond === 'new' ? 5 : 40000, daysOnLot: 10, price: 30000 });
const BASE = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
  relationshipSignals: { unansweredQuestions: [] }, context: '', outboundSends: [] };
const H = E('11/25/2026', '10:00 AM', 'AGENT', 'Outbound Text Message', 'Test, I have been trying to reach you about the Pilot.') + E('11/25/2026', '9:30 AM', 'CUSTOMER REQUEST FROM INQUIRY', 'Lead Received', 'Interested in a Pilot.') + MARK('11/25/2026');
const LEAD = (x) => Object.assign({}, BASE, { vehicle: '2016 Honda Pilot', stockNum: '', vin: '', condition: '', dealerId: '6191', store: 'Community Honda Baytown', leadSource: 'FullPath',
  convState: 'active-follow-up', leadAgeDays: 24, hasOutbound: true, hasCustomerReply: false, totalNoteCount: 5, history: H, conversationBrief: H, autoLeadId: 'TEST937' }, x || {});
const PILOTS = [U('H0001', '2019 Honda Pilot EX-L', 'Modern Steel Metallic', 'used'), U('H0002', '2021 Honda Pilot Touring', 'Modern Steel Metallic', 'used'), U('H0003', '2023 Honda Pilot Sport', 'Modern Steel Metallic', 'used'),
  U('H0004', '2026 Honda Pilot EX-L', 'Radiant Red Metallic', 'new'), U('H0005', '2026 Honda Pilot Touring', 'Radiant Red Metallic', 'new')];
// the 12/19 drafts, as the model wrote them (name and agent masked)
const P1 = 'Test, I can check what Pilot options best match what you had in mind. Are you looking for a pre-owned Pilot?';
const EMAIL = 'Subject: Pre-owned Pilot options\n\nTest,\n\nI can check which pre-owned Pilot options best match what you had in mind. Are you looking specifically for a pre-owned Pilot?\n\nAgent Name';
const OUT = 'Test, I\u2019d be happy to check our 28 pre-owned 2016 Honda Pilots and find options that fit what you have in mind. Are you looking specifically for a pre-owned Pilot?';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.__NOW = AM11;
  vm.runInContext('(function(){ var RD = Date; function FD(){ var FIX = globalThis.__NOW; if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return globalThis.__NOW; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()', sb);
  const run = (e) => vm.runInContext(e, sb);
  let logs = [];
  const quiet = (g) => { logs = []; const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const feed = (units) => { run('_lpValueFactCache')['6191'] = { inv: { units }, vf: { incentives: [] }, fetchedAt: sb.__NOW - 5000, invSettledAt: sb.__NOW - 1000, _settled: true }; };
  feed(PILOTS);
  const fn = (name) => { try { return run('typeof ' + name) === 'function' ? run(name) : null; } catch (e) { return null; } };
  const www = (d) => quiet(() => run('_lpWhatWeHave')(d));
  const wtext = (d) => { const w = www(d); return w ? w.text : '(none)'; };
  const rwLine = (d) => { const p = quiet(() => run('_lpBuildSmsRefinePrompt')(P1, EMAIL, d)); return (p.match(/THE MODEL THEY NAMED IS IN STOCK[^\n]*\n([^\n]*)/) || ['', '(no block)'])[1]; };
  const nf = (p1, em, out, d) => quiet(() => run('_lpRewriteNewFacts')(p1, out, em, d));
  const prompt = (d) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); });

  console.log(' 1. the lane a lead shops in:');
  check('no condition: a 2016 or a 2024 shops pre-owned; a 2025, a 2026 or no year does not say', () => { const L = fn('_lpLeadLane'); return L ? [L({ vehicle: '2016 Honda Pilot' }), L({ vehicle: '2024 Honda Pilot' }), L({ vehicle: '2025 Honda Pilot' }), L({ vehicle: '2026 Honda Pilot' }), L({ vehicle: 'Honda Pilot' })] : 'no _lpLeadLane'; },
    ['pre', 'pre', '', '', '']);
  check('control: the lead\u2019s own condition always wins (a 2016 marked New, a 2026 marked Used)', () => { const L = fn('_lpLeadLane'); return L ? [L({ vehicle: '2016 Honda Pilot', condition: 'New' }), L({ vehicle: '2026 Honda Pilot', condition: 'Used' })] : 'no _lpLeadLane'; }, ['new', 'pre']);

  console.log(' 2. the inventory answer in the main prompt (lead 3121800301):');
  check('the 12/19 lead (2016 Pilot, no condition): only the pre-owned Pilots count, no new 2026 listed', () => { const t = wtext(LEAD()); return [www(LEAD()).exact, /2019 Pilot EX-L/.test(t), /2026 Pilot/.test(t)]; }, [3, true, false]);
  check('its heading names no year, and a line says none of them is a 2016', () => { const t = wtext(LEAD()); return [/WHAT WE HAVE IN THE PILOT RIGHT NOW/.test(t), /2016 PILOT/.test(t), /Model years: they named a 2016; none of these is a 2016\. Name each one by its own model year/.test(t)]; }, [true, false, true]);
  check('through the whole prompt, a 2026 with no condition (pre-owned 2019-2023 on the list too): no year in the heading, only a 2026 is one', () => { const p = prompt(LEAD({ vehicle: '2026 Honda Pilot' }));
    return [/WHAT WE HAVE IN THE PILOT RIGHT NOW/.test(p), /WHAT WE HAVE IN THE 2026 PILOT/.test(p), /they named a 2026; only a unit listed as a 2026 is one\./.test(p)]; }, [true, false, true]);
  check('control: the 2016 lead\u2019s main prompt gets the prior-model-year note (drop the year), not the list -- only the rewrite read the count', () => { const p = prompt(LEAD());
    return [/which is a prior model year\. RULES: \(1\) Reference the MODEL ONLY/.test(p), /WHAT WE HAVE IN THE/.test(p)]; }, [true, false]);
  check('a 2025 with no condition (new and pre-owned on the lot): no year in the heading, none of them is a 2025', () => { const t = wtext(LEAD({ vehicle: '2025 Honda Pilot' }));
    return [/WHAT WE HAVE IN THE PILOT RIGHT NOW/.test(t), /2025 PILOT/.test(t), /none of these is a 2025/.test(t), /2026 Pilot/.test(t)]; }, [true, false, true, true]);
  check('a pre-owned 2021 with a 2021 on the lot: only a unit listed as a 2021 is one', () => /they named a 2021; only a unit listed as a 2021 is one\./.test(wtext(LEAD({ vehicle: '2021 Honda Pilot', condition: 'Used' }))), true);
  check('control: a new 2026 lead, 2026s on the lot -> the heading keeps its year, no model-year line', () => { const t = wtext(LEAD({ vehicle: '2026 Honda Pilot', condition: 'New' })); return [/WHAT WE HAVE IN THE 2026 PILOT RIGHT NOW/.test(t), /Model years:/.test(t)]; }, [true, false]);
  check('control: a lead with no year -> no model-year line', () => /Model years:/.test(wtext(LEAD({ vehicle: 'Honda Pilot' }))), false);

  console.log(' 3. the text rewrite\u2019s in-stock line:');
  check('the 12/19 lead: three pre-owned Pilots by their years, none of them a 2016, never "of the 2016 Honda Pilot"', () => rwLine(LEAD()),
    'Our live inventory has 3 pre-owned Honda Pilots (model years 2019 to 2023) in stock, and none of them is a 2016. Keep the first draft\'s sentence that we have them, with the color it names, and never call one a 2016. Never say a particular one is ready for a test drive, held or set aside for them.');
  check('a 2025 with no condition: new and pre-owned said apart', () => rwLine(LEAD({ vehicle: '2025 Honda Pilot' })),
    'Our live inventory has 5 Honda Pilots: 3 pre-owned (model years 2019 to 2023) and 2 new (model year 2026) in stock, and none of them is a 2025. Keep the first draft\'s sentence that we have them, with the color it names, and never call one a 2025. Never say a particular one is ready for a test drive, held or set aside for them.');
  check('a pre-owned 2021: only one of them is a 2021', () => /in stock, and only 1 of them is a 2021\. .*never call any other a 2021\./.test(rwLine(LEAD({ vehicle: '2021 Honda Pilot', condition: 'Used' }))), true);
  check('control: every unit is the year they named -> the line as it was', () => { feed(PILOTS.concat([U('H0006', '2026 Honda Pilot EX-L', 'Platinum White Pearl', 'new')])); const r = rwLine(LEAD({ vehicle: '2026 Honda Pilot EX-L', condition: 'New' })); feed(PILOTS); return r; },
    'Our live inventory has 2 of the 2026 Honda Pilot EX-L in stock. Keep the first draft\'s sentence that we have them, with the color it names. Never say a particular one is ready for a test drive, held or set aside for them.');
  check('the label itself: one unit; a lead with no year is "same"', () => { const L = fn('_lpUnitsLabel'); if (!L) return 'no _lpUnitsLabel';
    const a = L([PILOTS[2]], '2016', ''), b = L(PILOTS.slice(0, 2), '', 'EX-L'); return [a.text, a.same, a.vyN, b.text, b.same]; },
    ['one pre-owned Honda Pilot (model year 2023)', false, 0, '2 pre-owned Honda Pilot EX-Ls (model years 2019 to 2021)', true]);

  console.log(' 4. a number the text rewrite made up:');
  check('the 12/19 rewrite: "our 28 pre-owned 2016 Honda Pilots" -> the 28 (the 2016 is the lead\u2019s own car)', () => nf(P1, EMAIL, OUT, LEAD()), ['stated the number "28"']);
  check('control: a number the email gives ("3 pre-owned Pilots", "$500") is backed', () => nf(P1, EMAIL.replace('I can check', 'We have 3 pre-owned Pilots and $500 toward one. I can check'), 'Test, we have 3 pre-owned Pilots and $500 toward one. Are you looking for a pre-owned Pilot?', LEAD()).length, 0);
  check('control: a phone number is not a fact the rewrite made up', () => nf(P1, EMAIL, 'Test, I can check pre-owned Pilot options. Call me at (555) 010-0100 or 555.010.0100. Are you looking for a pre-owned Pilot?', LEAD()).length, 0);
  check('control: "two" in the email backs a 2; "36,000 miles" backs "36k" and the other way round', () => [
    nf(P1, EMAIL.replace('I can check', 'We have two pre-owned Pilots. I can check'), 'Test, we have 2 pre-owned Pilots. Are you looking for a pre-owned Pilot?', LEAD()).length,
    nf(P1, EMAIL.replace('I can check', 'One has 36,000 miles. I can check'), 'Test, one has 36k miles. Are you looking for a pre-owned Pilot?', LEAD()).length,
    nf(P1, EMAIL.replace('I can check', 'One has 36k miles. I can check'), 'Test, one has 36,000 miles. Are you looking for a pre-owned Pilot?', LEAD()).length], [0, 0, 0]);
  check('control: a number word in the rewrite ("the one you asked about", "both") is not a stated number', () => nf(P1, EMAIL, 'Test, the one you asked about and both pre-owned Pilot trims are worth a look. Are you looking for a pre-owned Pilot?', LEAD()).length, 0);
  check('an appointment time keeps its own check (not also a number); a made-up date is caught', () => [
    nf(P1, EMAIL, 'Test, would 2:15 PM work to look at pre-owned Pilots? Are you looking for a pre-owned Pilot?', LEAD()),
    nf(P1, EMAIL, 'Test, I can have pre-owned Pilots to look at on 12/22. Are you looking for a pre-owned Pilot?', LEAD())],
    [['offered 2:15'], ['stated the number "12", "22"']]);
  check('the feedback code: held:new-fact:number', () => run('_lpRefineOutcomeCode')('[LP SMS REFINE DIAG] kept the first pass \u2014 the rewrite stated the number "28" -- it is in neither the first pass nor the email | 812ms'), 'held:new-fact:number');
  check('the 936 lot-paint check shops in the same lane: an old year with no condition, red only on new units -> not backed', () => [
    nf('Test, I can check pre-owned Pilots.', 'Hi Test,\n\nI can check pre-owned Pilots for you.\n\nAgent Name', 'Test, we have a red one on the lot.', LEAD()).length,
    nf('Test, I can check Pilots.', 'Hi Test,\n\nI can check Pilots for you.\n\nAgent Name', 'Test, we have a red one on the lot.', LEAD({ vehicle: '2026 Honda Pilot' })).length], [1, 0]);
  const refine = async (reply, lead) => { const out = []; sb.__reply = reply; sb.__d = lead;
    run('window._leadProResolvedSigner = { firstName: "Agent", phone: "(555) 010-0100" }; window._leadProResolvedContext = { storeName: "Test Honda" };'
      + 'window._lpRegenChipKey = ""; window._lpNoApptLeadId = ""; window._lpActiveProhibitions = []; _lpLastVisitDecision = { level: 1, owner: "the STALLED LEAD rule" }; _lpLastBudget = null; _lpLastFrNotHere = "";'
      + 'lastScrapedData = globalThis.__d;'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function () { var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...x) => out.push(x.join(' '));
    let r; try { r = await run('_lpRefineSms(' + JSON.stringify(P1) + ', ' + JSON.stringify(EMAIL) + ', globalThis.__d)'); } catch (e) { r = 'THREW ' + e.message; }
    sb.console.log = ol; return { r, out }; };
  await acheck('end to end: the 12/19 rewrite is kept back and the first draft ships, logged with the number', async () => { const x = await refine(OUT, LEAD());
    return [x.r, x.out.some(l => /kept the first pass \u2014 the rewrite stated the number "28" -- it is in neither the first pass nor the email/.test(l))]; }, [null, true]);
  await acheck('control: the same rewrite without the count ships', async () => { const x = await refine(OUT.replace('our 28 pre-owned 2016 Honda Pilots', 'our pre-owned Pilots'), LEAD());
    return typeof x.r === 'string' && /our pre-owned Pilots/.test(x.r); }, true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
