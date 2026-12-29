#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('five-fixes-945.test.js');
// (v9.7.945) FIVE FIXES FROM THE 12/24 REPORT.
//  1. Kia Baytown lead 3135540991: the text said a used truck "is here today". It was in Honda Baytown's inventory that day. VinSolutions' active
//     status alone had confirmed it. A car another Baytown store lists is not here; a used one is ours to offer, and only the agent is told where.
//  2. Toyota Baytown lead 3135392759: a new RAV4 with a letter in the last five of its VIN (not built yet). The draft offered to "confirm its
//     location". It is on its way to us, and the draft says so.
//  3. Lead 3135540991 again: the second Shorter dropped the thank-you from our first message.
//  4. Lead 3135392759 again: the name sat on its own line, so Shorter measured five characters and skipped its check.
//  5. Lead 3135540991 again: the text was signed "Sales Consultant", its email "Internet Sales Coordinator".
// Executes the shipped _lpSisterUnit, _lpFeedUnitCheck, _lpNotBuiltYet, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt,
// _lpUnitAtNotice, _lpSmsBody, _lpShorterArm, _lpShorterEnsure, _lpExpandEnsure, updatePersonaBar, enforceSmsSig, enforceEmailPhone.
// Placeholder data only.
//
// Usage: node tests/five-fixes-945.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: five-fixes-945.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 900)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 24, 17, 5);   // 12/24/2026, 11:05 AM Central
const U = (stock, y, make, model, cond, color) => ({ stock, vin: '', vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: cond, certified: cond === 'cpo', class: 'Truck', body: '', color: color || 'White',
  odometer: cond === 'new' ? 5 : 9000, daysOnLot: 24, price: 38000 });
const KIALOT = [U('K0001', '2026', 'Kia', 'Sorento LX', 'new'), U('K0002', '2024', 'Kia', 'Telluride EX', 'used')];
const TRUCK = U('K0009', '2026', 'Nissan', 'Frontier PRO-4X', 'used', 'Boulder Gray Pearl');
const TOYLOT = [U('T0002', '2027', 'Toyota', 'RAV4 LE', 'new'), U('T0003', '2026', 'Toyota', 'RAV4 XLE Premium', 'new')];
const FRONTIER = { dealerId: '6190', store: 'Community Kia Baytown', vehicle: '2026 Nissan Frontier PRO-4X', condition: 'Used', stockNum: 'K0009', _pdStatus: 'A', _pdUnitStock: 'K0009', leadSource: 'Gubagoo - Virtual Retailing', vrTradeIn: true, vrDeal: true };
const RAV4 = { dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2027 Toyota RAV4 XLE Premium', condition: 'New', stockNum: '01T999', _pdStatus: 'A', _pdUnitStock: '01T999', leadSource: 'Edmunds' };
const SIG = '\nMerry Christmas!\nAgent\nInternet Sales Coordinator | Test Store\n(555) 010-0199';
// the 12/24 texts, with the placeholder name
const T1 = 'Test, thanks for sharing your 2015 Grand Cherokee details through Click & Go. The 2026 Nissan Frontier PRO-4X is in stock, and I can appraise your Jeep and go over Frontier options with you. I can also send the secure credit application. Would 12:15 or 1:00 today work better?';
const T2 = 'Test, the Frontier PRO-4X is here today. I can appraise your Jeep and go over Frontier options. Would 12:15 or 1:00 work better?';
const R1 = 'Test,\nThanks for asking about the 2027 RAV4 XLE Premium on Edmunds. I’ll check the vehicle’s current location and have the pricing details ready for you.\nWould 9:30 AM or 10:15 AM today work better to go over the numbers and your options?';
const R1J = R1.replace(/\n/g, ' ');
const R2 = 'Test,\nThanks for asking through Edmunds about the 2027 Toyota RAV4 XLE Premium. I’ll confirm its location and have pricing details ready to review. Would 9:30 AM or 10:15 AM today work better?';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let src, sb; try { src = fs.readFileSync(f, 'utf8'); sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const logs = []; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; sb.__FIX = NOW;
  const run = e => vm.runInContext(e, sb), has = n => run('typeof ' + n + ' === "function"');
  run('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
    + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();');
  // lots: { dealer id: units }; a store left out has not loaded
  const load = (x, lots, o) => { o = o || {};
    const h = (o.said ? '[12/24/2026 9:00 AM] [AGENT] Outbound Text Message\n  ' + o.said + '\n' : '') + '[12/24/2026 8:05 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
    const d = Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vin: '', convState: o.said ? 'active-follow-up' : 'first-touch', leadAgeDays: 0, hasOutbound: !!o.said, hasCustomerReply: false,
      totalNoteCount: 2, phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: '', lastOutboundMsg: o.said || '', relationshipSignals: { unansweredQuestions: [] }, history: h, conversationBrief: h, context: h, autoLeadId: 'TEST945',
      outboundSends: o.said ? [{ ms: Date.UTC(2026, 11, 24, 15, 0), title: 'Outbound Text Message', body: o.said }] : [] }, x);
    sb.__L = d; sb.__LOTS = lots;
    run('_lpValueFactCache = (function(){ var c = (typeof _lpValueFactCache !== "undefined" && _lpValueFactCache) || {}; Object.keys(c).forEach(function(k){ delete c[k]; });'
      + ' Object.keys(globalThis.__LOTS).forEach(function(k){ var u = globalThis.__LOTS[k]; c[k] = { inv: { units: u }, invRaw: { units: u, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; }); return c; })();'
      + 'activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L; window._lpGrabStartedAt = 0; window._activeLeadId = "TEST945"; window._lpAddApptLeadId = "";');
    return d; };
  const gen = (x, lots, o) => { const d = load(x, lots, o); logs.length = 0; sb.populateFromData(d); const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); return { d, p }; };
  const line = (p, rx) => p.split('\n').map(l => l.trim()).filter(l => rx.test(l))[0] || '(no line)';
  const refine = (g, first) => String(run('_lpBuildSmsRefinePrompt')(first, 'Hi Test,\n\n' + first + '\n\nI look forward to helping you with this one and going over every option we have for you.\n\nAgent Name', g.d));
  const HERE = /confirmed in stock|IS in stock right now|CONFIRMED IN STOCK BY VINSOLUTIONS|"we have it here"/;

  console.log(' 1. a used car that is at another Baytown store:');
  const SIS = { '6190': KIALOT, '6191': [TRUCK], '6189': TOYLOT }, k = gen(FRONTIER, SIS);
  check('VinSolutions says active and Honda Baytown lists it: not confirmed here', () => { const c = run('_lpFeedUnitCheck')(k.d); return [c.confirmed, (c.sister || {}).store, k.d._lpPresenceConfirmed, HERE.test(k.p)]; }, [false, 'Community Honda Baytown', false, false]);
  check('the draft is told to say we have it, never where or that it is here', () => [/— OURS TO OFFER, but not on this lot/.test(line(k.p, /^VEHICLE ON LEAD/)), /Say plainly that we have it\. Never say which store it is at/.test(line(k.p, /^PRESENCE LANGUAGE/)),
    /^INVENTORY: VEHICLE NOTE: We have the 2026 Nissan Frontier PRO-4X/.test(line(k.p, /^INVENTORY:/))], [true, true, true]);
  check('no line of the prompt names the other store, or offers to confirm the unit', () => [/Honda Baytown/.test(k.p), /offer to confirm the exact unit/.test(k.p)], [false, false]);
  check('the first message still gets its two times, to go over it and their options; the salesperson arranges seeing it', () => [/^4\. Two specific appointment times/.test(line(k.p, /^4\. Two/)), /which we have but which is not on this lot/.test(line(k.p, /^4\. Two/)),
    /say plainly that we have it, never that it is here or ready to see today; the salesperson will arrange seeing it/.test(line(k.p, /^3\. A warm invitation/))], [true, true, true]);
  check('the text rewrite is held to the same', () => { const r = refine(k, T1); return [/WE HAVE THE CAR, BUT IT IS NOT ON THIS LOT/.test(r), /THE CAR IS NOT CONFIRMED HERE/.test(r), /Honda Baytown/.test(r)]; }, [true, false, false]);
  check('a rewrite that says it is here does not ship', () => run('_lpRewriteNewFacts')('Test, we have the Frontier PRO-4X. Would 12:15 or 1:00 work?', T2, '', k.d).some(w => /presence is not confirmed/.test(w)), true);
  check('a certified one is said to be certified', () => /THIS VEHICLE IS CERTIFIED PRE-OWNED per our inventory record/.test(gen(FRONTIER, { '6190': KIALOT, '6191': [Object.assign({}, TRUCK, { condition: 'cpo', certified: true })] }).p), true);
  check('matched by VIN when the other store gave it another stock number', () => { const v = 'XXXXXXXXXXX000001', c = gen(Object.assign({}, FRONTIER, { vin: v }), { '6190': KIALOT, '6191': [Object.assign({}, TRUCK, { stock: 'H0044', vin: v })] }); return !!c.d._lpSharedUnit; }, true);
  check('control: on our own list it is confirmed, whatever another store lists', () => { const c = gen(FRONTIER, { '6190': KIALOT.concat([TRUCK]), '6191': [TRUCK] }); return [c.d._lpPresenceConfirmed, !!c.d._lpSister, HERE.test(c.p)]; }, [true, false, true]);
  check('control: on no list at all, VinSolutions\' active status still confirms it', () => { const c = gen(FRONTIER, { '6190': KIALOT, '6191': [] }); return [c.d._lpPresenceConfirmed, !!c.d._lpSister]; }, [true, false]);
  check('control: the same number on a different car at the other store changes nothing', () => { const c = gen(FRONTIER, { '6190': KIALOT, '6191': [Object.assign({}, TRUCK, { vehicle: '2021 Honda Accord EX', year: '2021', make: 'Honda', model: 'Accord EX' })] }); return [c.d._lpPresenceConfirmed, !!c.d._lpSister]; }, [true, false]);
  check('a new one at another store is not here either, and is not offered as ours', () => { const c = gen(Object.assign({}, FRONTIER, { vehicle: '2026 Honda Civic LX', condition: 'New' }), { '6190': KIALOT, '6191': [U('K0009', '2026', 'Honda', 'Civic LX', 'new')] });
    return [c.d._lpPresenceConfirmed, !!c.d._lpSister, !!c.d._lpSharedUnit, /OURS TO OFFER/.test(c.p)]; }, [false, true, false, false]);
  check('sold, on hold, or already told it is not here: those lines keep the car', () => [{ inventoryWarning: true }, { vehiclePendingSale: true }].map(x => !!gen(Object.assign({}, FRONTIER, x), SIS).d._lpSharedUnit).concat(!!gen(FRONTIER, SIS, { said: 'Test, we do not have that one on the lot right now.' }).d._lpSharedUnit), [false, false, false]);
  check('Lafayette stores share nothing: another store\'s list is not read', () => { const c = gen(Object.assign({}, FRONTIER, { dealerId: '24399', store: 'Community Honda Lafayette', leadSource: 'CarGurus' }), { '24399': [U('H0001', '2026', 'Honda', 'Civic LX', 'new')], '6191': [TRUCK] }); return [c.d._lpPresenceConfirmed, !!c.d._lpSister]; }, [true, false]);
  // the agent's note, on a small stand-in for the panel
  const doc = () => { const els = {}, mk = () => ({ style: {}, textContent: '', attrs: {}, setAttribute(a, b) { this.attrs[a] = b; } }), node = (id, up) => ({ id, kids: [], parentNode: up, insertBefore(n, at) { const i = this.kids.indexOf(at); if (i < 0) this.kids.push(n); else this.kids.splice(i, 0, n); if (n.id) els[n.id] = n; } }), box = node('box'), row = node('grab-row', box);
    box.kids.push(row); const st = Object.assign(mk(), { id: 'crmStatus', parentNode: row }); els.crmStatus = st; row.kids.push(st);
    Object.defineProperty(row, 'nextSibling', { get: () => box.kids[box.kids.indexOf(row) + 1] || null }); Object.defineProperty(st, 'nextSibling', { get: () => row.kids[row.kids.indexOf(st) + 1] || null }); return { els, box, row, getElementById: i => els[i] || null, createElement: mk }; };
  const note = (d, dc) => { run('_lpUnitAtNotice')(d, dc); const n = dc.els.lpUnitAtNotice; return n && n.style.display !== 'none' ? n.textContent : ''; };
  check('only the agent is told which store has it, on its own line under the Grab row (the status box shares that row)', () => { const dc = doc(), t = note(k.d, dc), h = fs.readFileSync(path.join(path.dirname(f), 'popup.html'), 'utf8'); return [t, dc.box.kids.map(x => x.id).join(), dc.row.kids.length, /<div class="grab-row">\s*<button[^>]*id="btnGrab"[^>]*>[^<]*<\/button>\s*<div class="crm-status" id="crmStatus">/.test(h)]; }, ['Today\'s inventory lists this vehicle at Honda Baytown, not here. The draft says we have it, not where it is.', 'grab-row,lpUnitAtNotice', 1, true]);
  check('the note goes away on the next lead, and when the panel is cleared for a new grab', () => { const dc = doc(); note(k.d, dc); const c = src.indexOf("lastScrapedData = null;\n  _lpUnitAtNotice(null);"); return [note({}, dc), dc.box.kids.length, c > 0]; }, ['', 2, true]);

  console.log(' 2. a Toyota that is not built yet:');
  const r = gen(RAV4, { '6189': TOYLOT });
  check('read as on its way to us, not as "not confirmed"', () => [r.d.isInTransit, !!r.d._lpNotBuilt, /— ON ITS WAY to us, not here yet/.test(line(r.p, /^VEHICLE ON LEAD/)), /VEHICLE STATUS: IN TRANSIT — this exact vehicle is on its way to us/.test(r.p), /^INVENTORY: VEHICLE NOTE: The 2027 Toyota RAV4 XLE Premium is on its way to us/.test(line(r.p, /^INVENTORY:/))], [true, true, true, true, true]);
  check('nothing tells the draft it is unconfirmed or to confirm it', () => [/NOT confirmed available/.test(r.p), /presence on the lot is NOT confirmed/.test(r.p), /offer to confirm the exact unit/.test(r.p), HERE.test(r.p)], [false, false, false, false]);
  check('no arrival date, no video, no window sticker, and nothing on whether it is built (that is our reading of the VIN)', () => { const s = line(r.p, /VEHICLE STATUS: IN TRANSIT/); return [/Do not say whether it has been built/.test(s) && !/not been built|not built/.test(r.p), /Never give or hint at an arrival date/.test(s), /no window sticker yet: offer none of those/.test(s), /window sticker or build sheet\) can go now|the window sticker or build sheet can go now/.test(r.p)]; }, [true, true, true, false]);
  check('the first message still opens warm and offers two times, to go over the details', () => [/It opens the message, right after their name/.test(line(r.p, /^1\. One warm line/)), /we have other RAV4 models here, so invite them to come see and drive one in the meantime and go over the details of theirs\./.test(line(r.p, /^3\. A warm invitation/)), /^4\. Two specific appointment times/.test(line(r.p, /^4\. Two/))], [true, true, true]);
  check('the text rewrite keeps "on its way" and never offers to confirm it', () => { const s = refine(r, R1J); return [/THE CAR IS ON ITS WAY/.test(s), /THE CAR IS NOT CONFIRMED HERE/.test(s)]; }, [true, false]);
  check('a video offer becomes the equipment list; on any other in-transit car, still the window sticker', () => { sb.__L = r.d; run('lastScrapedData = globalThis.__L'); const g = run('_lpInTransitVideoGuard'), a = g('I can send you a walkaround video today.', 'sms'); sb.__L = { isInTransit: true }; run('lastScrapedData = globalThis.__L'); return [a, g('I can send you a walkaround video today.', 'sms')]; },
    ['I can send you its equipment list today.', 'I can send you the window sticker today.']);
  const nb = (x, lots) => { const c = gen(Object.assign({}, RAV4, x), lots || { '6189': TOYLOT }); return !!c.d._lpNotBuilt; };
  check('read from a full VIN too, with or without a stock number', () => [nb({ vin: 'XXXXXXXXXXX49T999', stockNum: 'T0077' }), nb({ vin: 'XXXXXXXXXXX49T999', stockNum: '', _pdStatus: '', _pdUnitStock: '' }), nb({ stockNum: 'XXXXXXXXXXX49T999' })], [true, true, true]);
  check('control: a finished VIN, an ordinary stock number, a week that does not exist', () => [nb({ vin: 'XXXXXXXXXXX123456', stockNum: 'T0077' }), nb({ stockNum: 'VX1234' }), nb({ stockNum: '54T999' }), nb({ stockNum: '1T9999' })], [false, false, false, false]);
  check('control: a used one, another make, a lead older than 30 days, one marked sold, one on our list', () => [nb({ condition: 'Used' }), nb({ dealerId: '6190', store: 'Community Kia Baytown', vehicle: '2027 Kia Seltos S' }, { '6190': KIALOT }), nb({ leadAgeDays: 31 }), nb({ inventoryWarning: true }),
    nb({}, { '6189': TOYLOT.concat([U('01T999', '2027', 'Toyota', 'RAV4 XLE Premium', 'new')]) })], [false, false, false, false, false]);
  check('the agent sees why', () => note(r.d, doc()), 'This VIN looks temporary, so Toyota may not have built this one yet. The draft says it is on its way.');

  console.log(' 3. Shorter keeps the warm line on our first message:');
  const ensure = async (raw, reply, from, o) => { o = o || {};
    const d = load(Object.assign({}, FRONTIER, o.d || {}), SIS, { said: o.said }); sb.__reply = reply; sb.__calls = [];
    run('window._lpRegenChipKey = ' + JSON.stringify(o.chip || 'shorter') + '; window._lpShorterOutcome = ""; window._lpExpandOutcome = ""; window._lpShorterFrom = null; getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function (u, opt) { globalThis.__calls.push(JSON.parse(opt.body)); var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const g0 = sb.document.getElementById; sb.document.getElementById = id => id === 'output-sms' ? { value: from + SIG } : g0(id);
    try { run('_lpShorterArm(' + JSON.stringify(o.chip || 'shorter') + ')'); } finally { sb.document.getElementById = g0; }
    if (o.lead) run('if (window._lpShorterFrom) window._lpShorterFrom.lead = ' + JSON.stringify(o.lead));
    const out = await run(o.chip === 'expand' ? '_lpExpandEnsure' : '_lpShorterEnsure')(...(o.chip === 'expand' ? [raw + SIG, o.email, d] : [raw + SIG, d]));
    return { out, body: out.split(SIG)[0], sig: out.endsWith(SIG), code: run('window._lpShorterOutcome') || run('window._lpExpandOutcome'), calls: sb.__calls.length, req: sb.__calls[0] ? sb.__calls[0].contents[0].parts[0].text : '' }; };
  await acheck('THE 12/24 TEXT: cut well, but the thank-you was gone; it goes back right after the name', async () => { const e = await ensure(T2, '', T1); return [e.body, e.sig, e.code, e.body.length < T1.length * 0.85]; },
    ['Test, thanks for sharing your 2015 Grand Cherokee details through Click & Go. The Frontier PRO-4X is here today. I can appraise your Jeep and go over Frontier options. Would 12:15 or 1:00 work better?', true, 'cut', true]);
  await acheck('control: a cut that kept its warm line ships as it came', async () => { const s = 'Test, thanks for sharing your trade details through Click & Go. Would 12:15 or 1:00 work better?'; return (await ensure(s, '', T1)).body === s; }, true);
  await acheck('a warm line that sat late in the text on screen comes back first', async () => (await ensure(T2, '', 'Test, the 2026 Nissan Frontier PRO-4X is in stock today. Thanks for entering your 2015 Jeep Grand Cherokee details in Click & Go. I can appraise it in person so you have a real trade number, then go over your options. Would 12:15 PM or 1:00 PM today work?')).body.slice(0, 80),
    'Test, thanks for entering your 2015 Jeep Grand Cherokee details in Click & Go. T');
  await acheck('a compliment is a warm line too', async () => (await ensure('Test, we have one in stock. Would 12:15 or 1:00 work?', '', 'Test, great choice on the Frontier PRO-4X! We have one in stock and I can have the numbers and your trade value ready when you come in. Would 12:15 or 1:00 today work better?')).body, 'Test, great choice on the Frontier PRO-4X! We have one in stock. Would 12:15 or 1:00 work?');
  await acheck('a long one that would undo the cut goes back in its short form', async () => { const b = 'Test, thanks for sharing your 2015 Jeep Grand Cherokee Limited trade details and the credit application through Click & Go. We have the truck. Would 12:15 or 1:00 work?'; const e = await ensure('Test, we have the truck. Would 12:15 or 1:00 work?', '', b); return [e.body, e.body.length < b.length * 0.85]; },
    ['Test, thanks for reaching out. We have the truck. Would 12:15 or 1:00 work?', true]);
  await acheck('a later message, another lead\'s text, or another chip: nothing is put back', async () => [(await ensure(T2, '', T1, { said: 'Test, thanks for starting your deal. Would 12:15 work?' })).body === T2, (await ensure(T2, '', T1, { lead: '999' })).body === T2, (await ensure(T2, '', T1, { chip: 'warmer' })).body === T2], [true, true, true]);
  await acheck('the retry is told to keep it, and one that drops it does not ship', async () => { const e = await ensure(T1.replace('better', 'best'), T2, T1); return [/Its warm line stays, right after their name: "Test, thanks for sharing/.test(e.req), /pleasantries first/.test(e.req), e.code]; }, [true, false, 'retried:kept:dropped-warm']);
  await acheck('control: on a later message the retry reads as before', async () => { const e = await ensure(T1.replace('better', 'best'), T2, T1, { said: 'Test, thanks for starting your deal. Would 12:15 work?' }); return [/Its warm line stays/.test(e.req), /Cut repeats, filler and pleasantries first/.test(e.req), e.code === 'retried:shipped']; }, [false, true, true]);
  check('the chip\'s instruction and the rewrite carry it on a first message only', () => { const g = gen(FRONTIER, SIS); run('window._lpRegenChipKey = "shorter"'); const a = refine(g, T1), g2 = gen(FRONTIER, SIS, { said: 'Test, thanks for starting your deal. Would 12:15 work?' }), b = refine(g2, T1); run('window._lpRegenChipKey = ""');
    return [/its warm line \(the thank-you or the compliment\) opens it/.test(a), /its warm line \(the thank-you or the compliment\) opens it/.test(b), src.includes("window._lpRegenDirective = directive + (key === 'shorter' && _lpShorterFirst(lastScrapedData) ? LP_SHORTER_WARM : '');")]; }, [true, false, true]);

  console.log(' 4. a text with the name on its own line:');
  const body = t => run('_lpSmsBody')(t), RSIG = SIG;
  check('THE 12/24 TEXT: the message is read, not the name alone; the wish and the signature stay out', () => [body(R1 + RSIG) === R1J, body(R2 + RSIG) === R2.replace('\n', ' '), body('Hi Test!\n\nThanks for reaching out about the RAV4.\n\nWould 9:30 work?\n\nAgent Name\n(555) 010-0199')], [true, true, 'Hi Test! Thanks for reaching out about the RAV4. Would 9:30 work?']);
  check('control: a text on one line is read as before, a link line is not the message, and a name with nothing under it is just the name', () => [body(T1 + RSIG) === T1, body('Test, here are the ones we have, take a look and tell me which you like:\nhttps://example.com/used\nAgent'), body('Test,\nhttps://example.com/used'), body('Test,\nAgent Name'), body('')],
    [true, 'Test, here are the ones we have, take a look and tell me which you like:', 'Test,', 'Test,', '']);
  check('its warm line is seen where it opens', () => [run('_lpWarmPlace')(R1), run('_lpWarmPlace')(T1), run('_lpWarmPlace')(T2)], ['open', 'open', '']);
  await acheck('Shorter measures it and sends it back when it did not shrink; the new text replaces the whole message', async () => { const s = 'Test, thanks for asking about the 2027 RAV4 XLE Premium on Edmunds. Would 9:30 AM or 10:15 AM today work better?'; const e = await ensure(R1.replace('options?', 'choices?'), s, R1, { d: RAV4 }); return [e.code, e.calls, e.out === s + SIG]; }, ['retried:shipped', 1, true]);
  await acheck('and a real cut is counted as one, not skipped', async () => { const e = await ensure(R2, '', R1, { d: RAV4 }); return [e.code, e.calls, e.out === R2 + SIG]; }, ['cut', 0, true]);
  await acheck('Expand reads it the same way', async () => { const s = 'Test, thanks for asking about the 2027 RAV4 XLE Premium on Edmunds. It is on its way to us, and I can have your numbers, your trade value and the equipment list ready so everything is set when it arrives. We can go over the other RAV4 choices we have too. Would 9:30 AM or 10:15 AM today work better?';
    const e = await ensure('Test,\nThanks for asking about the 2027 RAV4 XLE Premium on Edmunds. Would 9:30 AM or 10:15 AM today work?', s, 'Test,\nThanks for asking about the 2027 RAV4 XLE Premium on Edmunds. Would 9:30 or 10:15 AM work?', { chip: 'expand', d: RAV4, email: s + ' I look forward to helping you.' }); return [e.code, e.out === s + SIG]; }, ['retried:shipped', true]);

  console.log(' 5. one title on both signatures:');
  const fnOf = n => { const a = src.indexOf('  function ' + n + '('); return src.slice(a, src.indexOf('\n  }\n', a) + 4); };
  const sigs = (o) => { o = o || {}; load(FRONTIER, SIS);
    run('_leadProProfile = { name: "Agent Name", firstName: "Agent", title: "Internet Sales Coordinator", persona: "bdc", phone: "(555) 010-0199", store: "Community Kia Baytown" }; window._leadProPersonaOverride = null; window._leadProResolvedPersona = "sales"; window._leadProResolvedSigner = null; window._lpDraftSigner = null;');
    // the two lines generateAll runs before it builds the prompt
    const L = 'window._leadProResolvedSigner = resolveSignerForPersona();', a = src.indexOf(L, src.indexOf('async function generateAll')), z = src.indexOf('window._lpTouchRole = ', a); run(src.slice(a, z).split('\n').filter(l => /^\s*window\._(?:leadProResolvedSigner|lpDraftSigner) = /.test(l)).join('\n'));
    if (o.signer) run('window._leadProResolvedSigner = window._lpDraftSigner.signer = ' + JSON.stringify(o.signer));
    if (o.draw) { run('updatePersonaBar(lastScrapedData)'); if (o.cleared) o.cleared.push(run('window._leadProResolvedSigner')); run('window._leadProResolvedPersona = "sales"'); }
    if (o.otherLead) run('lastScrapedData.autoLeadId = "OTHER"');
    const s = run('(function(){' + fnOf('enforceSmsSig') + '\nreturn enforceSmsSig;})()')('Test, would 12:15 or 1:00 work?\nAgent'), e = run('(function(){' + fnOf('enforceEmailPhone') + '\nreturn enforceEmailPhone;})()')('Hi Test,\n\nWould 12:15 or 1:00 work?\n\nAgent Name', '(555) 010-0199');
    const t = x => (String(x).match(/Internet Sales Coordinator|Sales Consultant|Sales Manager|Internet Director/g) || ['none']).join(); return [t(s), t(e)]; };
  check('control: nothing cleared it', () => sigs(), ['Internet Sales Coordinator', 'Internet Sales Coordinator']);
  check('THE 12/24 CASE: the persona bar redraws while the draft is being written, and both still carry the agent\'s title', () => { const c = []; return [sigs({ draw: true, cleared: c }), c]; }, [['Internet Sales Coordinator', 'Internet Sales Coordinator'], [null]]);
  check('a draft written for another signer keeps that signer on both', () => sigs({ draw: true, signer: { name: 'Rep Name', firstName: 'Rep', title: 'Sales Manager', phone: '(555) 010-0199' } }), ['Sales Manager', 'Sales Manager']);
  check('the kept signer belongs to its lead: on another one it is resolved again', () => sigs({ draw: true, otherLead: true, signer: { name: 'Rep Name', firstName: 'Rep', title: 'Sales Manager', phone: '(555) 010-0199' } }), ['Internet Sales Coordinator', 'Internet Sales Coordinator']);
}
console.log('\nfive-fixes-945: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
