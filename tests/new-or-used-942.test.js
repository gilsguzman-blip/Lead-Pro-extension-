#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('new-or-used-942.test.js');
// (v9.7.942) NEW OR PRE-OWNED, SAID FOR EACH ONE. Owner, 12/23: "I added New/Used to the vAuto feed report. No more guessing by other means."
// A lead that does not say new or used gets the store's whole list of the model, and a new 2026 Pilot Touring and a pre-owned one read the
// same on it (two of one color were even counted together), so a draft could offer the pre-owned one without saying so. The feed has always
// known; the list did not say. Now each unit on that list is marked, a line says to say which is which, and the text rewrite is told too. A
// lead that says new or used gets the list it had. The Data Tool reads vAuto's New/Used the way the Gmail feed v1.9 does (its own rules are
// in vauto-gmail-feed.test.js).
// Executes the shipped _lpWhatWeHave, buildUserPrompt, _lpBuildSmsRefinePrompt, and the Data Tool's newUsedOf and invKinds. Placeholder data only.
//
// Usage: node tests/new-or-used-942.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: new-or-used-942.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 900)); } }

const U = (stock, y, trim, color, cond) => ({ stock, vin: '', vehicle: y + ' Honda Pilot ' + trim, year: y, make: 'Honda', model: 'Pilot ' + trim, condition: cond, certified: cond === 'cpo',
  class: 'SUV', body: '4D Sport Utility', color, odometer: cond === 'new' ? 5 : 9000, daysOnLot: 10, price: cond === 'new' ? 51000 : 43000 });
const LOT = [U('H0001', '2026', 'Touring', 'Platinum White Pearl', 'new'), U('H0002', '2026', 'Touring', 'Radiant Red Metallic', 'used'), U('H0003', '2026', 'Touring', 'Platinum White Pearl', 'cpo')];
const NOTE = /- New or pre-owned: the lead does not say which they want\. Each one above is marked: say "pre-owned" when you name a pre-owned one, never call it new/;

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.console.log = () => {}; sb.console.warn = () => {};
  const run = (e) => vm.runInContext(e, sb);
  const day = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  const lead = (cond, x) => { const said = (x && x.said) || 'Do you have it in stock?', h = '[' + day + ' 8:50 AM] [CUSTOMER] Inbound Text Message\n  ' + said + '\n[' + day + ' 8:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n';
    return Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2026 Honda Pilot Touring', condition: cond, stockNum: '', vin: '', dealerId: '24399', store: 'Community Honda Lafayette',
      leadSource: 'Thirdparty Honda -', convState: 'active-follow-up', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: true, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
      lastInboundMsg: said, relationshipSignals: { unansweredQuestions: [], lastInboundAgeDays: 0 }, history: h, conversationBrief: h, context: h, autoLeadId: 'TEST942' }, (x && x.lead) || {}); };
  const feed = (units) => { run('_lpValueFactCache')['24399'] = { inv: { units }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; run('window._lpGrabStartedAt = 0;'); };
  const www = (cond, units, x) => { feed(units || LOT); const w = run('_lpWhatWeHave')(lead(cond, x)); return w ? w.text : '(none)'; };
  const line = (t, rx) => t.split('\n').filter(l => rx.test(l))[0] || '(no line)';
  const rewrite = (cond, units, x) => { feed(units || LOT); const p = run('_lpBuildSmsRefinePrompt')('Test, we have the Pilot Touring here.', 'Subject: Pilot\n\nTest,\n\nWe have the Pilot Touring here.\n\nAgent Name', lead(cond, x)); return (p.match(/THE MODEL THEY NAMED IS IN STOCK[^\n]*\n([^\n]*)/) || ['', '(no block)'])[1]; };

  console.log(' 1. the lead does not say new or pre-owned:');
  check('each one on the list says which it is; a new and a certified one in the same color are two entries', () => line(www(''), /IN STOCK/),
    '- The 2026 Pilot Touring: IN STOCK -- new 2026 Pilot Touring (Platinum White Pearl); pre-owned 2026 Pilot Touring (Radiant Red Metallic); certified pre-owned 2026 Pilot Touring (Platinum White Pearl).');
  check('a line says to say which is which', () => NOTE.test(www('')), true);
  check('both reach the main prompt', () => { feed(LOT); const d = lead(''); sb.__L = d; run('activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
    const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); return [/pre-owned 2026 Pilot Touring \(Radiant Red Metallic\)/.test(p), NOTE.test(p)]; }, [true, true]);
  check('other colors of their trim are marked too', () => line(www('', LOT, { said: 'Do you have one in white?' }), /in other colors/), '- The Touring in other colors: pre-owned 2026 Pilot Touring (Radiant Red Metallic). You may name these.');
  check('two new ones of one color are still counted together', () => line(www('', [LOT[0], U('H0004', '2026', 'Touring', 'Platinum White Pearl', 'new'), LOT[1]]), /IN STOCK/), '- The 2026 Pilot Touring: IN STOCK -- new 2026 Pilot Touring (Platinum White Pearl) x2; pre-owned 2026 Pilot Touring (Radiant Red Metallic).');
  check('only new ones here: marked new, and no line about pre-owned', () => { const t = www('', [LOT[0]]); return [/IN STOCK -- new 2026 Pilot Touring/.test(t), NOTE.test(t)]; }, [true, false]);

  console.log(' 2. control: a lead that says it gets the list it had:');
  check('New: the new one only, no mark, no line', () => { const t = www('New'); return [line(t, /IN STOCK/), NOTE.test(t)]; }, ['- The 2026 Pilot Touring: IN STOCK -- 2026 Pilot Touring (Platinum White Pearl).', false]);
  check('Used: the pre-owned ones only, no line; only the certified one is marked (v9.7.943)', () => { const t = www('Used'); return [line(t, /IN STOCK/), NOTE.test(t)]; }, ['- The Pilot Touring: IN STOCK -- 2026 Pilot Touring (Radiant Red Metallic); certified pre-owned 2026 Pilot Touring (Platinum White Pearl).', false]);

  console.log(' 3. the text rewrite is told the same:');
  check('new and pre-owned here: said apart, and never call a pre-owned one new', () => rewrite(''),
    'Our live inventory has 3 Honda Pilot Tourings: 2 pre-owned (model year 2026) and 1 new (model year 2026) in stock. Keep the first draft\'s sentence that we have them, with the color it names and whether it is new or pre-owned, and never call a pre-owned one new. One of them is certified pre-owned: keep the first draft\'s "certified" on the one it names, and never call any other one certified. Never say a particular one is ready for a test drive, held or set aside for them.');
  check('the only one here is pre-owned: it says so', () => /^Our live inventory has one pre-owned Honda Pilot Touring \(model year 2026\) in stock\. .*never call a pre-owned one new\./.test(rewrite('', [LOT[1]])), true);
  check('control: only new ones, or a lead that says used -> the line as it was', () => [rewrite('', [LOT[0]]), rewrite('Used', [LOT[1]])].map(t => /^Our live inventory has one 2026 Honda Pilot Touring in stock\. Keep the first draft's sentence that we have one, with the color it names\. Never/.test(t)), [true, true]);
}

// ---- the Data Tool ----
console.log('\ndatatool/index.html');
const DT = path.join(__dirname, '..', 'datatool', 'index.html'), dt = fs.readFileSync(DT, 'utf8'), F = require(path.join(__dirname, '..', 'tools', 'vauto-gmail-feed', 'Code.gs'));
const pick = (name) => (dt.match(new RegExp('^function ' + name + '\\(.*$', 'm')) || [''])[0];
const T = {}; try { vm.runInNewContext([pick('get'), pick('newUsedOf'), pick('invKinds')].join('\n') + '\nout.nu = newUsedOf; out.kinds = invKinds;', { out: T }); } catch (e) { T.err = e.message; }
const MARKS = ['N', 'n', ' New ', 'U', 'used', 'USED ', '', null, undefined, 'X', 'CPO', 0];
check('it reads a mark exactly as the Gmail feed does', () => [MARKS.map(T.nu), MARKS.map(T.nu).join() === MARKS.map(F._newUsed).join()], [['new', 'new', 'new', 'used', 'used', 'used', null, null, null, null, null, null], true]);
check('a file is counted by its cars\' marks, under the header as vAuto writes it', () => T.kinds([{ 'New/Used': 'N' }, { 'New/Used': 'N' }, { 'new/used': 'U' }, { 'New/Used': '' }]), { n: 2, u: 1 });
check('a file with no New/Used column counts nothing (it is refused when dropped)', () => [T.kinds([{ VIN: 'x', Vehicle: '2026 Honda Pilot', Odometer: 5 }]), /if\(!k\.n&&!k\.u\)\{msg\('inv-msg','Skipped <b>'\+f\.name\+'<\/b> — it has no New\/Used column/.test(dt)], [{ n: 0, u: 0 }, true]);
check('each car\'s condition is its own mark; one with none is left out and named', () => [/const kind=newUsedOf\(get\(r,'New\/Used'\)\);\s*if\(!kind\)\{unmarked\.push\(/.test(dt), /const condition=\(kind==='used'&&certified\)\?'cpo':kind;/.test(dt)], [true, true]);
check('the old guess (model year against the calendar, certified rate) is gone', () => /invDetectPool|CUR_YEAR/.test(dt), false);

console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
