#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('color-and-instead-951.test.js');
// (v9.7.951) TWO FIXES FROM THE 12/30 REPORT. Owner, 12/31: "Build 9.7.951 with both fixes".
//  1. A color we have is said wherever they asked for it (Honda Lafayette lead 3136618141: blue asked for one message earlier, two blue ones on the
//     list, and the email said "I'm checking on a blue Civic LX").
//  2. When they turn down the car, the text and the email both ask, once, what they would like instead (Audi Lafayette lead 3137353224: the question
//     was only in the email's subject line).
// Executes the shipped populateFromData, buildUserPrompt, generateAll, _lpBuildSmsRefinePrompt and the helpers. Placeholder data only.
//
// Usage: node tests/color-and-instead-951.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: color-and-instead-951.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 1200)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 30, 19, 9);   // Wednesday 12/30/2026, 1:09 PM Central
const clock = (sb, at) => { sb.__FIX = at || NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const U = (stock, y, make, model, color, x) => Object.assign({ stock, vin: 'XXXXXXXXXXX' + stock.replace(/\D/g, '').padStart(6, '0'), vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: 'new', certified: false, class: 'SUV', body: '', color: color || 'White', interior: 'Black Cloth', odometer: 5, daysOnLot: 24, price: 30000 }, x);
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===', NEWLEAD = '[12/30/2026 7:40 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const lead = x => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 0, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '77521',
  lastInboundMsg: '', lastOutboundMsg: '', history: NEWLEAD, conversationBrief: NEWLEAD, context: NEWLEAD, autoLeadId: '3000000951', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Edmunds', vehicle: '2027 Toyota RAV4 LE', condition: 'New',
  stockNum: '', vin: '', isInTransit: false, outboundSends: [], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 0 } }, x);
const hist = (h, x) => Object.assign({ history: h, conversationBrief: h, context: h }, x);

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
const NEW1 = '[12/29/2026 1:00 PM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const msg = (d, t, b, ti) => '[' + d + '] [' + t + '] ' + (ti || ((t === 'AGENT' ? 'Outbound' : 'Inbound') + ' Text Message')) + '\n  ' + b + '\n';
// ---- fix 1: a silver 2027 Civic LX on the lead, and the color asked for in the newest message or in one before it
const C = (s, m, p, x) => U(s, '2027', 'Honda', m, p, Object.assign({ class: 'CAR' }, x));
const OWN = C('H0100', 'Civic LX', 'Solar Silver Metallic'), RED = C('H0103', 'Civic LX', 'Rallye Red'), BLUE = C('H0101', 'Civic LX', 'Blue Lagoon Pearl'), BLUE2 = C('H0102', 'Civic LX', 'Blue Lagoon Pearl');
const civic = o => { o = o || {}; const w = o.want || 'blue', last = o.last || 'What would my payment be with good credit?', h = msg('12/30/2026 9:40 AM', 'CUSTOMER', last) + msg('12/29/2026 3:00 PM', 'CUSTOMER', o.ask || 'I want the blue one') + msg('12/29/2026 2:00 PM', 'AGENT', 'Test, the Civic LX is here.') + NEW1;
  const block = 'IDENTIFIED CUSTOMER CONCERNS\nCOLOR — THE CUSTOMER HAS MOVED OFF THE UNIT ON THE LEAD: they asked for ' + w.toUpperCase() + '. The vehicle of interest on file is Silver. If you cannot confirm a ' + w + ' one is here, say plainly that you are checking on a ' + w + ' one and will confirm — never fall back to the Silver unit as the offer.\n';
  return lead(Object.assign({ history: h, conversationBrief: 'FOLLOW-UP: read the full transcript\nTotal CRM entries: 4\n' + block + 'CONVERSATION TRANSCRIPT (newest first):\n' + h, context: '', dealerId: '24399', store: 'Community Honda Lafayette', vehicle: '2027 Honda Civic LX', stockNum: 'H0100', vin: OWN.vin, _pdUnitStock: 'H0100', color: 'Solar Silver Metallic',
    leadSource: 'Dealer Website', convState: 'active-follow-up', leadAgeDays: 1, hasOutbound: true, hasCustomerReply: true, totalNoteCount: 4, lastInboundMsg: last, lastOutboundMsg: 'Test, the Civic LX is here.', customerStatedColor: w, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1, lastInboundAgeDays: 0 } }, o.x)); };
const L = (p, rx) => p.split('\n').map(s => s.trim()).filter(l => rx.test(l));
const have = p => (L(p, /REQUESTED COLOR (?:IN STOCK|ON ITS WAY)/).filter(l => /THEY ASKED FOR/.test(l))[0] || '(none)');
const CHECK = /say plainly that you are checking on a \w+ one and will confirm/;
// ---- fix 2: the Rogue on the lead, and what the customer said about it
const ROGUE = U('T0100', '2023', 'Nissan', 'Rogue SV', 'Pearl White', { condition: 'used', odometer: 30000 }), HELLO = 'Hi Test, thanks for your interest in the 2023 Nissan Rogue SV!';
const rogue = (say, o) => { o = o || {}; const h = (o.after || '') + msg('12/30/2026 8:05 AM', 'CUSTOMER', say, 'Email reply from prospect') + (o.none ? '' : msg('12/30/2026 7:45 AM', 'AGENT', o.prev || HELLO, 'Outbound Email Message')) + NEWLEAD;
  return lead(Object.assign(hist(h), { dealerId: '21135', store: 'Audi Lafayette', leadSource: 'Cargurus', vehicle: '2023 Nissan Rogue SV', condition: 'Used', stockNum: 'T0100', vin: ROGUE.vin, _pdUnitStock: 'T0100', convState: 'negative-reply', hasOutbound: true, hasCustomerReply: true, lastInboundMsg: say, totalNoteCount: 3, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1, lastInboundAgeDays: 0 } }, o.x)); };
const ASK = 'What are you looking for instead?', bodyOf = e => e.replace(/^Subject:[^\n]*\n+/, ''), count = (t, s) => t.split(s).length - 1, flat = t => t.replace(/\s*\n\s*/g, ' / ');

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  // ---------------------------------------------------------------- 1
  console.log(' 1. a color we have is said wherever they asked for it:');
  const P = (d, lot, o) => panel(f, d, lot, o);
  const e1 = P(civic(), [OWN, RED, BLUE, BLUE2]);
  check('blue asked for one message earlier, two here: the prompt says we have it, by the paint as written, with the count', () => have(e1.p).split(' This holds')[0], '✅ REQUESTED COLOR IN STOCK — THEY ASKED FOR BLUE AND WE HAVE IT HERE (today\'s inventory has been checked): 2027 Honda Civic LX in Blue Lagoon Pearl (2 of them).');
  check('...their newest message is answered first, and it is said once in the text and in the email', () => /Answer their newest message first, then say plainly, once, in the text and in the email, that we have it here/.test(have(e1.p)), true);
  check('...the page reader\'s "say plainly that you are checking on a blue one" is gone; "We have one here" stands there', () => [CHECK.test(e1.p), /We have one here: say so \(see REQUESTED COLOR IN STOCK\)\. Never fall back to the Silver unit as the offer/.test(e1.p)], [false, true]);
  check('...the car on the lead is told apart by its paint, and no "no blue one"', () => [/The car on the lead is Solar Silver Metallic, a different car: never call it blue/.test(have(e1.p)), /NO BLUE ONE/.test(e1.p)], [true, false]);
  check('...no stock number in the answer', () => /H0\d{3}/.test(have(e1.p)), false);
  const e2 = P(civic({ last: 'Do you have it in blue?', ask: 'Hi' }), [OWN, RED, BLUE]);
  check('asked in the newest message: the same answer, once, without "answer their newest message first"', () => [L(e2.p, /REQUESTED COLOR IN STOCK —/).length, /This holds whichever message they asked it in\. Say plainly, once/.test(have(e2.p)), CHECK.test(e2.p)], [1, true, false]);
  const none = P(civic(), [OWN, RED]);
  check('control: none in blue -> "NO BLUE ONE IN STOCK IN THAT TRIM ... we don\'t have one in blue right now"', () => [have(none.p), /NO BLUE ONE IN STOCK IN THAT TRIM: [^\n]*"we don't have one in blue right now"/.test(none.p), CHECK.test(none.p)], ['(none)', true, false]);
  const trim = P(civic(), [OWN, RED, C('H0104', 'Civic Sport', 'Blue Lagoon Pearl', { price: 27000 }), C('H0108', 'Civic EX-L', 'Blue Lagoon Pearl', { price: 34000 })]);
  check('blue in other trims only: the no is about the LX, the cheaper trim may be named, the other never', () => (L(trim.p, /^NO BLUE ONE IN STOCK/)[0] || '').replace(/ -- never[\s\S]*?a blue one\./, ' ...'),
    'NO BLUE ONE IN STOCK IN THAT TRIM: today\'s inventory has been checked. Say so plainly, once ("we don\'t have the LX in blue right now") ... That is about the trim they asked for, not the whole model: we do have blue in another trim. A lower trim: 2027 Honda Civic Sport in Blue Lagoon Pearl. You may mention it as an option; do not push it. One is in a trim you do NOT name: say only that we do have other options in blue, and offer to go over them. This outranks any line in this prompt that says to check on one and confirm.');
  const used = P(civic(), [OWN, RED, U('H0105', '2023', 'Honda', 'Civic LX', 'Aegean Blue', { condition: 'used' })]);
  check('a pre-owned blue one is not the answer to a new-car lead', () => [have(used.p), /NO BLUE ONE IN STOCK/.test(used.p)], ['(none)', true]);
  const hid = P(civic(), [OWN, RED, C('H0106', 'Civic LX', 'Still Night Pearl')]);
  check('a paint whose name does not say its color: it is named and judged before any "we don\'t have one"', () => [/NOTHING IN THAT TRIM IS WRITTEN AS BLUE, BUT ONE PAINT NAME HERE DOES NOT SAY THE COLOR: Still Night Pearl\. Judge the color each name describes\. If one of them is blue, we have it/.test(hid.p), /NO BLUE ONE IN STOCK/.test(hid.p), CHECK.test(hid.p)], [true, false, false]);
  const hidLast = P(civic({ last: 'Do you have it in blue?', ask: 'Hi' }), [OWN, RED, C('H0106', 'Civic LX', 'Still Night Pearl')]);
  check('...asked in the newest message: the same, once', () => [L(hidLast.p, /^NOTHING IN THAT TRIM IS WRITTEN AS BLUE/).length, /ONE IN STOCK/.test(hidLast.p)], [1, false]);
  const own = P(civic({ x: { color: 'Blue Lagoon Pearl' } }), [C('H0100', 'Civic LX', 'Blue Lagoon Pearl'), BLUE2]);
  check('the car on the lead is already that color: no second blue one is brought in', () => have(own.p), '(none)');
  check('paused, exit, or a list older than this grab: nothing is asserted', () => [P(civic({ x: { convState: 'pause', hasPauseSignal: true } }), [OWN, BLUE]), P(civic({ x: { convState: 'exit', hasExitSignal: true } }), [OWN, BLUE]), P(civic(), [OWN, BLUE], { stale: true })].map(q => have(q.p)), ['(none)', '(none)', '(none)']);
  const gone = P(civic(), [RED, BLUE]);
  check('their own car is off the list: WHAT WE HAVE answers, once, and the "checking on" line points to it', () => [have(gone.p), /They asked about the 2027 Civic LX in blue\./.test(gone.p), /We have it here: say so \(see WHAT WE HAVE\)\. Never fall back/.test(gone.p), CHECK.test(gone.p)], ['(none)', true, true, false]);
  check('"grey" is gray', () => /AND WE HAVE IT HERE [^\n]*in Meteorite Gray Metallic/.test(have(P(civic({ want: 'gray', ask: 'I want the grey one' }), [OWN, C('H0107', 'Civic LX', 'Meteorite Gray Metallic')]).p)), true);
  const TY = (s, m, p, x) => U(s, '2027', 'Toyota', m, p, x), cross = { dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2027 Toyota Corolla Cross LE', stockNum: 'T0200', vin: 'XXXXXXXXXXX000200', _pdUnitStock: 'T0200', color: 'Silver' };
  const way = P(civic({ x: cross }), [TY('T0200', 'Corolla Cross LE', 'Silver'), TY('T0201', 'Corolla Cross LE', 'Blue Crush Metallic', { stock: '' }), TY('T0202', 'Corolla LE', 'Blue')]);
  check('the only blue one is on its way (Toyota, a VIN and no stock number): on its way, can be reserved, never here; a Corolla is no Corolla Cross',
    () => [/REQUESTED COLOR ON ITS WAY — THEY ASKED FOR BLUE: none in that trim is here today, and we have one on the way to us: 2027 Toyota Corolla Cross LE in Blue Crush Metallic\./.test(have(way.p)), /that we can reserve it for them before it gets here\. Never that it is here/.test(have(way.p)), /REQUESTED COLOR IN STOCK/.test(way.p), CHECK.test(way.p)], [true, true, false, false]);
  const both = P(civic({ x: cross }), [TY('T0200', 'Corolla Cross LE', 'Silver'), TY('T0201', 'Corolla Cross LE', 'Blue Crush Metallic', { stock: '' }), TY('T0203', 'Corolla Cross LE', 'Blue Crush Metallic')]);
  check('...one here and one on its way: the one here is the answer, not counted with the other', () => /WE HAVE IT HERE \([^)]*\): 2027 Toyota Corolla Cross LE in Blue Crush Metallic\./.test(have(both.p)), true);
  const again = P(civic(), [OWN, RED]); again.run('globalThis.__INV.push(' + JSON.stringify(BLUE) + '); _lpValueFactCache["24399"].inv.units = globalThis.__INV; leadContext = ""; populateFromData(globalThis.__L);');
  check('the list arrives with a blue one after a first pass that had none: the second pass says we have it', () => /REQUESTED COLOR IN STOCK/.test(String(again.run('leadContext'))) && !/NO BLUE ONE/.test(String(again.run('leadContext'))), true);

  const left = P(civic(), [OWN, RED, BLUE]); left.run('globalThis.__INV = globalThis.__INV.filter(function (u) { return u.stock !== "H0101"; }); _lpValueFactCache["24399"].inv.units = globalThis.__INV; leadContext = ""; populateFromData(globalThis.__L);');
  check('...and when the blue one has left the list by the second pass, nothing carries over: not the prompt, not the finished draft', () => [/REQUESTED COLOR IN STOCK/.test(String(left.run('leadContext'))), /NO BLUE ONE IN STOCK/.test(String(left.run('leadContext'))), left.run('!!globalThis.__L._lpColorHaveSaid')], [false, true, false]);
  const D = { sms: 'Test, I can go over payments with you. I\'m checking on a blue Civic LX and will confirm. Would that help?\nAgent', email: 'Hi Test,\n\nYour payment depends on the down payment.\n\nI\'m checking on a blue Civic LX and will confirm shortly.\n\nWould you like to go over it?\n\nAgent Name' };
  const d1 = await e1.draft(D);
  check('a finished draft that still says "I\'m checking on a blue Civic LX": the text and the email say we have it', () => [/checking/.test(d1.sms + d1.email), count(d1.sms, 'We have the 2027 Honda Civic LX here in Blue Lagoon Pearl.'), count(d1.email, 'We have the 2027 Honda Civic LX here in Blue Lagoon Pearl.')], [false, 1, 1]);
  check('...the rest of it stands', () => [/I can go over payments with you\./.test(d1.sms), /Would that help\?/.test(d1.sms), /Your payment depends on the down payment\./.test(d1.email)], [true, true, true]);
  check('...and the text rewrite is told', () => /━━━ WE HAVE THE COLOR THEY ASKED FOR ━━━\nThey asked for blue, and we have it here: the 2027 Honda Civic LX in Blue Lagoon Pearl\. The text says so once/.test(d1.rewriteAsked), true);
  const d0 = await none.draft(D);
  check('control: none in blue -> the draft is left as written', () => /I'm checking on a blue Civic LX/.test(d0.email), true);
  const ens = (t, ch, x) => { e1.sb.__t = t; e1.sb.__c = ch || 'text'; e1.sb.__h = Object.assign({ want: 'blue', words: ['blue'], name: '2027 Honda Civic LX', color: 'Blue Lagoon Pearl', isWay: false }, x); return e1.run('typeof _lpColorHaveEnsure === "function" ? _lpColorHaveEnsure(globalThis.__t, globalThis.__c, { _lpColorHaveSaid: globalThis.__h }) : "(absent)"'); };
  check('a sentence that also carries a payment, or is about what THEY are looking for, is not touched', () => ['I\'m checking on your payment for the blue Civic LX.', 'I know you\'re looking for a blue one.', 'I\'m checking on the trade value.', 'We\'re looking forward to showing you the blue one.'].map(s => ens(s) === s), [true, true, true, true]);
  check('already said in the draft: the "checking" sentence goes, it is not said twice', () => ens('Test, we have the 2027 Civic LX here in Blue Lagoon Pearl. I\'ll confirm the blue one is ready.').trim(), 'Test, we have the 2027 Civic LX here in Blue Lagoon Pearl.');
  check('a question stays a question; the subject line is put right too', () => [ens('Would you like me to look for a blue one?'), ens('Subject: Checking on a blue Civic LX\n\nHi Test,\n\nThanks.', 'email').split('\n')[0]], ['We have the 2027 Honda Civic LX here in Blue Lagoon Pearl. Would you like to hear more about it?', 'Subject: 2027 Honda Civic LX in Blue Lagoon Pearl']);
  check('on its way: the sentence says that', () => ens('Test, I\'m checking on a blue one.', 'text', { isWay: true }), 'Test, the 2027 Honda Civic LX in Blue Lagoon Pearl is on its way to us, and we can reserve it for you.');

  // ---------------------------------------------------------------- 2
  console.log(' 2. they turned down the car: what would they like instead, once, in both:');
  const r1 = P(rogue('Not interested'), [ROGUE]), DCL = p => L(p, /THEY SAID THIS ONE DOES NOT WORK FOR THEM \(/)[0] || '(none)';
  check('"Not interested" to our message about the Rogue: a no to this car, ask once in the text and in the body of the email', () => [/It is a no to this car, not to us, and it is not a pause: they have turned down the Rogue\./.test(DCL(r1.p)), /ask ONCE what they are looking for instead: a real question in the text AND in the body of the email\. A subject line does not count as asking\./.test(DCL(r1.p))], [true, true]);
  check('...no visit ask, no times, and the store note stops saying to present it', () => [/VISIT DECISION FOR THIS MESSAGE: no visit ask and no appointment times in this message -- the DECLINE/.test(r1.p), /SUGGESTED APPOINTMENT TIMES \(/.test(r1.p), /VEHICLE NOTE: They turned down the Rogue/.test(r1.p), /Say "we have it here" or "it is here and available to see"/.test(r1.p)], [true, false, true, false]);
  check('...and nothing argues with it: no first reach-out invitation or warm line about the car, no "give before you ask", no "concrete question"', () => [/FIRST REACH-OUT — /.test(r1.p), /THE WARM LINE OPENS/.test(r1.p), /GIVE BEFORE YOU ASK/.test(r1.p), /CONCRETE QUESTION:/.test(r1.p), /SPECIAL TRIP FOR THIS CUSTOMER/.test(r1.p)], [false, false, false, false, false]);
  const AUTO = 'By: Virtual Assistant\n  ' + HELLO, bot = P(rogue('Not interested', { prev: AUTO }), [ROGUE]), botOk = P(rogue('Thank you', { prev: AUTO }), [ROGUE]);
  check('...only the automated assistant has written so far: still no first reach-out invitation (a customer who did not turn it down gets one)', () => [/FIRST REACH-OUT — /.test(bot.p), /ask ONCE what they are looking for instead/.test(DCL(bot.p)), /FIRST REACH-OUT — /.test(botOk.p)], [false, true, true]);
  const far = P(rogue('Not interested', { x: { customerZip: '71301', customerState: 'LA' } }), [ROGUE]), farOk = P(rogue('Thank you', { x: { customerZip: '71301', customerState: 'LA' } }), [ROGUE]), DIST = /A VISIT IS A SPECIAL TRIP FOR THIS CUSTOMER|^\s*- CONTEXT: Customer is interested in/m;
  check('...far away in the same state: the distance block asks for nothing either', () => [DIST.test(far.p), /THEY TURNED DOWN THIS CAR \(see[^\n]*the distance treatment asks for NOTHING here/.test(far.p), /because this lead is exiting/.test(far.p), DIST.test(farOk.p)], [false, true, false, true]);
  const CORO = U('T0100', '2027', 'Toyota', 'Corolla LE', 'White'), coro = say => P(rogue(say, { prev: 'Hi Test, thanks for your interest in the 2027 Toyota Corolla LE!', x: { dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2027 Toyota Corolla LE', condition: 'New', vin: CORO.vin, customerZip: '71301', customerState: 'LA' } }), [CORO]), out = coro('Not interested'), outOk = coro('Thank you');
  check('...out of state: no special-trip invitation, no video walkaround, nothing about transport', () => [out, outOk].map(q => [/A VISIT IS A SPECIAL TRIP FOR THIS CUSTOMER/.test(q.p), /When transport IS the real next step/.test(q.p), /no invitation, no video walkaround or photos of it, no numbers on it and nothing about getting it to them/.test(q.p)]), [[false, false, true], [true, true, false]]);
  check('...the ban on closing them out stands (we are asking, not leaving)', () => /DO NOT OFFER TO CLOSE THIS LEAD OUT/.test(r1.p), true);
  const SENT = { sms: 'Test, understood. The Rogue isn\'t the right fit. What kind of vehicle are you looking for instead?\nAgent', email: 'Hi Test,\n\nUnderstood, the 2023 Nissan Rogue isn\'t of interest. I\'m here as your Audi Concierge if I can help.\n\nAgent Name\nAudi Concierge\nAudi Lafayette' };
  const s1 = await r1.draft(SENT);
  check('the draft that went out (the question only in the subject): the email body now asks it, once, before the wish and the signature', () => [count(bodyOf(s1.email), '?'), /if I can help\. \/ What are you looking for instead\? \/ (?:Happy New Year! \/ )?Agent Name/.test(flat(s1.email))], [1, true]);
  check('...and the text, which asked in its own words, is not given a second question', () => [count(s1.sms, '?'), s1.sms.indexOf(ASK)], [1, -1]);
  check('...the text rewrite is told to keep the question', () => /On 12\/30 they turned down the Rogue\. [^\n]*asks ONCE what they are looking for instead: that question stays in the text/.test(s1.rewriteAsked), true);
  const q2 = await r1.draft({ sms: 'Test, thanks for telling us, and I\'ll respect that.\nAgent', email: 'Hi Test,\n\nThanks for telling us about the Rogue.\n\nBest regards,\n\nAgent Name\nAudi Concierge\nAudi Lafayette' });
  check('the first draft (asked nothing): both ask once, ahead of the wish, the sign-off and the signature', () => [/^Test, thanks for telling us, and I'll respect that\. What are you looking for instead\?(?: \/|$)/.test(flat(q2.sms)), count(q2.sms, ASK), /about the Rogue\. \/ What are you looking for instead\? \/ (?:Happy New Year! \/ )?Best regards, \/ Agent Name/.test(flat(q2.email)), count(q2.email, ASK)], [true, 1, true, 1]);
  const oneLine = (t, ch) => { r1.sb.__t = t; r1.sb.__c = ch; return r1.run('typeof _lpInsteadEnsure === "function" ? _lpInsteadEnsure(globalThis.__t, globalThis.__c, globalThis.__L) : "(absent)"'); };
  check('a wish on the message\'s own line stays last; a question mark inside a link is not a question', () => [oneLine('Test, thanks for telling us. Happy New Year!\nAgent', 'text'), oneLine('Hi Test,\n\nThanks: https://example.com/a?b=1\n\nAgent Name\nAudi Lafayette', 'email')],
    ['Test, thanks for telling us. What are you looking for instead? Happy New Year!\nAgent', 'Hi Test,\n\nThanks: https://example.com/a?b=1\n\nWhat are you looking for instead?\n\nAgent Name\nAudi Lafayette']);
  check('...a wish in its own paragraph stays under the question, and the subject line is kept as it was', () => oneLine('Subject: Your note about the Rogue\n\nHi Test,\n\nThanks for telling us.\n\nHappy New Year!\n\nAgent Name\nAudi Lafayette', 'email'), 'Subject: Your note about the Rogue\n\nHi Test,\n\nThanks for telling us.\n\nWhat are you looking for instead?\n\nHappy New Year!\n\nAgent Name\nAudi Lafayette');
  check('...a close-out keeps its own question', () => { r1.run('window._lpCoNow = { pick: { key: "file", passed: [], sent: [] } };'); const t = 'Test, thanks for telling us.\nAgent', g = oneLine(t, 'text') === t; r1.run('window._lpCoNow = null;'); return g; }, true);

  const pitch = 'Test, thanks for telling us. Would 2:00 PM or 4:00 PM work to come see the Rogue? Want to stop by for a test drive?\nAgent';
  check('a draft whose only question invites them to see the car they said no to: that question gives way, and only one is asked', () => [oneLine(pitch, 'text'), oneLine('Hi Test,\n\nThanks for telling us.\n\nWould you like to come in and see it?\n\nAgent Name', 'email')],
    ['Test, thanks for telling us. What are you looking for instead?\nAgent', 'Hi Test,\n\nThanks for telling us.\n\nWhat are you looking for instead?\n\nAgent Name']);
  check('...any other question stands, and so does the one Add Appt asked for', () => { const t = 'Test, thanks. Is it the size or the color?\nAgent', t2 = 'Test, thanks. Is it the size or the color? Would 2:00 PM work to see it?\nAgent', g = [oneLine(t, 'text') === t && oneLine(t2, 'text') === t2]; r1.run('globalThis.__AA = _lpAddApptOn; _lpAddApptOn = function () { return true; };'); g.push(oneLine(pitch, 'text') === pitch); r1.run('_lpAddApptOn = globalThis.__AA;'); return g; }, [true, true]);

  const say = (t, o) => { r1.sb.__R = rogue(t, o); const r = r1.run('_lpTheyDeclined(globalThis.__R)'); return !r ? '-' : !r.car ? 'old rule' : r.ask ? 'ask' : r.asked ? 'asked since' : 'said no to help'; }, all = (a, o) => a.map(t => say(t, o));
  check('ways to turn down the car', () => all(['I\'m not interested in the Rogue', 'No thanks, not interested', 'Hi, I am not interested. Thank you', 'not interested in that one', 'I don\u2019t want the Rogue', 'I\u2019ll pass on the Rogue', 'That\'s not what I\'m looking for', 'It\u2019s not for me', 'The Rogue isn\u2019t for me', 'Not interested in the Rogue. The Rogue rode too rough.', 'I changed my mind about the Nissan Rogue', 'Not interested\nSent from my iPhone', 'Not interested On Wed, Dec 30, 2026 at 7:45 AM Audi Lafayette wrote: Hi Test, would you like to come see the Rogue?']), Array(13).fill('ask'));
  check('they ask, or say what they want instead: that is answered, nothing is added', () => all(['I\'m not interested in the Rogue. Do you have any Q5s?', 'Not interested in the Rogue, looking for a truck', 'Not interested in the Rogue but I like the Q5', 'I want a black one, not interested in the white', 'Not interested in the Rogue. A Q5 maybe', 'Not interested in the Rogue. Tundra maybe', 'Not interested, black only', 'Not interested in the Rogue. Who is this?', 'Is the Rogue still available?']), Array(9).fill('-'));
  check('they are done, or it is not now: no question', () => all(['Not interested, I bought one already', 'Not interested right now', 'Not interested in the Rogue anymore', 'Not interested, stop texting me']), Array(4).fill('-'));
  check('the no is to something else: money, a trade, a visit, a time', () => all(['I\'m not interested in the Rogue, the payment is too high', 'Not interested in trading my car', 'not interested in coming in', 'That\'s not what I wanted to pay', 'Not interested in financing', 'That time is not good for me']), Array(6).fill('-'));
  check('a bare "not interested" follows what our last message was about: an appraisal or a survey is not the car', () => [say('Not interested', { prev: 'I can appraise your Jeep when you come see the Rogue.' }), say('Not interested', { prev: 'Would you take a short survey?' }), say('Not interested', { prev: 'We are having a holiday event this weekend. Want to join us?' }), say('Not interested in the Rogue', { prev: 'I can appraise your Jeep.' }), say('Not interested', { none: 1 })], ['-', '-', '-', 'ask', 'ask']);
  check('asked once: we asked since, or they already said no to our help -> not asked again', () => [say('Not interested', { after: msg('12/30/2026 9:00 AM', 'AGENT', 'What are you looking for instead?') }), say('No, not interested', { prev: 'Can I help you find something else?' })], ['asked since', 'said no to help']);
  check('exit, pause, an appointment set, or the store changed the car on the lead: not read this way', () => [{ hasExitSignal: true }, { convState: 'pause' }, { hasApptSet: true }, { voiSwap: true }].map(x => say('Not interested', { x })), ['-', '-', '-', '-']);
  check('a Corolla Cross is not a Corolla', () => ['Not interested in the Corolla Cross', 'Not interested in the Corolla'].map(t => say(t, { x: { vehicle: '2027 Toyota Corolla Cross LE' } })), ['ask', '-']);
  check('the 874 rule stands: "I don\'t think that will work" may ask, and nothing is forced', () => say('Thank you but I don\u2019t think that will work.'), 'old rule');
  const since = P(rogue('Not interested', { after: msg('12/30/2026 9:00 AM', 'AGENT', 'Thanks for telling us. What are you looking for instead?') }), [ROGUE]), s3 = await since.draft({ sms: 'Test, we\'re here to help.\nAgent', email: 'Hi Test,\n\nWe\'re here to help.\n\nAgent Name\nAudi Lafayette' });
  check('we asked and they have not answered: the prompt says not to ask it again, and the draft is left alone', () => [/We already asked what they would like instead, and they have not answered: do not ask that again/.test(DCL(since.p)), count(s3.sms + s3.email, ASK)], [true, 0]);
  const swap = P(rogue('Not interested', { x: { voiSwap: { fromStock: 'T0099', toStock: 'T0100' } } }), [ROGUE]), w1 = await swap.draft({ sms: 'Test, thanks for telling us.\nAgent', email: 'Hi Test,\n\nThanks for telling us.\n\nAgent Name' });
  check('the store has since changed the car on the lead: the prompt and the finished draft read it the same way (the panel hands both the change)', () => [DCL(swap.p), count(w1.sms + w1.email, ASK)], ['(none)', 0]);
  const kia = P(rogue('Not interested in the Sportage', { x: { dealerId: '6190', store: 'Community Kia Baytown', vehicle: '2026 Kia Sportage LX', condition: 'New', stockNum: 'K0100', vin: 'XXXXXXXXXXX000100', _pdUnitStock: 'K0100' }, prev: 'Test, the Sportage LX is here.' }), [U('K0100', '2026', 'Kia', 'Sportage LX', 'White')]), k1 = await kia.draft({ sms: 'Test, thanks for telling us.\nAgent', email: 'Hi Test,\n\nThanks for telling us.\n\nAgent Name' });
  check('every store, new or pre-owned', () => [/they have turned down the Sportage\./.test(DCL(kia.p)), count(k1.sms, ASK), count(bodyOf(k1.email), ASK)], [true, 1, 1]);
  const plain = P(rogue('Is it still available?', { x: { convState: 'active-follow-up' } }), [ROGUE]), p1 = await plain.draft({ sms: 'Test, the Rogue is here.\nAgent', email: 'Hi Test,\n\nThe Rogue is here.\n\nAgent Name' });
  check('control: a customer who did not turn it down -> no such line, no such question', () => [DCL(plain.p), count(p1.sms + p1.email, ASK)], ['(none)', 0]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
