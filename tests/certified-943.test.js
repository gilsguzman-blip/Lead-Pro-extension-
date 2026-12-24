#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('certified-943.test.js');
// (v9.7.943) IF IT'S CERTIFIED, SAY SO. Owner, 12/23: "if it's certified it should be identified as so... 'the 2025 Honda Civic X is available
// and is certified'". vAuto marks certified cars, and a draft was told so for the similar vehicles only: the car on the lead had it from
// VinSolutions' page or not at all, and the store's own list of a model called a certified one "pre-owned" or nothing. Now the draft is told
// to say it where it says the car is here, a question about it is answered, the text rewrite carries it, and a car vAuto does not mark is
// never called certified.
// Executes the shipped populateFromData + buildUserPrompt, _lpCertFact, _lpCertLine, _lpWhatWeHave, _lpBuildSmsRefinePrompt and
// _lpRewriteNewFacts. Placeholder data only.
//
// Usage: node tests/certified-943.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: certified-943.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 900)); } }

const U = (stock, y, trim, color, cond) => ({ stock, vin: '', vehicle: y + ' Honda Civic ' + trim, year: y, make: 'Honda', model: 'Civic ' + trim, condition: cond, certified: cond === 'cpo',
  class: 'Car', body: '4D Sedan', color, odometer: cond === 'new' ? 5 : 21000, daysOnLot: 10, price: cond === 'new' ? 29000 : 24000 });
const LOT = [U('H0001', '2025', 'Sport', 'Platinum White Pearl', 'cpo'), U('H0002', '2025', 'Sport', 'Rallye Red', 'used'), U('H0003', '2025', 'EX', 'Meteorite Gray Metallic', 'new')];
const SAY = '"the 2025 Honda Civic Sport is available, and it\'s certified"';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8');
  const day = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  const lead = (stock, x) => { x = x || {}; const said = x.said || 'Is this one still available?', h = '[' + day + ' 8:50 AM] [CUSTOMER] Inbound Text Message\n  ' + said + '\n[' + day + ' 8:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n';
    return Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2025 Honda Civic Sport', condition: 'Pre-Owned', stockNum: stock, vin: '', dealerId: '24399', store: 'Community Honda Lafayette',
      leadSource: 'Thirdparty Honda -', convState: 'active-follow-up', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: true, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
      lastInboundMsg: said, relationshipSignals: { unansweredQuestions: [], lastInboundAgeDays: 0 }, history: h, conversationBrief: h, context: h, autoLeadId: 'TEST943' }, x.lead || {}); };
  const box = (units) => { const sb = loadPopup(f, { withAuth: true }); sb.console.log = () => {}; sb.console.warn = () => {}; const run = (e) => vm.runInContext(e, sb);
    run('_lpValueFactCache')['24399'] = { inv: { units: units || LOT }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; run('window._lpGrabStartedAt = 0;'); return { sb, run }; };
  // the whole prompt, and the lead as the grab leaves it (the rewrite reads that)
  const gen = (stock, x) => { const { sb, run } = box(x && x.units), d = lead(stock, x); sb.__L = d; run('activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    return { d, run, p: String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))) }; };
  const line = (p, rx) => p.split('\n').map(l => l.trim()).filter(l => rx.test(l))[0] || '(no line)';
  const cert = (stock, x) => line(gen(stock, x).p, /^(?:✅ CERTIFIED PRE-OWNED|THIS VEHICLE IS CERTIFIED|NOT MARKED CERTIFIED)/);

  console.log(' 1. the car on the lead:');
  check('certified and here: say so in the sentence that says it is here', () => cert('H0001').slice(0, 299),
    '✅ CERTIFIED PRE-OWNED: our inventory record lists this exact vehicle as certified. Say so in the sentence that tells them it is here, once and plainly: ' + SAY + '. Leave it out only when the message does not speak of the car being here (a step back');
  check('...without inventing its terms, or repeating it', () => { const c = cert('H0001'); return [/never state their terms, mileage limits or coverage/.test(c), /or when an earlier message of ours already said it/.test(c), /THEY ASKED/.test(c)]; }, [true, true, false]);
  check('they ask "Is it certified?": the answer is yes, first, even if we said it before', () => { const c = cert('H0001', { said: 'Is it certified?' }); return [/THEY ASKED WHETHER IT IS: the answer is yes\. Say it plainly, before anything else about the car\./.test(c), /already said it/.test(c), c.includes(SAY)]; }, [true, false, true]);
  check('not certified: no line, and nothing in the prompt calls this one certified', () => { const p = gen('H0002').p; return [line(p, /CERTIFIED PRE-OWNED|NOT MARKED CERTIFIED|IS CERTIFIED/), /and it's certified/.test(p)]; }, ['(no line)', false]);
  check('not certified and they ask: say so plainly, and offer one that is', () => cert('H0002', { said: 'is this one certified' }),
    'NOT MARKED CERTIFIED: our inventory record lists this exact vehicle as pre-owned, without the certified mark. Never call it certified, even where the lead or an earlier message does. They asked whether it is: say plainly, once, that this one is not certified, then what you can do for them. One marked Certified Pre-Owned under SIMILAR VEHICLES may be offered.');
  check('VinSolutions says certified and vAuto does not: never called certified; asked, neither yes nor no', () => [cert('H0002', { lead: { isCertifiedUnit: true } }), cert('H0002', { said: 'Is it certified?', lead: { isCertifiedUnit: true } })].map(c => [/^NOT MARKED CERTIFIED: .*though VinSolutions marks it certified\. Never call it certified/.test(c), /say you will confirm that for them -- neither yes nor no/.test(c), /this one is not certified/.test(c)]),
    [[true, false, false], [true, true, false]]);
  check('the lead itself says certified and vAuto does not: never called certified', () => /^NOT MARKED CERTIFIED: [^,]*, without the certified mark\. Never call it certified/.test(cert('H0002', { lead: { condition: 'Certified' } })), true);
  check('a new one: nothing about certified', () => cert('H0003', { lead: { vehicle: '2025 Honda Civic EX', condition: 'New' }, said: 'Is it certified?' }), '(no line)');
  check('only VinSolutions knows it (not in the inventory record): certified, and its presence left to the status lines', () => { const c = cert('H0009', { lead: { isCertifiedUnit: true } }); return [/^THIS VEHICLE IS CERTIFIED PRE-OWNED per VinSolutions: call it certified where you name it\. This does not say it is here/.test(c), /is available/.test(c)]; }, [true, false]);
  check('certified with a deposit on it: certified, but not "available"', () => { const c = cert('H0001', { lead: { vehiclePendingSale: true } }); return [/^THIS VEHICLE IS CERTIFIED PRE-OWNED per our inventory record/.test(c), /is available/.test(c)]; }, [true, false]);
  check('certified but sold, or their own car: nothing said', () => [cert('H0001', { lead: { inventoryWarning: true } }), cert('H0001', { lead: { leadSource: 'AFS lease end' } })], ['(no line)', '(no line)']);
  check('another car\'s stock number on the lead does not make this one certified', () => cert('H0001', { lead: { vehicle: '2025 Honda Pilot EX-L' } }), '(no line)');

  console.log(' 2. no stock number: the store\'s list of the model:');
  const www = (x, units) => { const { sb, run } = box(units); const w = run('_lpWhatWeHave')(lead('', Object.assign({ said: 'Do you have it in stock?' }, x))); return w ? w.text : '(none)'; };
  const NOTE = /- Certified: one marked "certified pre-owned" above is certified\. When you name it, say so, once \("the 2025 Civic Sport is available, and it's certified"\)\. Never call one without that mark certified/;
  check('a certified one is marked, and a line says to say so (lead says used)', () => { const t = www({ lead: { condition: 'Used' } }); return [line(t, /IN STOCK --/).replace(/ This answers.*/, ''), /- Certified: one marked/.test(t)]; },
    ['- The Civic Sport: IN STOCK -- certified pre-owned 2025 Civic Sport (Platinum White Pearl); 2025 Civic Sport (Rallye Red).', true]);
  check('...and when the lead does not say new or used', () => {   // this year's model: two years back with no condition is pre-owned (v9.7.941)
    const Y = String(new Date().getFullYear()), t = www({ lead: { condition: '', vehicle: Y + ' Honda Civic Sport' } }, LOT.map(u => Object.assign({}, u, { year: Y, vehicle: u.vehicle.replace('2025', Y) }))).split(Y).join('2025'); return [/IN STOCK -- certified pre-owned 2025 Civic Sport \(Platinum White Pearl\); pre-owned 2025 Civic Sport \(Rallye Red\)/.test(t), NOTE.test(t)]; }, [true, true]);
  check('a certified and a plain one of the same color are two entries', () => /certified pre-owned 2025 Civic Sport \(Rallye Red\); 2025 Civic Sport \(Rallye Red\)\./.test(www({ lead: { condition: 'Used' } }, [U('H0005', '2025', 'Sport', 'Rallye Red', 'cpo'), LOT[1]])), true);
  check('control: none certified -> no mark, no line', () => { const t = www({ lead: { condition: 'Used' } }, [LOT[1]]); return /certified/i.test(t); }, false);
  check('"Do you have a certified one?" is a question about stock, and gets the list', () => /IN STOCK -- certified pre-owned/.test(www({ said: 'Can I get a certified one?', lead: { condition: 'Used' } })), true);
  check('...and with none certified: say so plainly', () => /- Certified: they asked about it, and none of the ones above is\. Say so plainly, once, then what we do have\./.test(www({ said: 'Can I get a certified one?', lead: { condition: 'Used' } }, [LOT[1]])), true);
  check('control: the website offer\'s "Pre-owned and Certified Vehicles under $25,000!" is not that question', () => www({ said: 'Pre-owned and Certified Vehicles under $25,000! An exclusive offer for you!', lead: { condition: 'Used' } }), '(none)');
  check('forms of the question', () => { const { run } = box(), rx = run('LP_CERT_ASK_RX'); return ['Is it certified?', 'is this one certified', 'are they certified', 'Is the Civic certified', 'certified or just used?', 'is it a CPO', 'I want a certified car', 'It is a certified pre-owned vehicle under $25,000'].map(t => rx.test(t)); }, [true, true, true, true, true, true, false, false]);

  console.log(' 3. the text rewrite:');
  const MAIL = 'Subject: Your Civic\n\nTest,\n\nThe 2025 Honda Civic Sport is available, and it\'s certified. Would 2:15 or 3:00 work?\n\nAgent Name', BACK = 'Subject: Your file\n\nTest,\n\nWould you like me to keep your file open, or close it for now?\n\nAgent Name';
  const rw = (stock, mail, x) => { const g = gen(stock, x); g.d.vehicle = g.d.vehicle || '2025 Honda Civic Sport'; return g.run('_lpBuildSmsRefinePrompt')('Test, the Civic Sport is here.', mail, g.d); };
  const RWSAY = /It is certified pre-owned: where the text says it is here, it says that too \("is available, and it's certified"\)\./;
  check('the certified car on the lead: the text says it too', () => RWSAY.test(rw('H0001', MAIL)), true);
  check('...but not on a message that steps back', () => { const t = rw('H0001', BACK); return [/confirmed in stock today/.test(t), RWSAY.test(t)]; }, [true, false]);
  check('control: a car that is not certified', () => RWSAY.test(rw('H0002', MAIL.replace(", and it's certified", ''))), false);
  const rwl = (units) => (rw('', MAIL, { units, said: 'Do you have it in stock?', lead: { condition: 'Used' } }).match(/THE MODEL THEY NAMED IS IN STOCK[^\n]*\n([^\n]*)/) || ['', '(no block)'])[1];
  check('no stock number: the only one here, all of them, or one of them is certified', () => [[LOT[0]], [LOT[0], U('H0006', '2025', 'Sport', 'Rallye Red', 'cpo')], LOT].map(u => (rwl(u).match(/(?:It is|All of them are|One of them is|\d+ of them are) certified pre-owned: [^.]*\./) || ['(none)'])[0]),
    ['It is certified pre-owned: the sentence that says we have it says so.', 'All of them are certified pre-owned: the sentence that says we have them says so.', 'One of them is certified pre-owned: keep the first draft\'s "certified" on the one it names, and never call any other one certified.']);
  check('control: none certified -> not mentioned', () => /certified/i.test(rwl([LOT[1]])), false);
  const facts = (stock, out, base, x) => { const g = gen(stock, x); return g.run('_lpRewriteNewFacts')(base, out, base, g.d).filter(w => /certified/.test(w)); };
  check('a rewrite that calls it certified when neither draft nor any record does is kept back', () => facts('H0002', 'Test, the certified Civic Sport is here.', 'Test, the Civic Sport is here.'), ['called the car certified, and our records do not']);
  check('...in Spanish too', () => facts('H0002', 'Test, el Civic Sport certificado está aquí.', 'Test, el Civic Sport está aquí.').length, 1);
  check('control: the drafts say it, vAuto marks it, a certified one is on the lot, or it is only asked', () => [facts('H0002', 'The certified one is here.', 'A certified one is here.'), facts('H0001', 'Your Civic is certified.', 'Your Civic is here.'),
    facts('', 'We have a certified Civic Sport.', 'We have a Civic Sport.', { said: 'Do you have it in stock?', lead: { condition: 'Used' } }), facts('H0002', 'Would you prefer a certified one?', 'The Civic is here.')].map(w => w.length), [0, 0, 0, 0]);
  check('...and with none certified on the lot, a lead with no stock number is kept back too', () => facts('', 'We have a certified Civic Sport.', 'We have a Civic Sport.', { units: [LOT[1]], said: 'Do you have it in stock?', lead: { condition: 'Used' } }).length, 1);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
