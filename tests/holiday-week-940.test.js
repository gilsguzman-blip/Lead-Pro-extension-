#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('holiday-week-940.test.js');
// The agents' machines run on Central time (see early-close-895).
process.env.TZ = 'America/Chicago';
// (v9.7.940) THE TWO EVES, THE TWO CLOSED DAYS, AND A HOLIDAY WISH. Owner, 12/23: "For Christmas Eve, we're closing early do not suggest an
// appointment past 4pm, Christmas day we're closed so push next appointments to Saturday. New Year's eve the same thing. Closed New Year's
// day push next appointment to Saturday." and "add a little holiday cheer into messaging for Christmas and New Year".
// Executes the shipped guards, buildUserPrompt, the rewrite prompt, the fact overrides and the lifted signature functions on fixed Central
// clocks. Placeholder data only.
//
// Usage: node tests/holiday-week-940.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: holiday-week-940.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const CT = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h + 6, mi), p2 = n => String(n).padStart(2, '0');   // every date here is in Central Standard Time
const D22 = CT(2026, 12, 22, 9, 0), D23 = CT(2026, 12, 23, 14, 30), D24 = CT(2026, 12, 24, 10, 0), D24L = CT(2026, 12, 24, 15, 45), D25 = CT(2026, 12, 25, 10, 0),
  D26 = CT(2026, 12, 26, 10, 0), D30 = CT(2026, 12, 30, 10, 0), D31 = CT(2026, 12, 31, 10, 0), J2 = CT(2027, 1, 2, 10, 0), J12 = CT(2027, 1, 12, 10, 0), D10 = CT(2026, 12, 10, 10, 0);

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let src, sb; try { src = fs.readFileSync(f, 'utf8'); sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  sb.console.log = () => {}; sb.console.warn = () => {}; sb.__FIX = D23;
  const run = e => vm.runInContext(e, sb);
  run('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); } FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  const lead = (ms, said, x) => {
    const d = new Date(ms - 6 * 3600000), day = `${p2(d.getUTCMonth() + 1)}/${p2(d.getUTCDate())}/${d.getUTCFullYear()}`;
    const h = (said ? `[${day} 8:50 AM] [CUSTOMER] Inbound Text Message\n  ${said}\n` : '') + `[${day} 8:30 AM] [AGENT] Outbound Text Message\n  Test, thanks for reaching out about the RAV4. Would you like to come see it?\n`
      + `[${day} 8:00 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n`;
    return Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2026 Toyota RAV4', condition: 'New', dealerId: '6189', store: 'Community Toyota Baytown',
      leadSource: 'Dealer.com', convState: 'active-follow-up', leadAgeDays: 0, hasOutbound: true, hasCustomerReply: !!said, totalNoteCount: 4, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '12345',
      relationshipSignals: { unansweredQuestions: [] }, lastInboundMsg: said || '', conversationBrief: h, history: h, context: '', autoLeadId: 'TEST017S', outboundSends: [] }, x || {});
  };
  const load = (ms, said, x) => { sb.__FIX = ms; const d = lead(ms, said, x); sb.__L = d; run('activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L; window._lpGrabStartedAt = 0;'); return d; };
  const prompt = (ms, said, x) => { const d = load(ms, said, x); sb.populateFromData(d); return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); };
  const guard = (ms, t, x) => { load(ms, '', x); return run('_lpPastTimeGuard')(run('_lpHouseGuard')(t, 'sms'), 'sms'); };
  const LOCK = day => ({ customerScheduleConstraint: 'CUSTOMER SPECIFIED DAY: Customer said ' + day + ' is when they are available. LOCK IN ' + day + ' - do NOT offer any other day. Offer two specific times on ' + day + ' only.' });

  console.log(' 1. the day they named:');
  const pf = prompt(D23, 'Friday works for me', LOCK('Friday'));
  check('12/23, "Friday works for me" -> closed for Christmas Day, pivot to Saturday; Friday is not locked in (it was)', () =>
    [/CUSTOMER NAMED A CLOSED DAY — the customer asked for Friday, but the store is CLOSED Friday for Christmas Day\./.test(pf), /let them know we are closed Friday for Christmas Day, and pivot to the next OPEN day going forward: Saturday/.test(pf), /LOCK IN Friday/.test(pf)], [true, true, false]);
  const pn = prompt(D30, 'Friday works', LOCK('Friday'));
  check('12/30, "Friday works" -> closed for New Year\'s Day, pivot to Saturday', () => [/CLOSED Friday for New Year’s Day\./.test(pn), /going forward: Saturday/.test(pn), /LOCK IN Friday/.test(pn)], [true, true, false]);
  const pt = prompt(D23, 'Thursday works for me', LOCK('Thursday'));
  check('control: 12/23, "Thursday works" (Christmas Eve, open) -> still Thursday', () => [/LOCK IN Thursday/.test(pt), /NAMED A CLOSED DAY/.test(pt)], [true, false]);
  check('control: the Friday of an ordinary week (12/10) is open, Sunday is not', () => { load(D10); return [run('_lpDayOpen')('6189', 'friday'), run('_lpDayOpen')('6189', 'sunday')]; }, [true, false]);
  check('_lpNextOpenDay from Friday: Saturday on 12/23; from Saturday in an ordinary week: Monday', () => { load(D23); const a = run('_lpNextOpenDay')('6189', 'friday'); load(D10); return [a, run('_lpNextOpenDay')('6189', 'saturday')]; }, ['saturday', 'monday']);
  const off = prompt(D22, 'I am off Friday');
  check('"I am off Friday" on 12/22 -> day off noted, closed for Christmas Day (it said "offer times on Friday ONLY")', () =>
    [/CUSTOMER DAY-OFF NOTED — BUT THE STORE IS CLOSED FRIDAY: [^\n]*CLOSED that day for Christmas Day\./.test(off), /DAY-OFF OVERRIDE/.test(off)], [true, false]);
  check('the generate-time reading of the day ("Friday" where the page read said Thursday) -> closed, Saturday 12/26, not a lock', () => {
    load(D23); const F = run('LP_FACT_FENCE_OPEN'), C = run('LP_FACT_FENCE_CLOSE'), id = run('LP_FACT_IDS.DAYLOCK');
    const keep = run('_lpFactDecide'); run('_lpFactDecide = function () { return { source: "comprehension", fired: true, value: "Friday", quote: "Friday works" }; }');
    try { const r = JSON.stringify(run('_lpApplyFactOverrides')('A\n' + F + id + '⟧\nLOCK IN Thursday\n' + C + id + '⟧\nB', {}, () => {}));
      return [/CLOSED Friday for Christmas Day/.test(r), /two specific times on Saturday 12\/26 instead/.test(r), /LOCK IN/.test(r)]; } finally { sb.__k = keep; run('_lpFactDecide = globalThis.__k'); } }, [true, true, false]);

  console.log(' 2. the time they said they can make it:');
  const opts = p => (p.match(/^(?:First option|Second option|Option): [^\n]*/gm) || []).map(l => l.replace(/^[^:]*: /, ''));
  const p5 = prompt(D24, 'I get off at 5, can I come by at 5:30 today?');
  check('Christmas Eve, "I get off at 5" -> Saturday times, and it says why (it offered 5:30 PM and 6:00 PM today)', () =>
    [opts(p5), /WE CLOSE EARLY FOR CHRISTMAS EVE, BEFORE THEY CAN GET HERE \(the last appointment that day is 4:00 PM\)/.test(p5)], [['10:00 AM Saturday, December 26', '11:30 AM Saturday, December 26'], true]);
  check('New Year\'s Eve, the same -> Saturday, January 2', () => opts(prompt(D31, 'I get off at 5, can I come by at 5:30 today?')), ['10:00 AM Saturday, January 2', '11:30 AM Saturday, January 2']);
  check('Christmas Eve, "I can be there at 2" -> 2:30 and 3:00 PM today; "at 3:15" -> 3:30 and 4:00', () =>
    [opts(prompt(D24, 'I can be there at 2')), opts(prompt(D24, 'I can be there at 3:15'))], [['2:30 PM today', '3:00 PM today'], ['3:30 PM today', '4:00 PM today']]);
  check('control: an ordinary day (12/22, open till 8), "I get off at 5" -> 5:30 and 6:00 PM today', () => opts(prompt(D22, 'I get off at 5')), ['5:30 PM today', '6:00 PM today']);
  check('Lafayette (closes at 7), "I get off at 6": no 6:30 or 7:00 PM today, the last appointment is 6:00 (it offered both)', () =>
    opts(prompt(D22, 'I get off at 6', { dealerId: '24399', store: 'Community Honda Lafayette' })).filter(t => /6:30|7:00/.test(t)), []);
  check('control: Baytown (closes at 8), "I get off at 6" -> 6:30 and 7:00 PM today', () => opts(prompt(D22, 'I get off at 6')), ['6:30 PM today', '7:00 PM today']);
  const arr = 'CUSTOMER ARRIVAL TIME: Customer said they arrive/get off around 5 . Offer appointment times AFTER this time - not before.';
  const pa = prompt(D24, '', { customerScheduleConstraint: arr }), pa22 = prompt(D22, '', { customerScheduleConstraint: arr });
  check('the arrival-time constraint on Christmas Eve: "Do NOT offer a time today ... two times on Saturday 12/26", no "Evening only"', () =>
    [/We close early today for Christmas Eve and the last appointment is 4:00 PM[^\n]*offer two times on Saturday 12\/26\./.test(pa), /Evening only/.test(pa)], [true, false]);
  check('control: the same constraint on 12/22 -> two times after 5:30 PM, evening only', () => [/REQUIRED: Offer two times AFTER 5:30 PM that are within store hours\./.test(pa22), /Evening only/.test(pa22)], [true, true]);
  check('Christmas Eve, free around 2 -> still today, after 2:30 PM and none after 4:00 PM', () => { const q = prompt(D24, '', { customerScheduleConstraint: arr.replace('around 5', 'around 2') });
    return [/REQUIRED: Offer two times AFTER 2:30 PM that are within store hours, and none after 4:00 PM today \(Christmas Eve\)\./.test(q), /Do NOT offer a time today/.test(q)]; }, [true, false]);
  check('the last appointment of a day: 7:00 PM Baytown, 6:00 Lafayette, 5:00 Audi Saturday, 4:00 on the eves, none on a holiday or Sunday', () => {
    const L = (y, m, d, id) => run('_lpLastApptMins')(new Date(y, m - 1, d, 12), id);
    return [L(2026, 12, 22, '6189'), L(2026, 12, 22, '24399'), L(2026, 12, 26, '21135'), L(2026, 12, 24, '6190'), L(2026, 12, 31, '21135'), L(2026, 12, 25, '6189'), L(2027, 1, 1, '6191'), L(2026, 12, 27, '6189')]; },
    [1140, 1080, 1020, 960, 960, null, null, null]);

  console.log(' 3. what the prompt says about the days:');
  const p23 = prompt(D23);
  check('EARLY CLOSE: a later time they name is not confirmed; 4:00 PM or earlier, or Saturday 12/26', () =>
    /EARLY CLOSE: Thursday 12\/24 is Christmas Eve -- every store closes at 5 PM\. On that day offer no time after 4:00 PM\. If they name a later time that day, do not confirm it: say we close early for Christmas Eve, and offer 4:00 PM or earlier, or Saturday 12\/26\./.test(p23), true);
  check('the hours block lists the two days; an ordinary week lists none', () =>
    [/Thursday 12\/24 \(Christmas Eve\): 9 AM - 5 PM, last appointment 4:00 PM\n  Friday 12\/25 \(Christmas Day\): CLOSED/.test(p23), /last appointment 4:00 PM/.test(prompt(D10))], [true, false]);
  check('"tomorrow at 6 pm" on 12/23: the logistics line no longer says to confirm it outright; an ordinary week is unchanged', () =>
    [/confirm the time if they proposed one \(unless the CALENDAR REFERENCE rules it out/.test(prompt(D23, 'tomorrow at 6 pm')), /confirm the time if they proposed one, give OUR ADDRESS/.test(prompt(D10, 'tomorrow at 6 pm'))], [true, true]);

  console.log(' 4. a draft that names a late time on an eve:');
  const G = (n, ms, t, want, x) => check(n + ': "' + t + '"', () => guard(ms, t, x), want);
  G('12/23', D23, 'Test, would 5:15 PM or 6:00 PM tomorrow work?', 'Test, would 3:15 PM or 4:00 PM tomorrow work?');
  G('12/23, no AM/PM', D23, 'Test, would 5:15 or 6:00 tomorrow work?', 'Test, would 3:15 or 4:00 tomorrow work?');
  G('12/23, one of two', D23, 'Test, would 3:30 PM or 5:00 PM tomorrow work?', 'Test, would 2:30 PM or 3:30 PM tomorrow work?');
  G('12/23, the day named', D23, 'Test, I have 6:00 PM on Thursday, December 24 open.', 'Test, I have 4:00 PM on Thursday, December 24 open.');
  G('12/23, evening', D23, 'Test, can you stop by tomorrow evening?', 'Test, can you stop by tomorrow afternoon?');
  G('12/23, only the eve\'s time', D23, 'Test, would 7:00 PM today or 5:30 PM tomorrow work?', 'Test, would 7:00 PM today or 4:00 PM tomorrow work?');
  G('12/24', D24, 'Test, would 4:30 PM or 5:15 PM today work?', 'Test, would 3:15 PM or 4:00 PM today work?');
  G('12/24, 3:45 PM, nothing left today', D24L, 'Would 4:45 PM or 5:15 PM today work?', 'Would 10:00 AM or 11:30 AM Saturday work?');
  G('12/31', D31, 'Test, does 5:30 PM today work?', 'Test, does 4:00 PM today work?');
  G('12/31, both days', D31, 'Would 5:30 PM today or 10:00 AM tomorrow work?', 'Would 4:00 PM today or 10:00 AM Saturday work?');
  G('their own time, said why it moved', D23, 'Sounds good, see you at 5:30 PM tomorrow!', 'Sounds good, see you at 4:00 PM tomorrow! We close early for Christmas Eve, so 4:00 PM is our last appointment that day.', { lastInboundMsg: 'I can be there at 5:30 tomorrow' });
  for (const [n, ms, t, x] of [['our closing time', D24, 'We close at 5 PM today for Christmas Eve.'], ['closing early', D24, 'We\'re closing early at 5 PM today.'], ['a call', D23, 'I\'ll call you at 5:30 PM tomorrow.'],
    ['what they asked', D23, 'You asked about 5:30 PM tomorrow, but we close early.'], ['valid times', D23, 'Would 3:15 PM or 4:00 PM tomorrow work?'], ['another day', D23, 'Test, does 5:30 PM Saturday work?'],
    ['another date', D23, 'Test, does 5:30 PM on December 30 work?'], ['a later Thursday, by its date', D23, 'Does Thursday, January 7 at 5:30 PM work?'], ['today, an ordinary day', D22, 'Would 6:00 PM today work?'], ['an ordinary Thursday', D10, 'Would Thursday at 6:00 PM work?'],
    ['a booked appointment', D23, 'See you at 4:30 PM tomorrow.', { hasApptSet: true, apptDetails: '12/24/2026 4:30 PM' }]]) G('left alone, ' + n, ms, t, t, x);

  console.log(' 5. a draft that asks them in on a closed day:');
  G('12/24, no time', D24, 'Test, would tomorrow or Saturday work for you to come in?', 'Test, would Saturday work for you to come in?');
  G('12/31, no time', D31, 'Test, can you come by tomorrow morning?', 'Test, can you come by Saturday morning?');
  G('three days', D23, 'Would Thursday, Friday or Saturday work for you?', 'Would Thursday or Saturday work for you?');
  G('Saturday first', D24, 'Would Saturday or tomorrow work better?', 'Would Saturday work better?');
  G('the day in brackets', D24, 'Would tomorrow (Friday, December 25) at 10:00 AM work?', 'Would Saturday, December 26 at 10:00 AM work?');
  G('a wish beside it', D23, 'Merry Christmas and I hope 10:00 AM Friday works for you.', 'Merry Christmas and I hope 10:00 AM Saturday works for you.');
  G('before Christmas', D23, 'Would you like to come in before Christmas, Thursday or Friday?', 'Would you like to come in before Christmas, Thursday or Saturday?');
  for (const t of ['We are closed Friday for Christmas.', 'Hope you have a great Christmas on Friday!', 'I will send the numbers over Friday.', 'I will send the numbers over Friday. Would 10:00 AM Saturday work?']) G('left alone', D23, t, t);

  console.log(' 6. the wish: who gets one, and which:');
  const wish = (ms, said, x) => { load(ms, said, x); const c = run('_lpCheer')(null, true); return c ? c.wish : null; };
  check('12/19 none, 12/20 and 12/25 Merry Christmas, 12/26 and 1/5 Happy New Year, 1/6 none', () =>
    [CT(2026, 12, 19, 10, 0), CT(2026, 12, 20, 10, 0), D25, D26, CT(2027, 1, 5, 10, 0), CT(2027, 1, 6, 10, 0)].map(t => wish(t)), [null, 'Merry Christmas', 'Merry Christmas', 'Happy New Year', 'Happy New Year', null]);
  const sent = (d, t, who) => { const h = `[${d} 9:00 AM] [${who || 'AGENT'}] ${who ? 'Inbound' : 'Outbound'} Text Message\n  ${t}\n`; return { history: h, conversationBrief: h }; };
  check('we already wished them on 12/21 -> not again; a New Year wish still goes out on 12/30', () => [wish(D23, '', sent('12/21/2026', 'Merry Christmas, Test!')), wish(D30, '', sent('12/21/2026', 'Merry Christmas, Test!'))], [null, 'Happy New Year']);
  check('control: their own "Merry Christmas" and last year\'s are not ours', () => [wish(D23, '', sent('12/23/2026', 'Merry Christmas!', 'CUSTOMER')), wish(D23, '', sent('12/24/2025', 'Merry Christmas, Test!'))], ['Merry Christmas', 'Merry Christmas']);
  check('a wish is not a mention: "We are closed Christmas Day" went out on 12/22 -> the wish still goes', () => wish(D23, '', sent('12/22/2026', 'We are closed Christmas Day and open New Year\'s Eve.')), 'Merry Christmas');
  check('no wish: they are done with us, a death in the family, surgery, upset with us', () =>
    [wish(D23, '', { hasExitSignal: true }), wish(D23, '', { hasBereavementSignal: true }), wish(D23, 'I am in the hospital this week, surgery tomorrow'), wish(D23, '', { relationshipSignals: { unansweredQuestions: [], hasFrustrationHistory: true } })], [null, null, null, null]);
  check('a customer who wrote "Happy Hanukkah" or "Happy holidays" gets Happy Holidays', () => [wish(D23, 'Happy Hanukkah, is it still there?'), wish(D23, 'Happy holidays! What is the price?')], ['Happy Holidays', 'Happy Holidays']);

  console.log(' 7. the wish in the prompts:');
  const line = p => (p.match(/^HOLIDAY WISH[^\n]*/m) || [''])[0];
  check('the main prompt: the text, the email and the voicemail each, after the question, tied to nothing', () => { const l = line(p23);
    return [/end the text, the email and the voicemail each with one short, warm "Merry Christmas" wish, on its own line just before the signature, after the question or the ask/.test(l), /it replaces nothing/.test(l), /Never tie it to a sale, a deal, a gift or a deadline/.test(l), /Feliz Navidad/.test(l)]; }, [true, true, true, true]);
  check('after Christmas: Happy New Year, and "do not say Merry Christmas"', () => { const l = line(prompt(D30)); return [/"Happy New Year" wish/.test(l), /Christmas has passed: do not say "Merry Christmas"\./.test(l)]; }, [true, true]);
  check('no line in an ordinary week or in January\'s second week', () => [line(prompt(D10)), line(prompt(J12))], ['', '']);
  const rf = (ms) => { const d = load(ms); return String(run('_lpBuildSmsRefinePrompt')('Test, would 3:15 PM work?', 'Subject: Your RAV4\n\nTest,\n\nWould 3:15 PM work?\n\nMerry Christmas!\n\nAgent Name', d)); };
  check('the text rewrite asks for it too, once, for the text only; not in an ordinary week', () => [/HOLIDAY WISH \(store request\): end the text with one short, warm "Merry Christmas" wish/.test(rf(D23)), /the voicemail/.test(line(rf(D23))), /HOLIDAY WISH/.test(rf(D10))], [true, false, false]);

  console.log(' 8. the wish in the finished message:');
  const lift = n => { const a = src.indexOf('  function ' + n + '('); return src.slice(a, src.indexOf('\n  }\n', a) + 4); };
  const sms = (ms, t, said, x) => { load(ms, said, Object.assign({ autoLeadId: 'T1' }, x)); run('window._leadProResolvedSigner = { firstName: "Agentname", name: "Agentname Rep", title: "Internet Sales Coordinator", phone: "(555) 010-0100" }; lookupPhone = function () { return ""; };');
    return run('(function () { ' + lift('enforceSmsSig') + '; return enforceSmsSig; })()')(t); };
  const mail = (ms, t, x) => { load(ms, '', x); run('window._leadProResolvedSigner = { firstName: "Agentname", name: "Agentname Rep", title: "Internet Sales Coordinator", phone: "(555) 010-0100" };');
    return run('(function () { ' + lift('enforceEmailPhone') + '; return enforceEmailPhone; })()')(t, ''); };
  const SIG = '\nAgentname\nInternet Sales Coordinator | Community Toyota Baytown\n(555) 010-0100', ESIG = '\n\nAgentname Rep\nInternet Sales Coordinator\nCommunity Toyota Baytown\n(555) 010-0100';
  check('a text with none -> "Merry Christmas!" on its own line, after the question, above the signature', () => sms(D23, 'Test, would 3:15 PM work?\nAgentname'), 'Test, would 3:15 PM work?\nMerry Christmas!' + SIG);
  check('a text with its own wish keeps it, once', () => sms(D23, 'Test, would 3:15 PM work?\nMerry Christmas to you and yours!\nAgentname'), 'Test, would 3:15 PM work?\nMerry Christmas to you and yours!' + SIG);
  check('in Spanish: "¡Feliz Navidad!"', () => /\n¡Feliz Navidad!\nAgentname/.test(sms(D23, 'Hola Test, gracias por su mensaje. ¿Le gustaría venir a ver la camioneta hoy por la tarde?')), true);
  check('"Merry Christmas" written on 12/30 -> "Happy New Year"', () => sms(D30, 'Test, would 3:15 PM work?\nMerry Christmas!\nAgentname'), 'Test, would 3:15 PM work?\nHappy New Year!' + SIG);
  check('an email: before the sign-off, above the signature', () => mail(D23, 'Subject: Your RAV4\n\nTest,\n\nWould 3:15 PM work?\n\nBest regards,\nAgentname Rep'), 'Subject: Your RAV4\n\nTest,\n\nWould 3:15 PM work?\n\nMerry Christmas!\n\nBest regards,' + ESIG);
  check('an email with no sign-off: its own paragraph', () => mail(D31, 'Subject: Your RAV4\n\nTest,\n\nWould 3:15 PM work?\n\nAgentname Rep'), 'Subject: Your RAV4\n\nTest,\n\nWould 3:15 PM work?\n\nHappy New Year!' + ESIG);
  check('a voicemail: its last words', () => { load(D23); return run('_lpCheerEnsure')('Give me a call back at (555) 010-0100.', 'voicemail'); }, 'Give me a call back at (555) 010-0100. Merry Christmas!');
  check('the voicemail step runs it, after the callback number is put right', () => { const a = src.indexOf("vmText = (_vmTrimmed ? _vmTrimmed + ' ' : '')"), b = src.indexOf("vmText = _lpCheerEnsure(vmText, 'voicemail');"), c = src.indexOf('vmField.value = vmText;', a); return a > 0 && b > a && c > b; }, true);
  check('nothing is added in an ordinary week, to a customer who is done, or to one already wished', () =>
    [sms(D10, 'Test, would 3:15 PM work?'), sms(D23, 'Test, thanks for letting us know.', '', { hasExitSignal: true }), sms(D23, 'Test, would 3:15 PM work?', '', sent('12/22/2026', 'Merry Christmas!'))].map(t => /christmas|new year/i.test(t)), [false, false, false]);

  console.log(' 9. the wish and the checks on how a text ends:');
  check('a wish on the same line is not the message: Shorter, Expand and the bare-question check read what comes before it', () =>
    [run('_lpSmsBody')('Test, would 3:15 PM work? Merry Christmas!\nAgentname'), run('_lpExpandQLast')(run('_lpSmsBody')('Test, would 3:15 PM work? Merry Christmas!')), run('_lpNoWish')('Merry Christmas!'), run('_lpNoWish')('We have it here. Will you have time over the holidays?')],
    ['Test, would 3:15 PM work?', true, 'Merry Christmas!', 'We have it here. Will you have time over the holidays?']);
  check('the bare-question check: "<question> Merry Christmas!" is one sentence, a question', () => { const m = src.match(/var _rfSents = (function \(t\) \{[^\n]*\});/); const fn = run('(' + m[1] + ')'); return fn('Test, would you like to come in? Merry Christmas!').length; }, 1);
  check('the rewrite may add the wish: it is no new fact', () => { const d = load(D23); return run('_lpRewriteNewFacts')('Test, would 3:15 PM work?', 'Test, would 3:15 PM work?\nMerry Christmas!', 'Would 3:15 PM work?', d).length; }, 0);
  check('the finished text passes the guards unchanged', () => { const t = 'Test, would 3:15 PM or 4:00 PM tomorrow work?\nMerry Christmas!'; return guard(D23, t) === t; }, true);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
