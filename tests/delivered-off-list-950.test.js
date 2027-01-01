#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('delivered-off-list-950.test.js');
// (v9.7.950) A DELIVERED CAR READS AS SOLD AFTER IT LEAVES THE LIST. The sold filter only looks at cars still on a store's list, and a
// delivered car leaves it within days: on 12/29, 1,132 of the sold log's 1,188 cars were on no list. A lead on one of those read "NOT
// confirmed available", or "confirmed in stock" while VinSolutions still showed it active. Owner: "Build 9.7.950 so delivered cars always
// read as sold".
//   (1) NEW _lpSoldOffList: when no list of ours holds the lead's stock number, the sold log is asked. Delivered records only ("Pending
//       Finance" stays available, "On Order" is most often the customer's own), this store's or another Baytown store's, and only when the
//       record is the same car (_lpSoldRowIsIt). Never at Audi Lafayette.
//   (2) NEW _lpSoldToThem: never "it sold" to the customer it was delivered to. The page reader now keeps the sale on the lead's own
//       record (saleOnRecord), whatever its age.
//   (3) The instructions are the ones a delivered car still on the list gets.
// Runs the real sold filter, populateFromData, buildUserPrompt and _lpBuildSmsRefinePrompt, and the page reader's sale block lifted
// verbatim. Placeholder data only.
//
// Usage: node tests/delivered-off-list-950.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: delivered-off-list-950.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, mo, d, h, mi) => { const guess = Date.UTC(y, mo - 1, d, h + 6, mi); const off = (new Date(guess).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false }) | 0) - h; return guess - off * 3600000; };
const NOW = CT(2026, 12, 29, 12, 0);
const U = (stock, y, make, model, color, x) => Object.assign({ stock, vin: 'XXXXXXXXXXX' + stock.replace(/\D/g, '').padStart(6, '0'), vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: 'new', certified: false, class: 'Car', body: '', color: color || 'White', interior: 'Black Cloth', odometer: 5, daysOnLot: 24, price: 27000 }, x);
const KIA = [U('K0001', '2027', 'Kia', 'K4 LXS', 'Snow White Pearl'), U('K0002', '2027', 'Kia', 'K4 LXS', 'Steel Gray'), U('K0003', '2027', 'Kia', 'K5 GT-Line', 'Aurora Black Pearl')];
const ONLIST = KIA.concat([U('K0999', '2027', 'Kia', 'K4 LXS', 'Red')]);
const row = (stock, vehicle, soldDate, x) => { const w = vehicle.split(' '); return Object.assign({ vin: '', stock, store: '6190', vehicle, year: +w[0], make: w[1], model: w.slice(2).join(' '), condition: 'new', status: 'sold', statusText: 'Delivered', soldDate }, x); };
const DEL = row('K0999', '2027 Kia K4 LXS', '2026-12-01T10:00');
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===', NEWLEAD = '[12/29/2026 11:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const hist = (h, x) => Object.assign({ history: h, conversationBrief: h, context: h }, x);
const lead = x => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 0, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '77521',
  lastInboundMsg: '', lastOutboundMsg: '', history: NEWLEAD, conversationBrief: NEWLEAD, context: NEWLEAD, autoLeadId: '3000000950', dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Dealer Website - Contact Us', vehicle: '2027 Kia K4 LXS', condition: 'New',
  stockNum: 'K0999', _pdUnitStock: 'K0999', vin: '', isInTransit: false, outboundSends: [], relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 0 } }, x);
const A = { _pdStatus: 'A' };
const follow = (x, first) => { const ds = ['12/22', '12/15', '12/08'], B = 'Test, are you still looking for a K4 LXS?', h = (first || '') + ds.map(d => '[' + d + '/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + B + '\n').join('') + '[11/16/2026 9:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
  return lead(Object.assign(hist(h), { convState: 'active-follow-up', leadAgeDays: 43, hasOutbound: true, _isStalled: true, totalNoteCount: 5, lastOutboundMsg: B, outboundSends: ds.map(d => ({ ms: Date.parse(d + '/2026 9:10 AM'), title: 'Outbound Text Message', body: B })), relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 4 } }, A, x)); };
const replied = (w, x) => lead(Object.assign(hist('[12/29/2026 11:30 AM] [CUSTOMER] Inbound Text Message\n  ' + w + '\n' + NEWLEAD), { lastInboundMsg: w, hasCustomerReply: true, convState: 'customer-replied', totalNoteCount: 2 }, A, x));

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8'); let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = e => vm.runInContext(e, sb), get = n => { try { return run(n); } catch (e) { return () => 'MISSING ' + n; } };
  run('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  // the lots and the sold log, through the real sold filter, as a grab does it. lots: { dealerId: units }
  const stage = (lots, sold, deal) => { sb.__LOTS = lots; sb.__SOLD = sold; sb.__DEAL = deal || [];
    run('_lpSoldFeeds.sold = { units: globalThis.__SOLD }; _lpSoldFeeds.deal = { units: globalThis.__DEAL }; _lpSoldFeeds.fetchedAt = Date.now(); ["6189","6190","6191","24399","21135"].forEach(function (k) { _lpValueFactCache[k] = { invRaw: { units: globalThis.__LOTS[k] || [], generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; _lpApplySoldFilter(k); });'); };
  const panel = (d, lots, sold, deal) => { const logs = [], ol = sb.console.log, ow = sb.console.warn; sb.console.log = sb.console.warn = (...a) => logs.push(a.join(' '));
    try { stage(Array.isArray(lots) ? { [d.dealerId]: lots } : lots, sold, deal); run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = ""; window._lpGrabStartedAt = 0;'); sb.__L = d; run('lastScrapedData = globalThis.__L;'); sb.populateFromData(d);
      const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
      return { p, d, logs, rw: String(run('_lpBuildSmsRefinePrompt')('Test, the K4 LXS has sold.', 'Hi Test,\n\nThe K4 LXS has sold.', run('lastScrapedData'))) }; } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const on = p => (p.match(/VEHICLE ON LEAD: [^\n]*? \u2014 ([^.(;,\n]*)/) || [, '(none)'])[1];
  const status = p => (p.match(/\ud83d\udd34 VEHICLE STATUS: SOLD \u2014 ([^.\n]*)/) || [, '(none)'])[1];
  const off = get('_lpSoldOffList'), isIt = get('_lpSoldRowIsIt'), theirs = get('_lpSoldToThem'), unit = get('_lpFeedUnitCheck'), hold = get('_lpSoldLogHold');
  const at = (d, sold, lots) => { stage(lots || { 6190: KIA }, sold); const r = off(d); return r && typeof r === 'object' ? String(r.date).slice(0, 10) : r; };
  const D = x => Object.assign({ dealerId: '6190', stockNum: 'K0999', vehicle: '2027 Kia K4 LXS' }, x);

  console.log(' 1. the sold log is asked when no list of ours has the car:');
  check('delivered, and on no list', () => { stage({ 6190: KIA }, [DEL]); return off(D()); }, { source: 'sold log', status: 'Delivered', date: '2026-12-01T10:00', offList: true });
  check('"Pending Finance" and "On Order" are not a delivery', () => [at(D(), [Object.assign({}, DEL, { status: 'pending', statusText: 'Pending Finance' })]), at(D(), [Object.assign({}, DEL, { status: 'onorder', statusText: 'On Order' })])], [null, null]);
  check('no record, no stock number, no sold log in hand: nothing', () => [at(D(), []), at(D({ stockNum: '' }), [DEL, Object.assign({}, DEL, { stock: '' })]), off(D(), { sold: null }), off(null)], [null, null, null, null]);
  check('the stock number, however it is typed', () => at(D({ stockNum: ' k0999 ' }), [DEL]), '2026-12-01');
  check('sold twice: the latest delivery', () => at(D(), [row('K0999', '2027 Kia K4 LXS', '2026-12-10T09:00'), DEL]) + ' ' + at(D(), [DEL, row('K0999', '2027 Kia K4 LXS', '2026-12-10T09:00')]), '2026-12-10 2026-12-10');
  check('the record is another year, another make or another model: not this car', () => [at(D(), [row('K0999', '2025 Kia K4 LXS', '2026-12-01')]), at(D(), [row('K0999', '2027 Honda Civic LXS', '2026-12-01')]), at(D(), [row('K0999', '2027 Kia Sorento EX', '2026-12-01')])], [null, null, null]);
  check('no vehicle on the lead: this store\'s stock number is enough', () => at(D({ vehicle: '' }), [DEL]), '2026-12-01');
  check('two VINs that differ: not this car', () => [at(D({ vin: 'XXXXXXXXXXX000001' }), [Object.assign({}, DEL, { vin: 'XXXXXXXXXXX000002' })]), at(D({ vin: 'XXXXXXXXXXX000001' }), [Object.assign({}, DEL, { vin: 'XXXXXXXXXXX000001' })])], [null, '2026-12-01']);
  check('the two systems write some models differently', () => [['2027 Honda CR-V EX-L', '2027 Honda CRV EXL'], ['2014 Mercedes-Benz GLK-Class GLK 350', '2014 Mercedes-Benz GLK 350'], ['2026 Toyota RAV4 LE', '2026 Toyota RAV 4 LE'], ['2020 Chevrolet Silverado 1500 LT', '2020 Chevy Silverado LT'], ['2022 Ford Super Duty F-250 XL', '2022 Ford F-250 XL'], ['2022 Ford F-150 XLT', '2022 Ford F-250 Lariat']].map(p => isIt({ vehicle: p[0] }, p[1], false)), [true, true, true, true, true, false]);

  console.log(' 2. another Baytown store sold it; other stores:');
  const ESC = x => D(Object.assign({ stockNum: 'T0999', vehicle: '2023 Ford Escape Active', condition: 'Used' }, x)), TSOLD = x => row('T0999', '2023 Ford Escape Active', '2026-12-05T10:00', Object.assign({ store: '6189', condition: 'used' }, x));
  check('the same used car, delivered by Toyota Baytown or Honda Baytown', () => [at(ESC(), [TSOLD()]), at(ESC(), [TSOLD({ store: '6191' })])], ['2026-12-05', '2026-12-05']);
  check('the same number on another car there, or no vehicle on the lead: nothing', () => [at(ESC(), [row('T0999', '2023 Honda Civic LX', '2026-12-05', { store: '6189' })]), at(ESC(), [row('T0999', '2023 Ford Edge Active', '2026-12-05', { store: '6189' })]), at(ESC({ vehicle: '' }), [TSOLD()])], [null, null, null]);
  check('a Lafayette store\'s record is not Baytown\'s, nor the reverse', () => [at(ESC(), [TSOLD({ store: '24399' })]), at(ESC({ dealerId: '24399' }), [TSOLD()])], [null, null]);
  check('this store\'s own record comes first', () => [at(ESC(), [TSOLD(), TSOLD({ store: '6190', soldDate: '2026-11-20' })]), at(ESC(), [TSOLD({ store: '6190', soldDate: '2026-11-20' }), TSOLD()])], ['2026-11-20', '2026-11-20']);
  check('another Baytown store lists it today: it is there, not sold', () => at(ESC(), [TSOLD({ store: '6190' })], { 6190: KIA, 6189: [U('T0999', '2023', 'Ford', 'Escape Active', 'Blue', { condition: 'used' })] }), null);
  check('Audi Lafayette: never', () => at({ dealerId: '21135', stockNum: 'P0999', vehicle: '2026 Audi Q5 Premium' }, [row('P0999', '2026 Audi Q5 Premium', '2026-12-01', { store: '21135' })]), null);

  console.log(' 3. what the lead reads:');
  const first = panel(lead(A), KIA, [DEL]), none = panel(lead(), KIA, [DEL]);
  check('VinSolutions still shows it active: sold, not "confirmed in stock"', () => [on(first.p), status(first.p), /confirmed in stock/.test(first.p)], ['SOLD: the store\'s sold log shows it delivered', 'this specific unit is no longer available', false]);
  check('VinSolutions says nothing: sold, not "that exact car is not on our list today"', () => [on(none.p), status(none.p), none.d._lpOwnElse], ['SOLD: the store\'s sold log shows it delivered', 'this specific unit is no longer available', '']);
  check('it does not say the inventory listing has yet to catch up', () => [/it has left our inventory\. The VEHICLE STATUS line/.test(first.p), /has not caught up/.test(first.p), first.logs.some(l => /^\[LP SOLD LOG DIAG\] stock K0999 -- Delivered 2026-12-01 per the sold log; on no list of ours/.test(l))], [true, false, true]);
  check('the first reach-out says once that it sold, and what we have instead comes with it', () => [/say once, plainly, that the 2027 Kia K4 LXS has sold, then invite them/.test(first.p), /PIVOT TO THESE/.test(first.p), /2027 Kia K4 LXS/.test((first.p.split('PIVOT TO THESE')[1] || '').slice(0, 1500)), /^Option: \d/m.test(first.p)], [true, true, true, true]);
  check('the text rewrite keeps the sale', () => /THE CAR ON THE LEAD HAS SOLD/.test(first.rw), true);
  check('"Is it still available?"', () => { const q = panel(replied('Is it still available?'), KIA, [DEL]); return [on(q.p), status(q.p)]; }, ['SOLD: the store\'s sold log shows it delivered', 'this specific unit is no longer available']);
  check('they were already told', () => status(panel(follow({}, '[12/23/2026 9:10 AM] [AGENT] Outbound Text Message\n  By: Rep Name\n  The K4 LXS you asked about has sold, but we have two more.\n'), KIA, [DEL]).p), 'and the transcript shows the customer was ALREADY TOLD');
  check('an appointment is set: not disclosed in writing, and never "confirmed in stock"', () => { const q = panel(lead(Object.assign({ hasApptSet: true, apptDetails: 'Thursday 2:00 PM' }, A)), KIA, [DEL]); return [/no longer in active inventory \u2014 do not disclose/.test(q.p), status(q.p), /confirmed in stock/.test(q.p)]; }, [true, '(none)', false]);
  check('no inventory list came in: the sold log still answers', () => { const q = panel(lead(A), [], [DEL]); return [on(q.p), status(q.p)]; }, ['SOLD: the store\'s sold log shows it delivered', 'this specific unit is no longer available']);
  check('a used car another Baytown store delivered: sold, and no store is named', () => { const q = panel(lead(Object.assign({ vehicle: '2023 Ford Escape Active', condition: 'Used', stockNum: 'T0999', _pdUnitStock: 'T0999' }, A)), KIA, [TSOLD()]); return [on(q.p), status(q.p), /Toyota Baytown/.test(q.p)]; }, ['SOLD: the store\'s sold log shows it delivered', 'this specific unit is no longer available', false]);

  console.log(' 4. the same instructions as a delivered car still on the list:');
  const norm = q => (q.p + '\n@@\n' + q.rw).replace(/; the inventory listing has not caught up|, and it has left our inventory/g, '');
  const same = mk => { const a = panel(mk(), ONLIST, [DEL]), b = panel(mk(), KIA, [DEL]); return [!!a.d._lpSoldLog, !!b.d._lpSoldLog, norm(a) === norm(b)]; };
  [['first reach-out', () => lead(A)], ['a stalled lead', () => follow()], ['they asked to pause', () => follow({ convState: 'pause', hasPauseSignal: true, hasCustomerReply: true, lastInboundMsg: 'Not ready right now, maybe in the spring' }, '[12/28/2026 9:10 AM] [CUSTOMER] Inbound Text Message\n  Not ready right now, maybe in the spring\n')],
    ['they asked for the price', () => replied('What is the out the door price?')], ['after a showroom visit', () => follow({ isShowroomFollowUp: true, convState: 'post-visit', showroomDetails: 'WA DM' }, '[12/27/2026 1:10 PM] [SHOWROOM VISIT]\n  did a walkaround, took a test drive\n')]].forEach(c => check(c[0], () => same(c[1]), [true, true, true]));

  console.log(' 5. never "it sold" to the customer it was delivered to:');
  const buyer = (d, sold) => { const q = panel(d, KIA, sold || [DEL]); return [status(q.p), on(q.p).slice(0, 34), /confirmed in stock/.test(q.p), q.logs.some(l => /to this customer \(/.test(l))]; }, THEIRS = ['(none)', 'this is the CUSTOMER\'S OWN vehicle', false, true];
  check('the lead\'s own status is Sold', () => buyer(lead(Object.assign({ saleOnRecord: 'status' }, A))), THEIRS);
  check('the lead\'s Sale Info shows a sale within two weeks of the delivery', () => [buyer(lead(Object.assign({ saleOnRecord: '12/14/26' }, A))), buyer(lead(Object.assign({ saleOnRecord: '11/18/2026' }, A)))], [THEIRS, THEIRS]);
  check('...an old purchase of theirs is another car: this one sold', () => [buyer(lead(Object.assign({ saleOnRecord: '11/18/23' }, A)))[0], buyer(lead(Object.assign({ saleOnRecord: '11/10/26' }, A)))[0]], ['this specific unit is no longer available', 'this specific unit is no longer available']);
  const said = (w, when) => follow({}, '[' + (when || '12/02/2026') + ' 9:10 AM] [AGENT] Outbound Text Message\n  By: Rep Name\n  ' + w + '\n');
  check('we congratulated them, or thanked them for the purchase', () => ['Congratulations on your new K4! Call me with any questions.', 'Thank you for your purchase, Test!', 'I hope you are enjoying your new K4.'].map(w => buyer(said(w))[0]), ['(none)', '(none)', '(none)']);
  check('...long before the delivery, or in a message that sells: this one sold', () => [buyer(said('Congratulations on your new Civic!', '11/20/2026'))[0], buyer(said('Let us help you find your new car. Congratulations, you are preapproved!'))[0]], ['this specific unit is no longer available', 'this specific unit is no longer available']);
  check('a "Sold (Delivered)" note, or a visit that reached delivery paperwork', () => [buyer(follow({}, '[12/02/2026 9:10 AM] [NOTE] Sold (Delivered)\n  By: Rep Name\n  Delivered.\n'))[0], buyer(follow({}, '[12/01/2026 9:10 AM] [SHOWROOM VISIT]\n  By: Rep Name\n  MG WA DM WU DE\n'))[0], buyer(follow({}, '[12/01/2026 9:10 AM] [NOTE] Showroom Visit\n  Showroom visit started at 12/01/2026 9:10 AM | Demo | Delivery\n'))[0]], ['(none)', '(none)', '(none)']);
  check('...a visit that did not get that far: this one sold', () => buyer(follow({}, '[12/01/2026 9:10 AM] [SHOWROOM VISIT]\n  By: Rep Name\n  MG WA DM\n'))[0], 'this specific unit is no longer available');
  check('...a visit weeks after someone else took it: this one sold', () => buyer(follow({}, '[12/20/2026 9:10 AM] [SHOWROOM VISIT]\n  By: Rep Name\n  MG WA DM WU DE\n'))[0], 'this specific unit is no longer available');
  check('...a delivery visit or note from an earlier purchase: this one sold', () => ['[11/10/2026 9:10 AM] [SHOWROOM VISIT]\n  By: Rep Name\n  MG WA DM WU DE\n', '[11/10/2026 9:10 AM] [NOTE] Sold (Delivered)\n  By: Rep Name\n  Delivered.\n'].map(e => buyer(follow({}, e))[0]), ['this specific unit is no longer available', 'this specific unit is no longer available']);
  check('they write in again after buying it: the thanks sits under the new inquiry', () => buyer(lead(Object.assign(hist(NEWLEAD + '[12/02/2026 9:10 AM] [AGENT] Outbound Text Message\n  By: Rep Name\n  Congratulations on your new K4!\n'), A))), THEIRS);
  check('the finding does not outlast its grab', () => on(panel(lead(Object.assign({ _lpSoldTheirs: 'the lead\'s own status is Sold' }, A, { stockNum: 'K0001', _pdUnitStock: 'K0001' })), KIA, [DEL]).p), 'confirmed in stock');
  check('delivered to them within 30 days, in the Sales history, or a loyalty lead: as before', () => [lead(Object.assign({ isSoldDelivered: true }, A)), lead(Object.assign({ priorSoldVehicle: '2027 Kia K4 LXS' }, A)), lead(Object.assign({ leadSource: 'KMF Loyalty' }, A))].map(d => status(panel(d, KIA, [DEL]).p)), ['(none)', '(none)', '(none)']);
  check('VinSolutions\' own sold flag keeps its own line', () => on(panel(lead({ inventoryWarning: true, saleOnRecord: 'status' }), KIA, [DEL]).p).slice(0, 28), 'VinSolutions flags this unit');

  console.log(' 6. the page reader keeps the sale on the lead\'s own record:');
  const a = src.indexOf('var isSoldDelivered = false;'), END = 'catch (_eSdd) {}', block = src.slice(a, src.indexOf(END, a) + END.length);   // by code, so packaged builds (no comments) are read too
  const page = o => 'Lead Info\nStatus:\tStatus: ' + o.status + '\nSales Rep:\tRep Name\nCreated:\t11/16/26 1:15p\nSource:\tShowroom (Walk-in)\n' + (o.sold ? 'Sale Info\n2027 Kia K4\nStatus:  Delivered\n' + (o.deal === false ? '' : 'Deal #:  60001\n') + 'Sold:  ' + o.sold + '\nBy:  Rep Name\n' : '') + 'Trade-in Info\n(none entered)\n';
  const rec = (o, cs, ls) => { try { return new Function('TEXT', 'currentStatus', 'leadSource', '_lpD', block + '\nreturn typeof saleOnRecord === "undefined" ? "MISSING" : saleOnRecord;')(page(o), cs || '', ls || 'Showroom (Walk-in)', () => {}); } catch (e) { return 'THREW ' + e.message; } };
  check('status Sold; an active lead with a sale and a deal number; neither', () => [rec({ status: 'Sold', sold: '11/18/26' }), rec({ status: 'Active', sold: '11/18/26' }), rec({ status: 'Active' }), rec({ status: 'Active', sold: '11/18/26', deal: false })], ['status', '11/18/26', '', '']);
  check('the status menu says Sold, on a lead that is not active', () => [rec({ status: 'Waiting' }, 'Sold'), rec({ status: 'Waiting' }, 'Sold', 'TrueCar')], ['status', '']);
  check('it travels with the lead, from the lead\'s own page only: the sale on a customer page can be another lead\'s', () => [/apptDetails, isSoldDelivered, saleOnRecord,/.test(src), /if \(k === 'saleOnRecord' && _pass1HadActiveFrame\) continue;/.test(src)], [true, true]);

  console.log(' 7. as before:');
  check('a car on our list', () => { const q = panel(lead(Object.assign({}, A, { stockNum: 'K0001', _pdUnitStock: 'K0001' })), KIA, [DEL]); return [on(q.p), status(q.p)]; }, ['confirmed in stock', '(none)']);
  check('off the list with no sold record: VinSolutions\' active status, or the others like it', () => [on(panel(lead(A), KIA, []).p), panel(lead(), KIA, []).d._lpOwnElse], ['confirmed in stock', 'not-here']);
  check('"Pending Finance", off the list and active in VinSolutions: available', () => on(panel(lead(A), KIA, [Object.assign({}, DEL, { status: 'pending', statusText: 'Pending Finance' })]).p), 'confirmed in stock');
  check('a deal in progress on the deal log is not a sale', () => { const q = panel(lead(), KIA, [], [{ stock: 'K0999', store: '6190', status: 'Contracted', dealDate: '2026-12-26' }]); return [status(q.p), q.d._lpSoldLog]; }, ['(none)', null]);
  check('Audi Lafayette: no sale is disclosed, and nothing changes', () => { const q = panel(lead(Object.assign({ dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi Q5 Premium', stockNum: 'P0999', _pdUnitStock: 'P0999' }, A)), [U('P0001', '2026', 'Audi', 'Q5 Premium', 'Black')], [row('P0999', '2026 Audi Q5 Premium', '2026-12-01', { store: '21135' })]); return [on(q.p), status(q.p), q.d._lpSoldLog]; }, ['confirmed in stock', '(none)', null]);
  check('an early VIN\'s tail as the stock number: delivered, so not on its way', () => { const x = { dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2026 Toyota RAV4 LE', stockNum: '44A123', _pdUnitStock: '44A123' }, T = [U('T0001', '2026', 'Toyota', 'RAV4 LE', 'White')];
    return [panel(lead(x), T, []).d._lpNotBuilt, panel(lead(Object.assign({ saleOnRecord: 'status' }, x)), T, [row('44A123', '2026 Toyota RAV4 LE', '2026-12-20', { store: '6189' })]).d._lpNotBuilt]; }, ['44A123', '']);
}
console.log('\n' + (fail ? 'FAILED \u2014 ' : 'PASSED \u2014 ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
