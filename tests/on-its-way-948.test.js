#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('on-its-way-948.test.js');
// (v9.7.948) A CAR ON ITS WAY TO US: WHAT WE HAVE HERE IN THE MEANTIME, AND THE OFFER TO RESERVE IT. Owner, 12/29, on Toyota Baytown lead 3137234316 (a new
// Camry): "We can acknowledge other Camry options in the meantime or offer to secure the incoming one as well."
//  1. Which car is on its way does not change: a VIN and NO stock number. The owner had added that lead's stock number: "It should only be when we get a Vin
//     and no stock number".
//  2. The message says it is on its way, that we have others like it here to see and drive in the meantime, and that we can reserve theirs before it gets here.
//  3. The text rewrite keeps all three, and one that drops "on its way" does not ship.
// Executes the shipped generateAll, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt, _lpRefineSms and the helpers. Placeholder data only.
//
// Usage: node tests/on-its-way-948.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: on-its-way-948.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 1200)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 29, 21, 17);   // Tuesday 12/29/2026, 3:17 PM Central
const clock = sb => { sb.__FIX = NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const U = (stock, y, make, model, cond, price, color, x) => Object.assign({ stock, vin: 'XXXXXXXXXXX' + stock.replace(/\D/g, '').padStart(6, '0'), vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: cond, certified: cond === 'cpo', class: 'Sedan, Midsize', body: '', color: color || 'White', odometer: cond === 'new' ? 5 : 9000, daysOnLot: 24, price }, x);
const LE = U('T0001', '2027', 'Toyota', 'Camry LE', 'new', 30000, 'Ice Cap'), LE2 = U('T0002', '2027', 'Toyota', 'Camry LE', 'new', 30100, 'Reservoir Blue'), SE = U('T0003', '2027', 'Toyota', 'Camry SE', 'new', 32000, 'Heavy Metal'), XLE = U('T0004', '2027', 'Toyota', 'Camry XLE', 'new', 35000), XSE = U('T0005', '2027', 'Toyota', 'Camry XSE', 'new', 36000),
  COROLLA = U('T0006', '2027', 'Toyota', 'Corolla LE', 'new', 25000), USED = U('T0007', '2024', 'Toyota', 'Camry SE', 'used', 26000), TAGGED = U('T0008', '2027', 'Toyota', 'Camry LE', 'new', 30200, 'White', { inTransit: true });
const LOT = [LE, LE2, SE, XLE, XSE, COROLLA, USED, TAGGED];
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===', NEWLEAD = '[12/29/2026 3:05 PM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const lead = x => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 0, phone: '(555) 010-0199', email: 'test@example.com',
  lastInboundMsg: '', lastOutboundMsg: '', history: NEWLEAD, conversationBrief: NEWLEAD, context: NEWLEAD, autoLeadId: '3000000948', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Facebook', vehicle: '2027 Toyota Camry', condition: 'New',
  stockNum: '', vin: 'XXXXXXXXXXX900001', isInTransit: true, outboundSends: [], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 0 } }, x);
const later = (msg, x) => { const h = '[12/28/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + msg + '\n[12/27/2026 9:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
  return lead(Object.assign({ convState: 'active-follow-up', leadAgeDays: 2, hasOutbound: true, totalNoteCount: 1, lastOutboundMsg: msg, history: h, conversationBrief: h, context: h, outboundSends: [{ ms: Date.UTC(2026, 11, 28, 15, 10), title: 'Outbound Text Message', body: msg }], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1 } }, x)); };

// one panel: loads the build, the lots and the lead. stale: the list in hand is older than this grab's request.
function panel(f, d, lot, o) {
  o = o || {}; const src = fs.readFileSync(f, 'utf8'), sb = loadPopup(f, { withAuth: true }), run = e => vm.runInContext(e, sb), logs = [], els = {};
  sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = (...a) => logs.push(a.join(' ')); sb.console.error = () => {}; clock(sb);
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
    const rw = /ALREADY been written and is going out/.test(b); seen.push([rw ? 'rewrite' : 'draft', b]); return Promise.resolve(reply(rw ? { sms: cur.rewrite || cur.sms } : { sms: cur.sms, subject: 'Your 2027 Toyota Camry', email: cur.email, voicemail: 'Hi Test, this is Agent.' })); };
  sb.setTimeout = (fn, ms) => (ms > 0 && ms <= 3500) ? setTimeout(fn, 1) : 0;
  const val = k => String((els['output-' + k] || {}).value || '');
  const P = { sb, run, logs, d, prompt: () => String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))),
    async draft(r) { cur = r; seen.length = 0; logs.length = 0; await Promise.race([run('generateAll()'), new Promise(ok => setTimeout(ok, 6000))]);
      const body = b => { try { return JSON.parse(b).contents.map(c => c.parts.map(p => p.text).join('\n')).join('\n'); } catch (e) { return b; } };
      return { sms: val('sms'), email: val('email'), rewriteAsked: seen.filter(s => s[0] === 'rewrite').map(s => body(s[1]))[0] || '', outcome: run('window._lpRefineOutcome') }; } };
  P.p = P.prompt(); return P;
}
const line = (p, rx) => p.split('\n').map(s => s.trim()).filter(l => rx.test(l))[0] || '(none)';
const MT = /IN THE MEANTIME — WE HAVE OTHERS LIKE IT ON THE LOT TODAY: ([^.]*)\. Nearest to theirs: ([^.]*)\./, mt = p => { const m = p.match(MT); return m ? [m[1], m[2]] : ['(none)', '']; };
const NOTCONF = /NOT confirmed|confirm the exact unit|not confirmed on the lot/;

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8');

  console.log(' 1. which car is on its way: a VIN and no stock number:');
  const t = panel(f, lead(), LOT), k = panel(f, lead({ stockNum: 'T0999', isInTransit: false, _pdUnitStock: 'T0999', _pdStatus: '' }), LOT);
  check('a VIN and no stock number: on its way', () => [t.d.isInTransit, /VEHICLE STATUS: IN TRANSIT — this exact vehicle is on its way to us and is not here yet/.test(t.p)], [true, true]);
  check('with a stock number (the agent added one): as before, not on its way, and nothing said of a reservation', () => [k.d.isInTransit, /VEHICLE STATUS: IN TRANSIT/.test(k.p), MT.test(k.p), /reserve it for (?:you|them)/.test(k.p), /NOT confirmed available/.test(line(k.p, /^VEHICLE ON LEAD/))], [false, false, false, false, true]);
  check('the page reader still asks for a VIN and no stock number', () => /const isInTransit = !!\(vin && !stockNum && condition === 'New' && \(isToyotaStore \|\| isToyotaVehicle\) && !inventoryWarning\);/.test(src), true);

  console.log(' 2. what the message says about it:');
  check('others like it are here today: the model, and up to three, no two of one trim', () => mt(t.p), ['other Camry models', '2027 Toyota Camry LE (Ice Cap); 2027 Toyota Camry SE (Heavy Metal); 2027 Toyota Camry XLE (White)']);
  check('...with no price, no stock number and no count in it', () => { const l = line(t.p, /IN THE MEANTIME — WE HAVE/); return [/\$|T000\d/.test(l), /Never a price, a stock number or how many/.test(l), /never call one of them the one they asked about/.test(l)]; }, [false, true, true]);
  check('the invitation: on its way, we can reserve it, come see one in the meantime', () => line(t.p, /^3\. A warm invitation/),
    '3. A warm invitation that follows from it: say once, plainly, that the 2027 Toyota Camry is on its way to us and that we can reserve it for them before it gets here. It cannot be seen or driven yet: we have other Camry models here, so invite them to come see and drive one in the meantime and go over the details of theirs.');
  check('the warm line still opens it', () => /It opens the message, right after their name/.test(line(t.p, /^1\. One warm line/)), true);
  check('the two times are for one of the others, never for the one on its way', () => { const l = line(t.p, /^VISIT DECISION FOR THIS MESSAGE/); return [/two specific appointment times/.test(l), /what the visit is for: to see and drive one of the others like it we have here, and to go over the details of theirs -- never to see or drive the one on its way\./.test(l), /what will be ready for them/.test(l)]; }, [true, true, false]);
  check('the task and the inventory note agree', () => [/- The warm line opens a first message\. Then say plainly, once, that it is on its way to us, and that we can reserve it for them before it gets here\./.test(t.p), /- We have other Camry models here: invite them to see and drive one in the meantime \(see IN THE MEANTIME\)/.test(t.p), /What we do have here is under IN THE MEANTIME\./.test(line(t.p, /^INVENTORY/))], [true, true, true]);
  check('nothing calls it unconfirmed', () => [NOTCONF.test(t.p), /^PRESENCE LANGUAGE: This vehicle is on its way to us and is not here yet/.test(line(t.p, /^PRESENCE LANGUAGE/))], [false, true]);
  check('the reservation is offered once, plainly, with no push, deposit or terms', () => { const l = line(t.p, /VEHICLE STATUS: IN TRANSIT/); return [/offer that once, plainly \("we can reserve it for you before it gets here"\), on a first message too, and not again once a message of ours has/.test(l), /Say nothing about a deposit or terms/.test(l), /no "secure it", "lock it in"/.test(l)]; }, [true, true, true]);
  check('the standing rules say the same: a car here cannot be held, one on its way can be reserved, never "locking it in"', () => { const s = String(t.sb.__lp.buildSystemPrompt ? t.sb.__lp.buildSystemPrompt({}) : src); return [/that unit CAN be reserved for the customer before it gets here, and offering that once, plainly, is right\. The line: in-stock = cannot hold; on its way to us = can reserve\./.test(s), /locking it in before it lands/.test(s)]; }, [true, false]);

  console.log(' 3. what counts as one like it:');
  const has = (d, lot, o) => mt(panel(f, d, lot, o).p);
  check('another model, a used one, one vAuto tags in transit: none of them', () => has(lead(), [COROLLA, USED, TAGGED]), ['(none)', '']);
  check('...and then the invitation is to go over the details', () => { const p = panel(f, lead(), [COROLLA, USED]).p; return [/invite them to come in and go over the details so it is all ready when it arrives\.$/.test(line(p, /^3\. A warm invitation/)), /to go over the details of theirs so it is all ready when it arrives -- never to see or drive the one on its way/.test(line(p, /^VISIT DECISION/)), /- Invite them to go over the details, the numbers and their options now, so everything is ready when it arrives\./.test(p), /IN THE MEANTIME/.test(p)]; }, [true, true, true, false]);
  check('one of it (a used one beside it is not counted): "another"; the very same one: named in full, and first', () => [has(lead(), [SE, USED])[0], has(lead({ vehicle: '2027 Toyota Camry SE' }), LOT)], ['another Camry', ['another 2027 Toyota Camry SE', '2027 Toyota Camry SE (Heavy Metal); 2027 Toyota Camry LE (Ice Cap); 2027 Toyota Camry XLE (White)']]);
  check('one the sold log says is gone does not count', () => has(lead(), [SE], { sold: [{ stock: 'T0003', vehicle: SE.vehicle, store: '6189', condition: 'new', status: 'sold', statusText: 'Delivered', soldDate: '2026-12-28T18:05' }] }), ['(none)', '']);
  check('a list older than this grab says nothing', () => has(lead(), LOT, { stale: true }), ['(none)', '']);
  check('a Toyota not built yet has them too, and the reservation', () => { const q = panel(f, lead({ vin: 'XXXXXXXXXXX49T999' }), LOT); return [!!q.d._lpNotBuilt, mt(q.p)[0], /- We have other Camry models here: invite them to see and drive one in the meantime \(see IN THE MEANTIME\), and to go over the details of theirs\./.test(q.p), /Its color, trim and options are already set: never ask which color or trim they want for this one\. To the customer it is "on its way to us"[^\n]*offer that once, plainly/.test(q.p)]; }, [true, 'other Camry models', true, true]);
  check('a car on the lot gets none of this', () => { const q = panel(f, lead({ vehicle: SE.vehicle, stockNum: SE.stock, vin: SE.vin, isInTransit: false, _pdUnitStock: SE.stock, _pdStatus: 'A' }), LOT); return [/confirmed in stock/.test(line(q.p, /^VEHICLE ON LEAD/)), q.d._lpMeantime, MT.test(q.p), /reserve it for them/.test(q.p), /what will be ready for them/.test(line(q.p, /^VISIT DECISION/))]; }, [true, null, false, false, true]);

  check('a customer a long way out: the light invitation is to see one of the others, or to go over the details, never to see theirs', () => { const far = lot => { const p = panel(f, lead({ customerZip: '71301' }), lot).p; return [/theirs is on its way to us, so to come see other Camry models we have here in the meantime and go over the details of theirs/.test(p), /theirs is on its way to us, so to come go over the details, never to see it yet/.test(p)]; }; return [far(LOT), far([COROLLA])]; }, [[true, false], [false, true]]);

  console.log(' 4. later messages:');
  const fu = panel(f, later('Test, the 2027 Toyota Camry is on its way to us. Would you like to go over the details?'), LOT);
  check('a follow-up has them too, said once, and not a second time as SIMILAR VEHICLES', () => [mt(fu.p)[0], /If a message of ours already told them, do not say it again/.test(fu.p), /SIMILAR VEHICLES IN STOCK/.test(fu.p)], ['other Camry models', true, false]);
  check('we already said we do not have it: the older instruction stands alone', () => { const q = panel(f, later('Test, unfortunately we do not have the Camry right now.'), LOT); return [MT.test(q.p), /Agent already told/.test(q.p)]; }, [false, true]);
  check('a second fill of the panel changes nothing', () => { const q = panel(f, lead(), LOT); q.run('populateFromData(lastScrapedData)'); return [q.d.isInTransit, mt(q.prompt())[0]]; }, [true, 'other Camry models']);

  console.log(' 5. the text rewrite:');
  const D1 = 'Test, thanks for reaching out on Facebook about the 2027 Toyota Camry. It is on its way to us, and we can reserve it for you before it gets here. We have other Camry models here to see and drive in the meantime. Would 4:15 or 5:00 today work better?';
  const MAIL = 'Test,\n\nThanks for reaching out on Facebook about the 2027 Toyota Camry. It is on its way to us, and we can reserve it for you before it gets here. We also have other Camry models here that you can see and drive in the meantime. Would 4:15 or 5:00 today work better?\n\nAgent Name';
  const rw = async (rewrite, d, lot) => { const q = panel(f, d || lead(), lot || LOT), r = await q.draft({ sms: D1, email: MAIL, rewrite }); return { body: r.sms.replace(/\s+/g, ' '), email: r.email, asked: r.rewriteAsked, outcome: String(r.outcome || ''), logs: q.logs }; };
  const GOOD = 'Test, thanks for reaching out on Facebook about the 2027 Camry. It is on its way to us, and we can reserve it for you before it gets here. We have other Camry models on the lot today you can drive in the meantime. Would 4:15 or 5:00 work better?';
  const g = await rw(GOOD);
  check('it is told to keep all three', () => /Keep the first draft's sentence that it is on its way to us, that we can reserve it for them before it gets here, and that we have other Camry models here to see and drive in the meantime, where the first draft says so\./.test(g.asked), true);
  check('one that keeps them ships: "other Camry models on the lot" is not a claim that theirs is here', () => [g.body.indexOf('We have other Camry models on the lot today you can drive in the meantime') > -1, g.outcome], [true, 'shipped']);
  check('the email goes out with all of it as written', () => /It is on its way to us, and we can reserve it for you before it gets here\. We also have other Camry models here that you can see and drive in the meantime\./.test(g.email), true);
  const inst = await rw(GOOD.replace('We have other Camry models on the lot today you can drive in the meantime', 'Other Camry models are in stock and ready to drive in the meantime'));
  check('...nor is "other Camry models are in stock and ready to drive"', () => [/Other Camry models are in stock/.test(inst.body), inst.outcome], [true, 'shipped']);
  const drop = await rw('Test, thanks for reaching out on Facebook about the 2027 Camry. We have other Camry models here to see and drive. Would 4:15 or 5:00 work better?');
  check('one that leaves out "on its way" does not ship, and the outcome says why', () => [/It is on its way to us/.test(drop.body), drop.outcome], [true, 'held:on-its-way']);
  const here = await rw('Test, thanks for reaching out on Facebook about the 2027 Camry. The one on its way is in stock. Would 4:15 or 5:00 work better?');
  check('one that says theirs is in stock still does not ship', () => [/in stock/.test(here.body), /^held:new-fact:presence/.test(here.outcome)], [false, true]);
  check('only the part about the others is set aside: a claim that theirs is here is still caught', () => ['Your Camry is here and ready to drive.', 'Another customer asked, and your Camry is here.', 'We have other Camry models here, and yours is in stock.', 'We have another Camry available and on the lot now.'].map(x => { t.sb.__t = x; return t.run('_lpRwPresence(globalThis.__t.replace(LP_OTHERS_HERE_RX, " ")).length > 0'); }), [true, true, true, false]);
  const none = await rw(GOOD.replace(/We have other[^.]*\. /, ''), lead(), [COROLLA]);
  check('nothing like it here: the rewrite is not told we have any', () => [/that we can reserve it for them before it gets here, where the first draft says so/.test(none.asked), /here to see and drive in the meantime, where/.test(none.asked)], [true, false]);
}
console.log('\n' + (fail ? 'FAILED — ' : '') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
