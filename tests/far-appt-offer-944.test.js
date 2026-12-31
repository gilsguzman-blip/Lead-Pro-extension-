#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('far-appt-offer-944.test.js');
// (v9.7.944) FOUR FIXES FROM THE 12/23 REPORT, all Honda Lafayette.
//  1. Leads 3134921049 and 3135046248 live more than 75 miles away. Add Appt told the draft "not today" and then listed only today's times: one
//     customer was offered that same morning, the other that morning's times on a Saturday. The times are now the next open day's.
//  2. Add Appt took the first reach-out's warm invite out of the prompt, so a text opened on "has sold". The warm line stays.
//  3. The first message to a customer that far away closes on the light invitation (owner, 11/27), not on "cash or financing?" or a video.
//  4. Lead 3134921877 claimed "Pre-owned and Certified Vehicles under $25,000!" with a Civic on it and no stock number. The draft promised "the
//     Civic". It is now told which pre-owned ones fit the offer, or that none does, or that we have not looked.
// Executes the shipped computeAppointmentTimes, populateFromData, buildUserPrompt, _lpNoDayTimes, _lpChipTimesBoth, _lpImxOfferFit,
// _lpBuildSmsRefinePrompt on a fixed clock. Placeholder data only.
//
// Usage: node tests/far-appt-offer-944.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: far-appt-offer-944.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 900)); } }

const CT = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h + 6, mi), p2 = n => String(n).padStart(2, '0');   // every date here is Central Standard Time
const D9 = CT(2026, 12, 9, 9, 20), D23 = CT(2026, 12, 23, 9, 20), D24 = CT(2026, 12, 24, 10, 0);          // a plain Wednesday, the 23rd, Christmas Eve
// public ZIP codes, for the distance only: in town, under 75 miles, over 75 in state, out of state
const NEAR = { customerZip: '70506', customerState: 'LA' }, MID = { customerZip: '70601', customerState: 'LA' }, FAR = { customerZip: '70001', customerState: 'LA' }, OOS = { customerZip: '77840', customerState: 'TX' };
const U = (stock, y, model, color, cond, price) => ({ stock, vin: '', vehicle: y + ' Honda ' + model, year: y, make: 'Honda', model, condition: cond, certified: cond === 'cpo', class: 'Car', body: '4D Sedan', color,
  odometer: cond === 'new' ? 5 : 21000, daysOnLot: 10, price });
const SI = U('H0001', '2026', 'Civic Si', 'Urban Gray Pearl', 'new', 32000), ALT = U('H0002', '2021', 'Accord Sport 2.0T', 'Platinum White Pearl', 'cpo', 26000);
const LOT = [SI, ALT, U('H0003', '2023', 'Civic Sport Touring', 'Platinum White Pearl', 'cpo', 24500), U('H0004', '2019', 'Civic LX', 'Aegean Blue Metallic', 'cpo', 18500), U('H0005', '2024', 'Civic EX', 'Rallye Red', 'used', 26900),
  U('H0006', '2026', 'Civic LX', 'Rallye Red', 'new', 24900), U('H0007', '2020', 'Pilot EX-L', 'Modern Steel Metallic', 'used', 23900), U('H0008', '2022', 'CR-V EX', 'Radiant Red Metallic', 'used', 27900)];
const CIVIC = { vehicle: '2026 Honda Civic Si', condition: 'New', stockNum: 'H0001' };
const SOLD = { vehicle: '2020 Honda Accord Sport', condition: 'Pre-Owned', stockNum: 'H0009', _pdStatus: 'S', _pdUnitStock: 'H0009', inventoryWarning: true };
const OFFER = 'REQUEST FROM INQUIRY: Customer claimed the website offer "Pre-owned and Certified Vehicles under $25,000!"\n';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let src, sb; try { src = fs.readFileSync(f, 'utf8'); sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.console.log = () => {}; sb.console.warn = () => {}; sb.__FIX = D23; sb.__LOT = LOT;
  const run = e => vm.runInContext(e, sb);
  run('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); } FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  // x: lead fields; o.chip: Add Appt pressed; o.said: what the customer wrote today; o.offer: the claimed offer; o.lot: units, null = inventory not loaded
  const load = (ms, x, o) => { o = o || {}; sb.__FIX = ms;
    const c = new Date(ms - 6 * 3600000), day = `${p2(c.getUTCMonth() + 1)}/${p2(c.getUTCDate())}/${c.getUTCFullYear()}`;
    const h = (o.offer ? OFFER : '') + (o.said ? `[${day} 8:50 AM] [CUSTOMER] Inbound Text Message\n  ${o.said}\n` : '') + (o.after ? `[${day} 8:30 AM] [AGENT] Outbound Text Message\n  Test, thanks for reaching out about the Civic. Would you like to come see it?\n` : '')
      + `[${day} 8:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n`;
    const d = Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vin: '', stockNum: '', condition: '', dealerId: '24399', store: 'Community Honda Lafayette', leadSource: o.offer ? 'Identitymax' : 'Cargurus',
      convState: o.said || o.after ? 'active-follow-up' : 'first-touch', leadAgeDays: 0, hasOutbound: !!o.after, hasCustomerReply: !!o.said, totalNoteCount: 2, phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: o.said || '',
      relationshipSignals: { unansweredQuestions: [] }, history: h, conversationBrief: h, context: h, autoLeadId: 'TEST944', outboundSends: [] }, x || {});
    sb.__L = d; sb.__U = o.lot === undefined ? LOT : (o.lot || []);
    run('_lpValueFactCache["24399"] = { inv: { units: globalThis.__U }, invRaw: { units: globalThis.__U, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true };'
      + 'activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L; window._lpGrabStartedAt = 0; window._activeLeadId = "' + d.autoLeadId + '"; window._lpAddApptLeadId = ' + (o.chip ? '"' + d.autoLeadId + '"' : '""') + '; window._lpAddApptAt = ' + (o.chip ? 'Date.now()' : '0') + ';');
    return d; };
  const gen = (ms, x, o) => { const d = load(ms, x, o); sb.populateFromData(d); if (o && o.distance) run('activeFlags.add("distance")'); const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') })));
    return { d, p, opts: p.split('\n').filter(l => /^Option: /.test(l)).map(l => l.slice(8)) }; };
  const L = (...a) => Object.assign({}, ...a), line = (p, rx) => p.split('\n').map(l => l.trim()).filter(l => rx.test(l))[0] || '(no line)';
  const WARM = /FIRST REACH-OUT — WARM INVITE WITH TWO TIMES/, LIGHT = /FIRST REACH-OUT — LIGHT VISIT INVITE, NO TIMES/, chip = { chip: true };

  console.log(' 1. Add Appt for a customer more than 75 miles away:');
  const fc = gen(D9, L(CIVIC, FAR), chip), oc = gen(D9, L(CIVIC, OOS), chip);
  check('in state: both times are for tomorrow, none for today', () => [fc.opts.length, fc.opts.every(o => /Thursday, December 10$/.test(o)), fc.opts.some(o => /today/.test(o))], [2, true, false]);
  check('out of state: the same', () => [oc.opts.length, oc.opts.every(o => /Thursday, December 10$/.test(o)), oc.opts.some(o => /today/.test(o))], [2, true, false]);
  check('in state: nothing in the prompt says "no appointment times" or to lead with today', () => [/No appointment times and no day/.test(fc.p), /OFFER THE SOONEST REAL OPENING FIRST/.test(fc.p), /great availability today/i.test(fc.p), /The day for this visit is the next open day or later, never today/.test(line(fc.p, /^STORE STATUS/))], [false, false, false, true]);
  check('in state: the special-trip line asks for the two times', () => line(fc.p, /^- A VISIT IS A SPECIAL TRIP/).replace(/^.*from the store\. /, ''), 'The agent asked for the appointment: offer the two SUGGESTED APPOINTMENT TIMES, which are for the next open day, never today, and say what will be ready for them.');
  check('out of state: the decision line closes on the two suggested times (it used to say no slot in the prompt applies)', () => [/Close with the two SUGGESTED APPOINTMENT TIMES in this prompt, the same in the text, the email and the voicemail\. Any other slot,/.test(line(oc.p, /^VISIT DECISION/)), /Any slot, time example/.test(oc.p)], [true, false]);
  check('the example in the invite is the real pair with its day', () => { const a = fc.opts.map(o => o.replace(/ Thursday.*/, '')); return fc.p.includes('for example "I have ' + a[0] + ' and ' + a[1] + ' open Thursday. Which works better?"'); }, true);
  check('Christmas Eve: Saturday 12/26, and the timing line names the day, not "tomorrow"', () => { const g = gen(D24, L(CIVIC, FAR), chip); return [g.opts.every(o => /Saturday, December 26$/.test(o)), g.opts.length, line(g.p, /^TIMING —/).slice(0, 72)]; }, [true, 2, 'TIMING — NEXT-DAY: Appointments are for Saturday, December 26. Be proact']);
  check('the day before: Christmas Eve, open till 5', () => { const g = gen(D23, L(CIVIC, OOS), chip); return [g.opts.length, g.opts.every(o => /Thursday, December 24$/.test(o))]; }, [2, true]);
  check('a later message, not the first: next open day as well', () => gen(D9, L(CIVIC, FAR), { chip: true, after: true }).opts.every(o => /Thursday, December 10$/.test(o)), true);
  check('out of state by the state on the lead, no ZIP to measure: next open day too', () => { const g = gen(D9, L(CIVIC, { customerZip: '', customerState: 'TX' }), chip); return [g.opts.length, g.opts.every(o => /Thursday, December 10$/.test(o)), /more than 75 miles/.test(g.p)]; }, [2, true, false]);
  check('no ZIP or state, and the agent pressed Distance with Add Appt: next open day too', () => { const g = gen(D9, L(CIVIC, { customerZip: '', customerState: '' }), { chip: true, distance: true }); return [g.opts.length, g.opts.every(o => /Thursday, December 10$/.test(o))]; }, [2, true]);
  check('they wrote that they are coming this afternoon: today\'s times stay', () => [FAR, OOS].map(z => { const g = gen(D9, L(CIVIC, z), { chip: true, said: 'I can come this afternoon' }); return [g.opts.length > 0 && g.opts.every(o => /today$/.test(o)), /- THEY SAID THEY ARE COMING TODAY/.test(g.p), /never today|not today by default|not later today/.test(g.p)]; }), [[true, true, false], [true, true, false]]);
  check('forms of it', () => { const say = t => { const d = load(D9, L(CIVIC, FAR), { said: t }); return run('_lpComingToday')(d); };
    return [['I am on my way', 'Heading there now, be there by 2', 'We will be in town today', 'Could I see it tonight?'].map(say), ['I can\'t make it today', 'Is it available?', 'I won\'t be able to come this afternoon', 'Maybe next week'].map(say)]; }, [[true, true, true, true], [false, false, false, false]]);
  check('control: in town and under 75 miles, Add Appt still offers today', () => [NEAR, MID].map(z => { const g = gen(D9, L(CIVIC, z), chip); return [g.opts.length, g.opts.every(o => /today$/.test(o))]; }), [[2, true], [2, true]]);
  check('control: far away without the chip, no times', () => [FAR, OOS].map(z => { const p = gen(D9, L(CIVIC, z)).p; return [LIGHT.test(p), /no specific appointment times and no same-day push/.test(line(p, /^VISIT DECISION/))]; }), [[true, true], [true, true]]);
  check('computeAppointmentTimes: the third argument skips today; without it nothing changed', () => { load(D9, CIVIC); const c = run('computeAppointmentTimes'), a = c('Community Honda Lafayette', 'X'), b = c('Community Honda Lafayette', 'X', true); return [/today$/.test(a.time1), /December 10$/.test(b.time1), /December 10$/.test(b.time2), b.time1 !== b.time2]; }, [true, true, true, true]);

  console.log(' 2. the finished draft, when the chip was pressed:');
  check('a time with no day gets the trip\'s day', () => { gen(D9, L(CIVIC, FAR), chip); const t = run('_lpTripApptFor')(sb.__L), a = t.time1.replace(/ Thursday.*/, ''), b = t.time2.replace(/ Thursday.*/, '');
    return run('_lpNoDayTimes')('Test, would ' + a + ' or ' + b + ' work for you?', 'sms').replace(a, 'A').replace(b, 'B'); }, 'Test, would Thursday at A or B work for you?');
  check('neither the text nor the email has times (out of state): the trip\'s pair is added to both', () => { const g = gen(D9, L(CIVIC, OOS), chip); run('window._lpLastVisitDecision = _lpLastVisitDecision;');
    const r = run('_lpChipTimesBoth')('Test, the Civic Si is here.\nAgent Name', 'Hi Test,\n\nThe Civic Si is here.\n\nAgent Name', g.d); return r ? [/Thursday/.test(r.sms), /Thursday/.test(r.email), /today/i.test(r.sms + r.email)] : 'nothing added'; }, [true, true, false]);
  check('another lead\'s draft never gets that pair', () => { gen(D9, L(CIVIC, FAR), chip); return run('_lpTripApptFor')({ autoLeadId: 'OTHER1' }); }, null);
  check('control: a local lead after it has no trip pair', () => { gen(D9, L(CIVIC, FAR), chip); gen(D9, L(CIVIC, NEAR), chip); return run('_lpTripApptFor')(sb.__L); }, null);

  console.log(' 3. Add Appt keeps the warm opening on a first reach-out:');
  const sf = gen(D9, L(SOLD, FAR), chip), sn = gen(D9, L(SOLD, NEAR), chip);
  check('the warm invite with two times is there, any distance', () => [NEAR, MID, FAR, OOS].map(z => WARM.test(gen(D9, L(CIVIC, z), chip).p)), [true, true, true, true]);
  check('the car sold: the warm line opens, then the sold news, then the one we have', () => [sf, sn].map(g => [line(g.p, /^1\. One warm line/).slice(-44), line(g.p, /^3\. A warm invitation/)]), Array(2).fill(['It opens the message, right after their name.'.slice(-44),
    '3. A warm invitation that follows from it: say once, plainly, that the 2020 Honda Accord Sport has sold, then invite them to come see what we have instead (the 2021 Honda Accord Sport 2.0T (Platinum White Pearl) — Certified Pre-Owned).']));
  // only the automated assistant has written: the light ask (no times) used to print beside the two times
  const BOT = { hasOutbound: true, outboundSends: [{ ms: D9 - 600000, title: 'Outbound Email', body: 'By: Assistant One Virtual Assistant Community Honda\nThanks for reaching out about the 2026 Honda Civic Si.' }] };
  check('only the assistant has written: the light "no times" ask is not printed beside the two times', () => [FAR, OOS].map(z => { const p = gen(D9, L(CIVIC, z, BOT), chip).p; return [/FIRST HUMAN TOUCH — LIGHT ASK, NO TIMES/.test(p), WARM.test(p)]; }), [[false, true], [false, true]]);
  check('the text rewrite is told to open on the warm line too', () => { gen(D9, L(CIVIC, FAR), chip); run('window._lpLastVisitDecision = _lpLastVisitDecision;'); return /This is our first/.test(String(run('_lpBuildSmsRefinePrompt')('Test, the Civic Si is here on the lot. I have 10:30 AM and 12:00 PM open Thursday. Which works better?\nAgent Name', 'Hi Test,\n\nThe Civic Si is here.\n\nAgent Name', sb.__L))); }, true);
  check('control: a later message with the chip has no first reach-out block', () => /FIRST REACH-OUT —/.test(gen(D9, L(CIVIC, NEAR), { chip: true, after: true }).p), false);

  console.log(' 4. the first message to a customer far away closes on the light invitation:');
  const fl = gen(D9, L(CIVIC, FAR)).p, ol = gen(D9, L(CIVIC, OOS)).p;
  check('no "Ask ONE qualifying question", cash or financing', () => [fl, ol].map(p => [/Ask ONE qualifying question/.test(p), /financing or cash|cash or financ/i.test(p)]), [[false, false], [false, false]]);
  check('out of state it says so', () => /- No qualifying question in this message: the invitation is the close\./.test(ol), true);
  check('a video or the numbers may be offered, never as the closing question', () => [fl, ol].map(p => /You may offer a video walkaround, photos or the numbers ahead of it, in one plain statement, never as the question the message ends on\./.test(line(p, /^- A VISIT IS A SPECIAL TRIP/))), [true, true]);
  check('and the context line closes on the invitation, with no push for the soonest time', () => [fl, ol].map(p => { const c = line(p, /^- CONTEXT:/); return [/lose on the light invitation \(see FIRST REACH-OUT\)/.test(c), /soonest workable time/.test(p)]; }), [[true, false], [true, false]]);
  check('control: a later message to an out-of-state customer still asks its one question', () => /Ask ONE qualifying question/.test(gen(D9, L(CIVIC, OOS), { after: true }).p), true);
  check('control: in town, the first message still has its two times for today', () => { const g = gen(D9, L(CIVIC, NEAR)); return [WARM.test(g.p), g.opts.every(o => /today$/.test(o))]; }, [true, true]);

  console.log(' 5. the pre-owned offer under $25,000 with a model on the lead and no stock number:');
  const off = (veh, cond, o, x) => gen(D9, L({ vehicle: veh, condition: cond || '' }, NEAR, x), L({ offer: true }, o)).p, RANGE = /^- On our lot now and priced in that range:/;
  const inRange = p => line(p, RANGE).replace(/^- On our lot now and priced in that range: /, '').replace(/\. (?:These are|This is).*/, '');
  const cv = off('Honda Civic', 'Used');
  check('the two that fit are named, with their year, trim and certified mark; the $26,900 one and the new one are not', () => inRange(cv), 'certified pre-owned 2023 Civic Sport Touring (Platinum White Pearl); certified pre-owned 2019 Civic LX (Aegean Blue Metallic)');
  check('no stock number and no price of ours', () => [/H000[34]/.test(cv), /24,?500|18,?500/.test(cv)], [false, false]);
  check('the guidance starts with those, and the visit is to see them', () => [/starting with the ones the INVENTORY line lists/.test(cv), /starting with the Honda Civic/.test(cv), /invite them in to see the ones the INVENTORY line lists and the others under \$25,000/.test(cv)], [true, false, true]);
  check('the warm invite is to see those, or to go over the range when none fits: never "the Honda Civic"', () => [cv, off('Honda CR-V', 'Used')].map(p => line(p, /^\d\. A warm invitation/).replace(/^\d\. A warm invitation that follows from it: /, '').slice(0, 78)), ['come see the ones the INVENTORY line lists, which fit the offer they claimed.', 'come see our pre-owned and certified vehicles in the range of the offer and go']);
  check('the certified ones are said to be certified', () => /- Certified: one marked "certified pre-owned" above is certified\. When you name it, say so, once \("the 2023 Civic Sport Touring is available, and it's certified"\)\./.test(cv), true);
  check('the same with no condition on the lead, or "New" on it: the offer is pre-owned', () => [inRange(off('Honda Civic', '')), inRange(off('2026 Honda Civic', 'New'))].map(t => /^certified pre-owned 2023 Civic Sport Touring .*2019 Civic LX/.test(t)), [true, true]);
  check('the year they named comes first', () => inRange(off('2019 Honda Civic', 'Used')).slice(0, 33), 'certified pre-owned 2019 Civic LX');
  check('a trim they named that is not there is never claimed', () => /- They named the EX-L; none of these is one\./i.test(off('Honda Civic EX-L', 'Used')), true);
  const cr = off('Honda CR-V', 'Used');
  check('none in range (one above it): say so once, never "we have none", never that one', () => [/- No pre-owned CR-V on our lot is priced in that range today\./.test(cr), /never that we have no CR-V at all/.test(cr), /2022 CR-V EX/.test(line(cr, RANGE)), /never write that one is here in that range, or that you will have "the Honda CR-V" ready/.test(cr)], [true, true, false, true]);
  const nl = off('Honda Civic', 'Used', { lot: null });
  check('inventory not loaded: neither named nor denied, and no promise of the car', () => [RANGE.test(nl), /No pre-owned Civic on our lot/.test(nl), /invite them in to see the Honda Civic/.test(nl), /starting with the Honda Civic/.test(nl)], [false, false, false, false]);
  check('...its state is "unknown", not "none"', () => { load(D9, { vehicle: 'Honda Civic', condition: 'Used' }, { offer: true, lot: null }); const a = run('_lpImxOfferFit')(sb.__L).state; load(D9, { vehicle: 'Honda Civic', condition: 'Used' }, { offer: true }); run('_lpValueFactCache["24399"].fetchedAt = 0; _lpValueFactCache["24399"].invSettledAt = 0; _lpValueFactCache["24399"]._settled = false; window._lpGrabStartedAt = Date.now();'); return [a, run('_lpImxOfferFit')(sb.__L).state]; }, ['unknown', 'unknown']);
  check('one of theirs has no price on record: not "none"', () => { load(D9, { vehicle: 'Honda CR-V', condition: 'Used' }, { offer: true, lot: [Object.assign({}, LOT[7], { price: 0 })] }); const r = run('_lpImxOfferFit')(sb.__L); return r && r.state; }, 'unknown');
  check('the offer\'s $25,000 is not taken for their budget', () => { const d = load(D9, { vehicle: 'Honda Civic', condition: 'Used' }, { offer: true }); const day = '12/09/2026'; d.history = d.conversationBrief = d.context = `[${day} 8:05 AM] [CUSTOMER] Lead Received\n  Customer claimed the website offer "Pre-owned and Certified Vehicles under $25,000!" -- keep it under $25,000\n` + d.history; const b = run('_lpBudgetStock')(d); return b ? 'read as a budget' : 'no'; }, 'no');
  check('control: a stock number on the lead, the car is theirs and the offer wording stays', () => { load(D9, { vehicle: '2023 Honda Civic Sport Touring', condition: 'Used', stockNum: 'H0003' }, { offer: true }); return [run('_lpImxOfferFit')(sb.__L), run('_lpImxStock')(sb.__L)]; }, [null, '']);
  check('control: the new-vehicle offer, no offer at all, and no model named', () => { const fit = (x, t) => { const d = load(D9, x, { offer: true }); d.history = d.conversationBrief = d.context = d.context.replace('Pre-owned and Certified Vehicles under $25,000!', t); return run('_lpImxOfferFit')(d); };
    return [fit({ vehicle: 'Honda Civic', condition: 'New' }, 'New Vehicles under $30,000!'), (load(D9, { vehicle: 'Honda Civic', condition: 'Used' }), run('_lpImxOfferFit')(sb.__L)), fit({ vehicle: '' }, 'Pre-owned and Certified Vehicles under $25,000!')]; }, [null, null, null]);
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
