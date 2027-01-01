#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('four-fixes-949.test.js');
// (v9.7.949) FOUR FIXES FROM THE 12/29 REPORT. Owner, 12/29: "Build 9.7.949 with all four fixes".
//  1. A weekday and the date beside it agree (Toyota Baytown lead 3137034158 was offered "Thursday, January 2", a Saturday).
//  2. What we have is said when the lead's own car is not on our list, or when they name another trim on the phone (leads 3137130500, 3137014372).
//  3. "Toyota Cross" is the Corolla Cross (lead 3137192786), and a model with a two-word name is that model alone.
//  4. Our first text opens on its warm line after a call, and with the No Appt chip too (leads 3137100344, 3137130500, 3137225094).
// Executes the shipped generateAll, populateFromData, buildUserPrompt, _lpHouseGuard, _lpBuildSmsRefinePrompt and the helpers. Placeholder data only.
//
// Usage: node tests/four-fixes-949.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: four-fixes-949.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 1200)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 29, 21, 17);   // Tuesday 12/29/2026, 3:17 PM Central
const clock = (sb, at) => { sb.__FIX = at || NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const U = (stock, y, make, model, color, x) => Object.assign({ stock, vin: 'XXXXXXXXXXX' + stock.replace(/\D/g, '').padStart(6, '0'), vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: 'new', certified: false, class: 'SUV', body: '', color: color || 'White', interior: 'Black Cloth', odometer: 5, daysOnLot: 24, price: 30000 }, x);
const TOYOTA = [U('T0001', '2027', 'Toyota', 'RAV4 LE', 'Ice Cap'), U('T0002', '2027', 'Toyota', 'RAV4 XLE Premium', 'Cloud'), U('T0003', '2027', 'Toyota', 'RAV4 XLE Premium', 'Pearl'), U('T0004', '2027', 'Toyota', 'RAV4 XSE', 'Underground'), U('T0005', '2027', 'Toyota', 'RAV4 Limited', 'Pearl'),
  U('T0006', '2027', 'Toyota', 'Corolla LE', 'White'), U('T0007', '2027', 'Toyota', 'Corolla Cross LE', 'Red Crystal'), U('T0008', '2027', 'Toyota', 'Corolla Cross LE', 'Pearl'), U('T0009', '2027', 'Toyota', 'Corolla Cross XLE', 'Jet Black'), U('T0010', '2027', 'Toyota', 'Grand Highlander XLE', 'Midnight Black'), U('T0011', '2023', 'Toyota', 'RAV4 LE', 'Blue', { condition: 'used', odometer: 30000 })];
const KIA = [U('K0001', '2026', 'Kia', 'K5 GT-Line', 'Runway Red'), U('K0002', '2027', 'Kia', 'K5 GT-Line', 'Aurora Black Pearl'), U('K0003', '2027', 'Kia', 'K5 GT-Line', 'Aurora Black Pearl'), U('K0004', '2027', 'Kia', 'K5 GT', 'Yacht Blue'), U('K0005', '2027', 'Kia', 'K4 LXS', 'Snow White Pearl'), U('K0006', '2027', 'Kia', 'K4 LXS', 'Steel Gray')];
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===', NEWLEAD = '[12/29/2026 11:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const lead = x => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 0, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '77521',
  lastInboundMsg: '', lastOutboundMsg: '', history: NEWLEAD, conversationBrief: NEWLEAD, context: NEWLEAD, autoLeadId: '3000000949', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Edmunds', vehicle: '2027 Toyota RAV4 LE', condition: 'New',
  stockNum: '', vin: '', isInTransit: false, outboundSends: [], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 0 } }, x);
const hist = (h, x) => Object.assign({ history: h, conversationBrief: h, context: h }, x);
const called = (note, x, title) => lead(Object.assign(hist('[12/29/2026 11:20 AM] [CALL NOTE] ' + (title || 'Outbound phone call (Contacted)') + '\n  By: Rep Name\n  ' + note + '\n' + NEWLEAD), { convState: 'call-followup', totalNoteCount: 1 }, x));
const OFF = { stockNum: 'T0999', vin: 'XXXXXXXXXXX900001', _pdUnitStock: 'T0999' };   // a stock number and VIN on no list
const KOFF = { dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Dealer Website - Contact Us', stockNum: 'K0999', vin: 'XXXXXXXXXXX900002', _pdUnitStock: 'K0999' };
const stalled = x => { const ds = ['12/22', '12/15', '12/08', '12/01'], B = 'Test, are you still looking for a K5 GT-Line?', h = ds.map(d => '[' + d + '/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + B + '\n').join('') + '[11/16/2026 9:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
  return lead(Object.assign(hist(h), KOFF, { convState: 'active-follow-up', leadAgeDays: 43, hasOutbound: true, _isStalled: true, totalNoteCount: 5, lastOutboundMsg: B, outboundSends: ds.map(d => ({ ms: Date.parse(d + '/2026 9:10 AM'), title: 'Outbound Text Message', body: B })), relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 4 }, vehicle: '2026 Kia K5 GT-Line', color: 'Aurora Black Pearl' }, x)); };

// one panel: loads the build, the lots and the lead. stale: the list in hand is older than this grab's request.
function panel(f, d, lot, o) {
  o = o || {}; const src = fs.readFileSync(f, 'utf8'), sb = loadPopup(f, { withAuth: true }), run = e => vm.runInContext(e, sb), logs = [], els = {};
  sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = (...a) => logs.push(a.join(' ')); sb.console.error = () => {}; clock(sb, o.now);
  const mk = id => { const cls = new Set(); return { id, value: '', textContent: '', innerHTML: '', disabled: false, style: {}, dataset: {}, className: '', classList: { add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, toggle() {}, contains(c) { return cls.has(c); } },
    setAttribute() {}, getAttribute() { return ''; }, addEventListener() {}, appendChild() {}, removeChild() {}, insertBefore() {}, focus() {}, click() {}, querySelector() { return mk('x'); }, querySelectorAll() { return []; }, get offsetWidth() { return 0; } }; };
  sb.document.getElementById = id => els[id] || (els[id] = mk(id));
  sb.__L = d; sb.__INV = lot; sb.__SOLDLOG = o.sold || []; sb.__STALE = !!o.stale;
  run('_lpSoldFeeds.sold = { units: globalThis.__SOLDLOG }; _lpSoldFeeds.deal = { units: [] }; _lpSoldFeeds.fetchedAt = Date.now(); (function(){ var c = _lpValueFactCache; ["6189","6190","6191","24399","21135"].forEach(function(k){ var own = k === String(globalThis.__L.dealerId);'
    + ' c[k] = { inv: { units: own ? globalThis.__INV : [] }, invRaw: { units: own ? globalThis.__INV : [], generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - (globalThis.__STALE ? 9000 : 1000), _settled: true }; if (own) _lpApplySoldFilter(k); }); })();'
    + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _leadProProfile = { name: "Agent Name", firstName: "Agent", title: "Internet Sales Coordinator", persona: "bdc", phone: "(555) 010-0199" }; window._leadProProfile = _leadProProfile;'
    + '_lpLoadClickPath = function () { return Promise.resolve(null); }; activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0; window._activeLeadId = globalThis.__L.autoLeadId; lastScrapedData = globalThis.__L; populateFromData(globalThis.__L);');
  const json = x => ({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(x))), text: () => Promise.resolve('') }), reply = x => json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(x) }] } }] });
  let cur = null; const seen = [];
  sb.fetch = (u, q) => { const b = q && q.body ? String(q.body) : ''; if (!/"contents"/.test(b) || !cur) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null), text: () => Promise.resolve('') });
    const rw = /ALREADY been written and is going out/.test(b); seen.push([rw ? 'rewrite' : 'draft', b]); return Promise.resolve(reply(rw ? { sms: cur.rewrite || cur.sms } : { sms: cur.sms, subject: 'Your RAV4', email: cur.email, voicemail: 'Hi Test, this is Agent.' })); };
  sb.setTimeout = (fn, ms) => (ms > 0 && ms <= 3500) ? setTimeout(fn, 1) : 0;
  const val = k => String((els['output-' + k] || {}).value || '');
  const P = { sb, run, logs, d, prompt: () => String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))),
    async draft(r) { cur = r; seen.length = 0; logs.length = 0; await Promise.race([run('generateAll()'), new Promise(ok => setTimeout(ok, 6000))]);
      const body = b => { try { return JSON.parse(b).contents.map(c => c.parts.map(p => p.text).join('\n')).join('\n'); } catch (e) { return b; } };
      return { sms: val('sms'), email: val('email'), rewriteAsked: seen.filter(s => s[0] === 'rewrite').map(s => body(s[1]))[0] || '', outcome: run('window._lpRefineOutcome') }; } };
  P.p = o.noPrompt ? '' : P.prompt(); return P;
}
const line = (p, rx) => p.split('\n').map(s => s.trim()).filter(l => rx.test(l))[0] || '(none)';
const stock = p => (p.match(/- (?:The [^\n]*?: IN STOCK -- |In stock: |We have the [^\n]*? available: )([^\n]*?)\.(?: Say it|\n)/) || ['', '(none)'])[1].replace(/, Black Cloth interior/g, '');
const HAVE = /WHAT WE HAVE IN THE ([^\n]*?) RIGHT NOW/, have = p => (p.match(HAVE) || ['', '(none)'])[1];

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8');

  console.log(' 1. a weekday and the date beside it agree:');
  const g = panel(f, lead({ autoLeadId: '3000000950' }), TOYOTA, { noPrompt: true }), guard = (t, x) => { g.sb.__T = t; g.sb.__X = Object.assign({ hasApptSet: false, apptDetails: '', lastInboundMsg: '', context: '', conversationBrief: '' }, x); g.run('Object.assign(lastScrapedData, globalThis.__X)'); return g.run('_lpHouseGuard(globalThis.__T, "sms")'); };
  check('the text that went out: "Thursday, January 1" becomes New Year\'s Eve, not "Thursday, January 2"', () => guard('Would Thursday, January 1 at 10:30 AM or 1:30 PM work better?'), 'Would Thursday, December 31 at 10:30 AM or 1:30 PM work better?');
  check('...and "Thursday, January 2" as written', () => guard('I have Thursday, January 2 at 10:30 AM or 1:30 PM available.'), 'I have Thursday, December 31 at 10:30 AM or 1:30 PM available.');
  check('a real pair on the closed day: the day and the date move together', () => guard('Would Friday, January 1 at 10:30 AM work?'), 'Would Saturday, January 2 at 10:30 AM work?');
  check('the weekday stands, and the date moves to it', () => [guard('How is Thursday, January 8 at 2:15 PM?'), guard('How is Tuesday 1/6 at 2:15 PM?'), guard('How is Wed, Jan 7th at 2:15 PM?')], ['How is Thursday, January 7 at 2:15 PM?', 'How is Tuesday 1/5 at 2:15 PM?', 'How is Wed, Jan 6th at 2:15 PM?']);
  check('the customer named the date: the date stands', () => [guard('Friday, January 9 at 10:15 AM works.', { lastInboundMsg: 'The 9th works for me' }), guard('Friday, January 9 at 10:15 AM works.', { lastInboundMsg: 'Friday works for me' }), guard('Friday, January 9 at 10:15 AM works.', { lastInboundMsg: 'Friday the 9th works for me' })], ['Saturday, January 9 at 10:15 AM works.', 'Friday, January 8 at 10:15 AM works.', 'Friday, January 8 at 10:15 AM works.']);
  check('the day we are closed never wins', () => [guard('Can you come in Sunday, January 9 at 11:00 AM?'), guard('Can you come in Sunday, January 4 at 11:00 AM?'), guard('The paperwork will be ready Friday, January 2.'), guard('Can you come in Sunday, January 1 at 11:00 AM?')], ['Can you come in Saturday, January 9 at 11:00 AM?', 'Can you come in Monday, January 4 at 11:00 AM?', 'The paperwork will be ready Saturday, January 2.', 'Can you come in Saturday, January 2 at 11:00 AM?']);
  check('their appointment is the one that stands', () => guard('See you Tuesday, January 6 at 3:00 PM.', { hasApptSet: true, apptDetails: 'Appointment 1/6/2027 3:00 PM' }), 'See you Wednesday, January 6 at 3:00 PM.');
  check('a date something ends or closes on stands', () => [guard('That offer ends Sunday, January 4.'), guard('We are closed Thursday, January 1.')], ['That offer ends Monday, January 4.', 'We are closed Friday, January 1.']);
  check('today\'s date with yesterday\'s weekday: today', () => guard('I have Monday, December 29 at 4:15 PM open.'), 'I have Tuesday, December 29 at 4:15 PM open.');
  check('a later Friday is not the closed one: the day and its date stay as written', () => { const T = ['Friday, January 8 at 10:15 AM works.', 'How is Friday 1/8 at 2:15 PM?', 'Would Saturday, January 9 at 10:15 AM or Friday, January 8 at 2:15 PM work?', 'Friday the 8th at 2:15 PM?']; return T.map(t => guard(t)).filter((t, i) => t !== T[i]); }, []);
  check('...and the closed Friday still moves, alone or beside the later one', () => [guard('Would Friday at 2:15 PM work?'), guard('Would Friday at 2:15 PM or Friday, January 8 at 2:15 PM work?'), guard('Would Friday or Saturday, January 2 at 10:30 AM work?')], ['Would Saturday at 2:15 PM work?', 'Would Saturday at 2:15 PM or Friday, January 8 at 2:15 PM work?', 'Would Saturday, January 2 at 10:30 AM work?']);
  check('Spanish', () => [guard('¿Le funciona el jueves, 8 de enero a las 2:15 PM?'), guard('¿Le funciona el jueves, 7 de enero a las 2:15 PM?')], ['¿Le funciona el jueves, 7 de enero a las 2:15 PM?', '¿Le funciona el jueves, 7 de enero a las 2:15 PM?']);
  const same = ['Would Wednesday, December 30 at 10:15 AM or 1:30 PM work better?', 'Would Saturday, January 2 at 10:30 AM work?', 'We spoke on Friday, December 28.', 'Your visit on Monday, March 9 of last year', 'It has a Thursday 3rd row special', 'I have 2:15 and 3:30 open today. Which works better?', 'Take a look at the 1/2 ton Tundra on Saturday.', 'See you Thursday, January 7th.'];
  check('nothing else changes: a real pair, a past date, no date, a number that is no date', () => same.map(t => guard(t)).filter((t, i) => t !== same[i]), []);
  check('the console says what moved', () => { g.logs.length = 0; guard('How is Thursday, January 8 at 2:15 PM?'); return g.logs.filter(l => /LP DAY DATE DIAG/.test(l)).map(l => l.replace(/^.*agree: /, '')); }, ['Thursday, January 8 -> Thursday, January 7']);
  const cal = panel(f, lead({ autoLeadId: '3000000951' }), TOYOTA).p;
  check('the prompt lists the dates past the first week, open days only', () => [/next Wednesday = Wednesday 1\/6/.test(cal), /Later open days: Thu 1\/7, Fri 1\/8, Sat 1\/9, Mon 1\/11/.test(cal), /Never work out a weekday or a date yourself/.test(cal)], [true, true, true]);
  const dd = panel(f, lead({ autoLeadId: '3000000952', leadSource: 'Gubagoo - Chat' }), TOYOTA);
  const ddr = await dd.draft({ sms: 'Test, thanks for reaching out. Would Thursday, January 1 at 10:30 AM or 1:30 PM work better?', email: 'Hi Test,\n\nThanks for reaching out. I have Thursday, January 1 at 10:30 AM or 1:30 PM available. Which works better?' });
  check('a whole draft: the text and the email give the same real day', () => [(ddr.sms.match(/Thursday, \w+ \d+/) || [''])[0], (ddr.email.match(/Thursday, \w+ \d+/) || [''])[0]], ['Thursday, December 31', 'Thursday, December 31']);

  console.log(' 2. what we have, in place of a car that is not on our list:');
  const k4 = panel(f, lead(Object.assign({}, KOFF, { vehicle: '2027 Kia K4 LXS' })), KIA);
  check('a first touch: the same trim here is the answer', () => [have(k4.p), stock(k4.p), k4.d._lpOwnElse, k4.d._lpLikeHere], ['2027 K4', '2027 K4 LXS (Snow White Pearl); 2027 K4 LXS (Steel Gray)', 'not-here', { name: '2027 Kia K4 LXS', n: 2 }]);
  check('...never the exact car, and never that it sold', () => /The exact car on the lead is not on our list today\. Never say that one is here, and never say it sold, is gone or is on its way\./.test(k4.p), true);
  check('...the status and presence lines agree with it, and nothing says to confirm the unit', () => [/that exact car is not on our list today, but we have others like it on the lot/.test(line(k4.p, /^VEHICLE ON LEAD/)), /WHAT WE HAVE lists is on our lot and ready to see/.test(line(k4.p, /^PRESENCE LANGUAGE/)), /offer to confirm the exact unit|NOT confirmed available/.test(k4.p)], [true, true, false]);
  check('...the invitation is to see those, with two times', () => [/A warm invitation that follows from it: come see and drive one of the ones we have here/.test(k4.p), /whose place on the lot is not confirmed/.test(k4.p), /SUGGESTED APPOINTMENT TIMES \(/.test(k4.p)], [true, false, true]);
  const k4one = panel(f, lead(Object.assign({}, KOFF, { vehicle: '2027 Kia K4 LXS' })), KIA.filter(u => u.stock !== 'K0006'));
  check('one of them: said as one', () => [/but we have one like it on the lot \(see WHAT WE HAVE\)\. Talk about that one/.test(k4one.p), /come see and drive the one we have here/.test(k4one.p)], [true, true]);
  const k5 = panel(f, stalled(), KIA);
  check('a stalled lead: the ones in the color of theirs, in the next model year', () => [stock(k5.p), /We have the 2027 K5 GT-Line available/.test(k5.p), /Our inventory confirms these/.test(k5.p), /SIMILAR VEHICLES/.test(k5.p)], ['2027 K5 GT-Line (Aurora Black Pearl) x2', true, true, false]);
  const k5sold = panel(f, stalled(), KIA, { sold: ['K0002', 'K0003'].map(s => ({ stock: s, status: 'sold', date: '2026-12-26', vehicle: '2027 Kia K5 GT-Line' })) });
  check('...those sold: what is left, and that none is that color', () => [stock(k5sold.p), /The one on the lead is Aurora Black Pearl, and none of these is that color/.test(k5sold.p)], ['2026 K5 GT-Line (Runway Red)', true]);
  const asked = panel(f, stalled(Object.assign(hist('[12/28/2026 9:00 AM] [CUSTOMER] Inbound Text Message\n  I only want it in white\n[11/16/2026 9:00 AM] [' + SUB + ']\n  Submitted.\n'), { lastInboundMsg: 'I only want it in white', hasCustomerReply: true })), KIA);
  check('they asked for a color we do not have: nothing is claimed, and never "none in stock"', () => [asked.d._lpOwnElse, have(asked.p), /NONE in stock/.test(asked.p)], ['', '(none)', false]);
  const base = Object.assign({}, KOFF, { vehicle: '2027 Kia K4 LXS' }), own = x => { const q = panel(f, lead(Object.assign({}, base, x)), (x && x.__o && x.__o.lot) || KIA, x && x.__o); return [q.d._lpOwnElse, have(q.p)]; };
  check('on our list, or active in VinSolutions: that car is the answer, as before', () => [own({ stockNum: 'K0005', _pdUnitStock: 'K0005', vin: '' }), own({ _pdStatus: 'A' })], [['', '(none)'], ['', '(none)']]);
  check('on its way, no longer active, pre-owned, another trim only, or sold: as before', () => [own({ stockNum: '', isInTransit: true }), own({ inventoryWarning: true }), own({ condition: 'Used' }), own({ vehicle: '2027 Kia K4 EX' }), own({ __o: { sold: [{ stock: 'K0999', status: 'sold', date: '2026-12-26', vehicle: '2027 Kia K4 LXS' }] , lot: KIA.concat([U('K0999', '2027', 'Kia', 'K4 LXS', 'Red')]) } })].map(r => r[0]), ['', '', '', '', '']);
  check('a VIN and no stock number, on no list', () => own({ stockNum: '', _pdUnitStock: '' }), ['not-here', '2027 K4']);
  check('a pre-owned car is one of a kind: another like it is not the answer', () => own({ condition: 'Used', __o: { lot: KIA.concat([U('K0011', '2027', 'Kia', 'K4 LXS', 'Red', { condition: 'used', odometer: 4000 })]) } }), ['', '(none)']);
  check('no other trim is named in its place', () => { const q = panel(f, lead(Object.assign({}, base, { color: 'Snow White Pearl' })), KIA.concat([U('K0012', '2027', 'Kia', 'K4 LX', 'Snow White Pearl', { price: 26000 }), U('K0013', '2027', 'Kia', 'K4 EX', 'Snow White Pearl')])), i = q.p.indexOf('WHAT WE HAVE IN THE'); return [stock(q.p), /K4 (?:LX|EX)\b/.test(q.p.slice(i, i + 1800)), /lower trim|trim above/i.test(q.p.slice(i, i + 1800))]; }, ['2027 K4 LXS (Snow White Pearl)', false, false]);
  check('that VIN is on our list: as before', () => own({ stockNum: '', _pdUnitStock: '', vin: 'XXXXXXXXXXX000005' })[0], '');
  check('(updated v9.7.950) in the sold log and gone from the list: it reads as sold, so nothing is hedged and it is not "that exact car is not on our list"', () => { const q = panel(f, lead(base), KIA, { sold: [{ stock: 'K0999', vin: 'XXXXXXXXXXX900002', status: 'sold', date: '2026-12-01', vehicle: '2027 Kia K4 LXS' }] }); return [q.d._lpOwnElse, have(q.p), /never say it sold, is gone or is on its way/.test(q.p)]; }, ['', '(none)', false]);
  const bot = { hasOutbound: true, totalNoteCount: 1, outboundSends: [{ ms: NOW - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Kia\nThanks for reaching out. Would Wednesday at 10:00 AM or Wednesday at 2:00 PM work for you?' }] };
  bot.lastOutboundMsg = bot.lastSubstantiveOutboundMsg = bot.outboundSends[0].body;
  const kb = panel(f, lead(Object.assign({}, base, bot)), KIA), kf = panel(f, lead(Object.assign({}, base, bot, { customerZip: '71301' })), KIA), ka = panel(f, lead(Object.assign({}, base, bot, { leadSource: 'AI Buying Signals' })), KIA);
  const T2 = p => [/^Option: \d/m.test(p), /LIGHT ASK, NO TIMES/.test(p), /APPOINTMENT TIMES WITHHELD/.test(p)];
  check('only the assistant has written: two times to see those, no light ask', () => T2(kb.p), [true, false, false]);
  check('...a customer a long way off, or an AI Buying Signals lead: no times, as before', () => [T2(kf.p)[0], T2(ka.p)[0]], [false, false]);
  const kc = panel(f, lead(Object.assign({}, base, { leadSource: 'CarGurus' })), KIA), ko = panel(f, lead(Object.assign({}, base, { leadSource: 'Autobytel' })), KIA), NC = /NOT confirmed (?:here|by|available)|confirm the vehicle is here|presence on the lot is NOT confirmed/;
  check('no line says otherwise: far away, CarGurus, another marketplace', () => [kf, kc, ko, kb].map(q => (q.p.match(NC) || ['none'])[0]), ['none', 'none', 'none', 'none']);
  check('...and each says to talk about the ones we have', () => [/ask LIGHTLY: say what we have here \(see WHAT WE HAVE\)/.test(kf.p), /interested in the 2027 Kia K4 LXS\. Say what we have here/.test(kf.p), /show them the ones we have here \(see WHAT WE HAVE\)/.test(kc.p), /Tell them what we have here \(see WHAT WE HAVE\)/.test(ko.p)], [true, true, true, true]);
  check('they asked for pricing: the numbers, and one of those to drive', () => { kb.run('globalThis.__bj = _lpBuyingJourney; _lpBuyingJourney = function () { return { stage: "ASKED FOR PRICING", evidence: "test" }; };'); kb.sb.__D = kb.d; const i = kb.run('_lpFirstReachWarm(globalThis.__D).invite'); kb.run('_lpBuyingJourney = globalThis.__bj'); return i; },
    'you will have the numbers ready to go over, and they can see and drive one of the ones we have here (the INVENTORY line lists them) -- never the exact car on the lead');
  check('Audi Lafayette keeps its own rule', () => { const q = panel(f, lead(Object.assign({}, OFF, { dealerId: '21135', store: 'Audi Lafayette', vehicle: '2027 Audi Q5 Premium' })), [U('A0001', '2027', 'Audi', 'Q5 Premium', 'Glacier White')]); return q.d._lpOwnElse; }, '');
  check('the list in hand is from before this grab: nothing is claimed', () => panel(f, lead(base), KIA, { stale: true }).d._lpOwnElse, '');

  console.log('    ...and a trim they named on the phone:');
  const rav = panel(f, called('Spoke with customer. Interested in the RAV4 XLE Premium. Wants to come in.', OFF), TOYOTA);
  check('the trim from the call, not the one on the lead', () => [stock(rav.p), /On the phone they asked about the 2027 RAV4 XLE Premium; the lead lists the LE\./.test(rav.p), /do not ask whether it is the trim they want/.test(rav.p)], ['2027 RAV4 XLE Premium (Cloud); 2027 RAV4 XLE Premium (Pearl)', true, true]);
  const both = panel(f, called('Interested in the RAV4 XLE Premium.', { stockNum: 'T0001', _pdUnitStock: 'T0001' }), TOYOTA);
  check('their own car is here too: both are said', () => [both.d._lpOwnElse, /^INVENTORY: Vehicle is confirmed in inventory/m.test(both.p), stock(both.p)], ['call-trim', true, '2027 RAV4 XLE Premium (Cloud); 2027 RAV4 XLE Premium (Pearl)']);
  const ct = (note, veh) => { rav.sb.__N = called(note, { vehicle: veh || '2027 Toyota RAV4 LE' }); return rav.run('_lpCallTrim(globalThis.__N, globalThis.__INV)'); };
  check('read however it is written', () => ['wants rav4 xle premium', 'looking at the XLE Premium', 'RAV4 hybrid XSE in gray', 'wants the Limited RAV4'].map(n => ct(n)), ['XLE Premium', 'XLE Premium', 'XSE', 'Limited']);
  check('not read: their own car, one they do not want, two of them, an everyday word, the lead\'s own trim, no trim', () => ['has a 2019 RAV4 XSE to trade', 'does not want the RAV4 XSE', 'RAV4 XSE or XLE Premium', 'on a limited budget', 'RAV4 limited budget', 'has limited hours this week', 'wants the RAV4 LE', 'will call back'].map(n => ct(n)), ['', '', '', '', '', '', '', '']);
  check('only from the call this text follows', () => { rav.sb.__N = lead(hist('[12/29/2026 11:20 AM] [CALL NOTE] Outbound phone call (Contacted)\n  By: Rep Name\n  RAV4 XSE\n' + NEWLEAD, { convState: 'active-follow-up' })); return rav.run('_lpCallTrim(globalThis.__N, globalThis.__INV)'); }, '');
  check('a trim named on the phone that we do not have: never "none in stock"', () => { const q = panel(f, called('Interested in the RAV4 XSE.', OFF), TOYOTA.filter(u => !/XSE/.test(u.vehicle)).concat([U('T0020', '2027', 'Toyota', 'RAV4 XSE', 'Red', { condition: 'used' })])); return [q.d._lpOwnElse, /NONE in stock/.test(q.p)]; }, ['', false]);
  const asks = rf => { rf.sb.__D = rf.d; return rf.run('_lpBuildSmsRefinePrompt("Test, thanks for talking with us. We have the RAV4 XLE Premium here in Cloud.", "Hi Test, thanks for talking with us.", globalThis.__D)'); };
  check('the rewrite is told to keep it', () => [/Our live inventory has 2 of the 2027 Toyota RAV4 XLE Premium in stock/.test(asks(rav)), /The exact car on the lead is a different one/.test(asks(rav)), /Our live inventory has 2 of the 2027 Toyota RAV4 XLE Premium in stock/.test(asks(both)), /The exact car on the lead is a different one/.test(asks(both)), /Our live inventory has 2 of the 2027 Kia K5 GT-Line in stock/.test(asks(k5))], [true, true, true, false, true]);
  check('...and may name a color that is on the lot, not one that is not', () => { k4.sb.__D = k4.d; const nf = t => k4.run('_lpRewriteNewFacts("Test, we have the K4 LXS here.", ' + JSON.stringify(t) + ', "We have the K4 LXS here.", globalThis.__D)').length; return [nf('Test, we have the K4 LXS here in Red.') > 0, nf('Test, we have the K4 LXS here in Steel Gray.')]; }, [true, 0]);

  console.log(' 3. "Toyota Cross" is the Corolla Cross, and a two-word model is that model alone:');
  const cross = panel(f, called('Already drove one. Looking for the LE.', { vehicle: '2027 Toyota Cross LE', vehicleRaw: '2027 Toyota Cross LE', leadSource: 'Dealers WebSite' }), TOYOTA);
  check('the lead reads Corolla Cross, and the ones we have are the answer', () => [cross.d.vehicle, have(cross.p), stock(cross.p), /Toyota Cross/.test(cross.p)], ['2027 Toyota Corolla Cross LE', '2027 COROLLA CROSS', '2027 Corolla Cross LE (Red Crystal); 2027 Corolla Cross LE (Pearl)', false]);
  const M = v => cross.run('_lpFullModelName(' + JSON.stringify(v) + ')');
  check('said once, in any case, and nothing else is touched', () => [M('2027 Toyota Corolla Cross LE'), M('2027 TOYOTA CROSS XLE'), M('2027 Toyota Crown'), M('Honda Crosstour'), M('')], ['2027 Toyota Corolla Cross LE', '2027 TOYOTA Corolla CROSS XLE', '2027 Toyota Crown', 'Honda Crosstour', '']);
  check('they name it in their own words', () => cross.run('_lpModelsIn("do you have a Toyota Cross?").map(function (x) { return x.name; }).join()'), 'corolla cross');
  const avail = (v, x) => { const h = '[12/29/2026 11:10 AM] [CUSTOMER] Inbound Text Message\n  Do you have one available?\n' + NEWLEAD, q = panel(f, lead(Object.assign(hist(h), { vehicle: v, lastInboundMsg: 'Do you have one available?', hasCustomerReply: true, convState: 'active-follow-up' }, x)), TOYOTA); return [have(q.p), stock(q.p)]; };
  check('no trim on the lead: the ones we have, never "NONE in stock"', () => [avail('2027 Toyota Corolla Cross'), avail('2027 Toyota Grand Highlander')], [['2027 COROLLA CROSS', '2027 Corolla Cross LE (Red Crystal); 2027 Corolla Cross LE (Pearl); 2027 Corolla Cross XLE (Jet Black)'], ['2027 GRAND HIGHLANDER', '2027 Grand Highlander XLE (Midnight Black)']]);
  check('a trim named on the phone, on a two-word model', () => { const q = panel(f, called('Interested in the Corolla Cross XLE.', Object.assign({}, OFF, { vehicle: '2027 Toyota Corolla Cross LE' })), TOYOTA); return [have(q.p), stock(q.p), /they asked about the 2027 Corolla Cross XLE; the lead lists the LE\./.test(q.p)]; }, ['2027 COROLLA CROSS', '2027 Corolla Cross XLE (Jet Black)', true]);
  check('a Corolla lead is not shown a Corolla Cross', () => avail('2027 Toyota Corolla'), ['2027 COROLLA', '2027 Corolla LE (White)']);

  console.log(' 4. our first text opens on its warm line after a call, and with No Appt:');
  const FB = { leadSource: 'Facebook', stockNum: 'T0001', _pdUnitStock: 'T0001' }, fb = panel(f, called('Still looking. Credit concerns.', FB), TOYOTA);
  const warm = (P, sms, email) => { P.sb.__S = sms; P.sb.__E = email || ''; return P.run('_lpWarmFirst(globalThis.__S, globalThis.__E, lastScrapedData)'); };
  check('after our call: a late thank-you moves up', () => warm(fb, 'Test, the white RAV4 LE is here. Thanks for reaching out on Facebook. Would you like to see it?'), 'Test, thanks for reaching out on Facebook. The white RAV4 LE is here. Would you like to see it?');
  check('...one the email has and the text lost goes in; one in neither is not made up', () => [warm(fb, 'Test, the white RAV4 LE is here. Would you like to see it?', 'Hi Test,\n\nThanks for talking with us today. The RAV4 is here.'), warm(fb, 'Test, the white RAV4 LE is here. Would you like to see it?', 'Hi Test,\n\nThe RAV4 is here.')], ['Test, thanks for talking with us today. The white RAV4 LE is here. Would you like to see it?', 'Test, the white RAV4 LE is here. Would you like to see it?']);
  check('the prompt and the rewrite are told', () => [/THIS IS OUR FIRST TEXT AND EMAIL SINCE THE CALL\. Each opens, right after their name, on one warm line/.test(fb.p), /THIS IS OUR FIRST TEXT SINCE THE CALL/.test(asks(fb))], [true, true]);
  const kind = (d, chip) => { fb.sb.__K = d; fb.run('window._lpRegenChipKey = ' + JSON.stringify(chip || '')); const k = fb.run('_lpWarmOpenKind(globalThis.__K)'); fb.run('window._lpRegenChipKey = ""'); return k; };
  check('which messages', () => [kind(called('Talked.', FB)), kind(called('Talked.', FB, 'Inbound phone call')), kind(called('Talked.', { leadSource: 'Phone Up' }, 'Inbound phone call')), kind(lead(FB), 'no-appt'), kind(lead(FB)), kind(lead(FB), 'shorter')], ['after-call', 'after-call', 'called', 'no-appt', '', '']);
  check('not when we have written since, with an appointment set, a step back, a showroom visit, or a car they lost', () => { const h = '[12/29/2026 2:00 PM] [AGENT] Outbound Text Message\n  Test, great talking with you.\n[12/29/2026 11:20 AM] [CALL NOTE] Outbound phone call (Contacted)\n  By: Rep Name\n  Talked.\n' + NEWLEAD;
    return [kind(called('Talked.', Object.assign(hist(h), FB, { outboundSends: [{ ms: Date.UTC(2026, 11, 29, 20, 0), title: 'Outbound Text Message', body: 'Test, great talking with you.' }] }))), kind(called('Talked.', Object.assign({}, FB, { hasApptSet: true }))), kind(called('Talked.', Object.assign({}, FB, { hasPauseSignal: true }))), kind(called('Talked.', { leadSource: 'Showroom' }))]; }, ['', '', '', '']);
  const na = panel(f, lead({ leadSource: 'CarGurus', stockNum: 'T0001', _pdUnitStock: 'T0001' }), TOYOTA); na.run('window._lpNoApptLeadId = "3000000949"; window._lpRegenChipKey = "no-appt"'); const nap = na.prompt();
  const nar = await na.draft({ sms: 'Test, the 2027 Toyota RAV4 LE is here in Ice Cap. Thanks for asking about it through CarGurus. Would you like a video walkaround?', email: 'Hi Test,\n\nThanks for asking about the RAV4 through CarGurus. It is here. Would you like a video walkaround?' });
  check('No Appt on a first message: told in the prompt, and the text opens warm', () => [/THIS IS OUR FIRST MESSAGE ON THIS LEAD, and it still opens warm with no appointment in it/.test(nap), nar.sms.split('\n')[0].split(/(?<=[.!?])\s+/)[0], /THIS IS OUR FIRST TEXT ON THIS LEAD/.test(nar.rewriteAsked)], [true, 'Test, thanks for reaching out through CarGurus.', true]);
  const keep = await na.draft({ sms: 'Test, thanks for reaching out through CarGurus. The RAV4 LE is here in Ice Cap. Would you like a video walkaround?', rewrite: 'Test, the RAV4 LE you found on CarGurus is here in Ice Cap. Would you like a video walkaround of it?', email: 'Hi Test,\n\nThanks for reaching out through CarGurus. It is here. Would you like a video walkaround?' });
  check('a rewrite that drops the warm line does not ship', () => /^Test, thanks for reaching out through CarGurus\./.test(keep.sms) && na.logs.some(l => /dropped its warm line/.test(l)), true);
  check('neither instruction is on any other lead', () => /FIRST TEXT AND EMAIL SINCE THE CALL|it still opens warm with no appointment/.test(k4.p + k5.p + cal), false);
}
console.log('\n' + (fail ? 'FAILED — ' : '') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
