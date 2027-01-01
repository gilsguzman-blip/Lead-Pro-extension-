#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('waiting-and-booked-952.test.js');
// (v9.7.952) TWO FIXES FROM THE 12/31 REPORT. Owner, 12/31: "Build 9.7.952 with both fixes".
//  1. "Not until the new year" is a later date, not a goodbye (Toyota Baytown lead 3138342548: read as an exit, four goodbyes, none sent). It is
//     acknowledged, wished a happy new year, and asked when to reach back out; once the date has come, nothing is held for it.
//  2. A confirmation text says the booked day and time (Toyota Baytown lead 3138263299: the email said 1:30, the text "your appointment today").
// Part 1 runs the shipped inlineScraper in Chromium on placeholder pages; the rest executes the shipped populateFromData, buildUserPrompt,
// generateAll, _lpBuildSmsRefinePrompt and the helpers. Placeholder data only.
//
// Usage: node tests/waiting-and-booked-952.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const { chromium } = require('playwright');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: waiting-and-booked-952.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 1200)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 31, 20, 59);   // Thursday 12/31/2026, 2:59 PM Central
const clock = (sb, at) => { sb.__FIX = at || NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const U = (stock, y, make, model, color, x) => Object.assign({ stock, vin: 'XXXXXXXXXXX' + stock.replace(/\D/g, '').padStart(6, '0'), vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: 'new', certified: false, class: 'SUV', body: '', color: color || 'White', interior: 'Black Cloth', odometer: 5, daysOnLot: 24, price: 30000 }, x);
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===', NEWLEAD = '[12/31/2026 1:47 PM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const lead = x => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 0, phone: '(555) 010-0199', email: 'test@example.com', customerZip: '77521',
  lastInboundMsg: '', lastOutboundMsg: '', history: NEWLEAD, conversationBrief: NEWLEAD, context: NEWLEAD, autoLeadId: '3000000952', dealerId: '6189', store: 'Community Toyota Baytown', leadSource: 'Edmunds', vehicle: '2027 Toyota RAV4 LE', condition: 'New',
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
// ---- a placeholder lead page for the shipped reader
let id = 580000000;
const el = (dir, when, title, html) => { id++; return '<span id="notes-and-history-item-' + id + '" data-tags="x" data-direction="' + dir + '" data-unique-identifier-type="AutoLeadMessageID" data-unique-identifier-value="' + id + '" class="notes-and-history-item list-group-item">'
  + '<div class="notes-and-hsitory-item-date">' + when + '</div><div class="notes-and-hsitory-item-detail"><div class="notes-and-history-item-header"><div class="legacy-notes-and-history-title">' + title + '</div></div><div class="notes-and-history-item-content">' + html + '</div></div></span>'; };
const PAGE = n => '<html><body><div>Lead Info<br>Status:\tActive<br>Created:\t12/31/26 1:47p (0d)<br>Source:\tFullPath</div><div id="notes">' + n.join('') + '</div></body></html>';
const TAILS = [el('Outbound', '12/31/2026 1:50 PM', 'Outbound Text Message', '<div>By: Agent Name</div><div>Hi Test, the black 2026 Tacoma SR5 is here. Would 3:00 PM work?</div>'), el('Inbound', '12/31/2026 1:47 PM', 'Lead received', '<div>By: System</div><div>Lead received.</div>')];
const IN = t => el('Inbound', '12/31/2026 2:20 PM', 'Inbound Text Message', '<div>' + t + '</div>'), CALL = t => el('Outbound', '12/31/2026 2:20 PM', 'Outbound phone call (Contacted)', '<div>By: Agent Name</div><div>' + t + '</div>');
const D31 = '2026-12-31T14:59:00-06:00', D2 = '2027-01-02T10:15:00-06:00', D5 = '2027-01-05T10:15:00-06:00';
// ---- the same lead in the panel
const SAT = Date.UTC(2027, 0, 2, 16, 15), TAC = U('T0100', '2026', 'Toyota', 'Tacoma SR5', 'Black', { class: 'TRUCK' });
const e = (at, tag, title, b) => '[' + at + '] [' + tag + '] ' + title + '\n  ' + b + '\n', cu = (b, at) => e('12/31/2026 ' + (at || '2:20 PM'), 'CUSTOMER', 'Inbound Text Message', b), ag = (b, at) => e(at || '12/31/2026 1:50 PM', 'AGENT', 'Outbound Text Message', b);
const call = (b, at) => e(at || '12/31/2026 2:20 PM', 'CALL NOTE', 'Outbound phone call (Contacted)', 'By: Rep Name\n  ' + b), NEW = e('12/31/2026 1:47 PM', SUB, '', 'This is when the current inquiry was submitted.').replace('] \n', ']\n');
const SAY = 'I only replied because the text said 4.99% for 48 months. I am not interested in moving forward until the new year';
const tac = (h, x) => lead(Object.assign(hist(h + ag('Hi Test, the black 2026 Tacoma SR5 is here. Would 3:00 PM work?') + NEW), { leadSource: 'FullPath', vehicle: '2026 Toyota Tacoma SR5', stockNum: 'T0100', vin: TAC.vin, _pdUnitStock: 'T0100', color: 'Black', lastInboundMsg: SAY,
  hasOutbound: true, hasCustomerReply: true, convState: 'first-follow-up', totalNoteCount: 3, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1, lastInboundAgeDays: 0 } }, x));
const tl = (P, d, at) => { clock(P.sb, at); P.sb.__L = d; return P.run('(function(){ var t = _lpTheirTimeline(globalThis.__L); return t ? [t.date, t.here ? "here" : "waiting", t.note ? "note" : "message", t.ask ? "ask" : "no ask"] : null; })()'); };
const S0 = 'Test, that makes sense, the new year works for us.\nAgent', E0 = 'Hi Test,\n\nThat makes sense, the new year works for us.\n\nAgent Name', ASK = 'When would be a good time for us to reach back out?';
const flat = s => String(s).split('\n').filter(x => x && !/^(?:Subject|Internet Sales|Community |281-)/.test(x));
// ---- fix 2: a booked appointment
const MORN = Date.UTC(2026, 11, 31, 17, 34), USED = U('T0101', '2023', 'Toyota', 'Tacoma SR5 V6', 'Blue', { condition: 'used', class: 'TRUCK' });
const booked = (n, x) => { const h = call(n || 'coming in at 1:30 today', '12/31/2026 11:20 AM') + e('12/31/2026 10:47 AM', SUB, '', 'This is when the current inquiry was submitted.').replace('] \n', ']\n');
  return lead(Object.assign(hist(h), { leadSource: 'Gubagoo Virtual Retailing', vehicle: '2023 Toyota Tacoma SR5 V6', condition: 'Used', stockNum: 'T0101', vin: USED.vin, _pdUnitStock: 'T0101', color: 'Blue', hasOutbound: true, totalNoteCount: 3, hasApptSet: true, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1 } }, x)); };
const E1 = 'Hi Test,\n\nYour appointment is set for 1:30 today.\n\nAgent Name';

(async () => {
  const br = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined }).catch(() => chromium.launch());
  for (const F of BUILDS) {
    console.log('\n' + path.basename(path.dirname(F)) + '/' + path.basename(F));
    const src = fs.readFileSync(F, 'utf8'), a = src.indexOf('  function inlineScraper() {'), scr = src.slice(a, src.indexOf('  } // end inlineScraper', a) + 3);
    const ctx = await br.newContext({ timezoneId: 'America/Chicago' });
    const read = async (n, at) => { const p = await ctx.newPage(); await p.route('**/*', r => /\/CarDashboard\/lead$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE([n].concat(TAILS)) }) : r.abort());
      await p.clock.setFixedTime(new Date(at || D31).getTime()); await p.goto('https://crm.example.test/CarDashboard/lead', { waitUntil: 'domcontentloaded' });
      let r; try { r = await p.evaluate('(async()=>{' + scr + '\n; return await inlineScraper();})()'); } catch (x) { r = { convState: 'ERR ' + x.message }; } await p.close(); return r || {}; };
    const exits = async (l, at) => { const o = []; for (const n of l) { const r = await read(n, at); o.push((r.convState === 'exit') === !!r.hasExitSignal ? !!r.hasExitSignal : r.convState); } return o; };
    const when = async (n, at) => { const r = await read(n, at); return [String(r.customerScheduleConstraint || '').split(' | ').slice(0, 2).join(' | '), !!r.customerSaidNotToday]; };

    console.log(' 1. the page reader: waiting is not leaving');
    await acheck('their message: not interested in buying / no longer looking / not interested in coming in / until my lease is up -> no exit', () =>
      exits([IN(SAY.replace('moving forward', 'buying')), IN('No longer looking until next year'), IN('Not interested in coming in until Saturday'), IN('not interested in buying until my lease is up'), IN("I won't be back in town until after the holidays"), IN('not interested in buying a car before January')]), [false, false, false, false, false, false]);
    await acheck('our call note says it: no longer looking / declined to come in / do not call him until -> no exit', () =>
      exits([CALL('customer said he is no longer looking until after the first of the year'), CALL('customer declined to come in until the new year'), CALL('customer said do not call him until January')]), [false, false, false]);
    await acheck('a goodbye stays one: no date, two sentences, "stop" or "take me off" with an until, "until you ..."', () =>
      exits([IN('I am not interested in buying a car'), IN('Not interested anymore'), IN('I am not interested in buying a car. I work until the 5th.'), IN('No longer interested, stop contacting me until I ask'), IN('not interested in buying until next year, take me off your list'), IN('not interested in buying until you lower the price')]), [true, true, true, true, true, true]);
    await acheck('a goodbye stays one: they bought, in their message or in our note', () =>
      exits([IN('I already bought a truck so not until 2029'), CALL('customer said he is not interested until 2029, he bought one from another dealer'), CALL('customer said he is not interested anymore')]), [true, true, true]);
    await acheck('they cannot come in until a later time by name -> not until then, not today; "next month" and "next week" as before', async () =>
      [await when(IN("I can't come in until January 5th")), await when(CALL('he will not be able to make it until after the new year')), await when(IN("I won't be able to make it until next month")), await when(CALL("wouldn't be able to come out until possibly sometime next week"))],
      [['NOT UNTIL LATER: january 5th | their message', true], ['NOT UNTIL LATER: after the new year | our call note', true], ['NOT UNTIL LATER: next month | their message', true], ['NOT UNTIL LATER: next week | our call note', true]]);
    await acheck('once that time has come, it holds nothing (1/2 and 1/5)', async () => [await when(IN("I won't be able to make it until next month"), D2), await when(IN("I can't come in until January 5th"), D2), await when(IN("I can't come in until January 5th"), D5)],
      [['', false], ['NOT UNTIL LATER: january 5th | their message', true], ['', false]]);
    await acheck('putting off the decision is not "cannot come in", and a truck of ours that is not in yet is not about them', async () => [await when(IN("We won't be buying anything until after the new year")), await when(CALL("told him the new ones won't be in until January"))], [['', false], ['', false]]);
    await ctx.close();
    check('the page reader and the panel keep the same words and the same calendar', () => { const g = rx => (src.match(rx) || []).map(s => s.replace(/\s+/g, ' ').trim());
      return [/var LP_LATER = [\s\S]*?\)\\\\b";/g, /var LP_NOT_YET = [^\n]*/g, /var LP_DECIDE_RX = [^\n]*/g, /var LP_COME_RX = [^\n]*/g, /function _lpLaterDay\(w, said\) \{[\s\S]*?\n\s*return 0;\s*\}/g].map(rx => { const m = g(rx); return m.length === 2 && m[0] === m[1]; }); }, [true, true, true, true, true]);

    console.log(' 2. the day a later time starts');
    const P = panel(F, tac(cu(SAY)), [TAC], { now: NOW }), day = (w, y, m, d) => { const t = P.run('_lpLaterDay(' + JSON.stringify(w) + ',' + new Date(y, m - 1, d, 14, 20).getTime() + ')'); return t ? new Date(t).toLocaleDateString('en-US') : 0; };
    check('from 12/31/2026: the new year, after it, next month, next week, next weekend, the holidays', () => ['the new year', 'after the first of the year', 'the first', 'next year', 'next month', 'next week', 'next weekend', 'after the holidays'].map(w => day(w, 2026, 12, 31)),
      ['1/1/2027', '1/2/2027', '1/1/2027', '1/1/2027', '1/1/2027', '1/4/2027', '1/9/2027', '1/2/2027']);
    check('months, dates and years', () => ['january', 'after january', 'mid january', 'the end of january', 'january 5th', 'after january 5', '1/8', 'maybe march', 'the 15th', 'after the 15th', '2028', 'sometime in february'].map(w => day(w, 2026, 12, 31)),
      ['1/1/2027', '2/1/2027', '1/15/2027', '1/25/2027', '1/5/2027', '1/6/2027', '1/8/2027', '3/1/2027', '1/15/2027', '1/16/2027', '1/1/2028', '2/1/2027']);
    check('holidays, seasons and tax time, from different days', () => [day('after thanksgiving', 2026, 11, 20), day('after thanksgiving', 2026, 11, 27), day('after christmas', 2026, 12, 10), day('spring', 2026, 12, 31), day('summer', 2026, 7, 1), day('tax season', 2026, 12, 31), day('tax refund', 2027, 2, 10), day('the new year', 2027, 1, 2), day('whenever', 2026, 12, 31)],
      ['11/27/2026', '11/27/2026', '12/26/2026', '3/1/2027', '6/1/2027', '2/1/2027', 0, '1/2/2027', 0]);

    console.log(' 3. lead 3138342548 on 12/31: waiting');
    check('the prompt: their timeline, no visit, not a goodbye, one question about when to reach back out, and the new year wish', () => [/^THEY TOLD US THEIR TIMELINE \(12\/31\): "I am not interested in moving forward until the new year"\./m.test(P.p), /They are waiting, not leaving: this is not a goodbye/.test(P.p),
      /End on ONE easy question, in the text and in the body of the email: when would be a good time for us to reach back out\./.test(P.p), /VISIT DECISION FOR THIS MESSAGE: no visit ask and no appointment times in this message -- THEIR TIMELINE/.test(P.p), /SUGGESTED APPOINTMENT TIMES/.test(P.p), /"Happy New Year" wish/.test(P.p), /Never quote or mention the note/.test(P.p)], [true, true, true, true, false, true, false]);
    const r1 = await P.draft({ sms: S0, email: E0 });
    check('the rewrite is told it is not a goodbye and keeps the question', () => /They are waiting, not leaving: the text is not a goodbye, and it ends on one easy question: when would be a good time for us to reach back out\./.test(r1.rewriteAsked), true);
    check('a draft that asks nothing gets the question, before the wish, in the text and in the email body', () => [flat(r1.sms).slice(0, 2), flat(r1.email).slice(1, 4)],
      [['Test, that makes sense, the new year works for us. ' + ASK, 'Happy New Year!'], ['That makes sense, the new year works for us.', ASK, 'Happy New Year!']]);
    const r2 = await P.draft({ sms: 'Test, that makes sense. When is a good time to check back with you?\nAgent', email: 'Hi Test,\n\nThat makes sense. Would you like to come by Saturday at 10:30 AM?\n\nAgent Name' });
    check('its own question stays; one that only invites them in becomes ours', () => [flat(r2.sms)[0], flat(r2.email)[1]], ['Test, that makes sense. When is a good time to check back with you?', 'That makes sense. ' + ASK]);
    check('asked once: our later message already asked -> no ask; a plain thank-you after it changes nothing; "yes" does', () =>
      [tl(P, tac(ag('No problem. When should we check back with you?', '12/31/2026 2:30 PM') + cu(SAY)), NOW), tl(P, tac(cu('Thank you, happy new year!', '2:40 PM') + cu(SAY)), NOW), tl(P, tac(cu('Yes that works', '2:40 PM') + cu(SAY)), NOW)], [['12/31', 'waiting', 'message', 'no ask'], ['12/31', 'waiting', 'message', 'ask'], null]);
    check('no question on an exit, a pause or a sold lead; a booked appointment settles the date', () =>
      [tl(P, tac(cu(SAY), { convState: 'exit', hasExitSignal: true }), NOW), tl(P, tac(cu(SAY), { convState: 'pause' }), NOW), tl(P, tac(cu(SAY), { isSoldDelivered: true }), NOW), tl(P, tac(cu(SAY), { hasApptSet: true }), NOW)].map(x => x && x[3]), ['no ask', 'no ask', 'no ask', null]);
    check('their words: bare "not until", the 15th, a lease, wait, hold off', () => ['Not until maybe March', 'I don\u2019t get paid until the 15th', 'holding off until my lease is up', 'I want to wait until after the first of the year', 'Not ready until next month'].map(t => (tl(P, tac(cu(t)), NOW) || []).slice(1)),
      [['waiting', 'message', 'ask'], ['waiting', 'message', 'ask'], ['waiting', 'message', 'no ask'], ['waiting', 'message', 'ask'], ['waiting', 'message', 'ask']]);
    check('not their timeline: "can\'t wait until spring", when a sale ends, a question about it, until you ..., after work until 7', () => ["I can't wait until spring!", 'the sale does not end until the 4th', "So I can't get it until the 15th?", 'not interested until you lower the price', 'I can come by after work until 7'].map(t => tl(P, tac(cu(t)), NOW)), [null, null, null, null, null]);
    check('"not interested in the Tacoma until the new year" turns down the timing, not the car', () => { P.sb.__L = tac(cu('Not interested in the Tacoma until the new year')); return [P.run('_lpTurnedDown(globalThis.__L)'), (tl(P, P.sb.__L, NOW) || [])[1]]; }, [false, 'waiting']);

    console.log(' 4. from our note about them');
    const noted = (n, x) => tac(call(n), Object.assign({ lastInboundMsg: '', hasCustomerReply: false, convState: 'call-followup' }, x));
    const N = panel(F, noted('customer said he is not looking until after the new year'), [TAC], { now: NOW });
    check('a call note that says it is their timeline, not the "no questions" pause', () => [/^THEY TOLD US THEIR TIMELINE \(12\/31, from our note\): /m.test(N.p), /ON THE CALL THEY SAID THEY ARE NOT LOOKING RIGHT NOW/.test(N.p), /End on ONE easy question/.test(N.p), /Never quote or mention the note\./.test(N.p)], [true, false, true, true]);
    check('control: a call note with no date is still the pause', () => { const q = panel(F, noted('customer said he is not looking right now'), [TAC], { now: NOW }).p; return [/THEY TOLD US THEIR TIMELINE/.test(q), /ON THE CALL THEY SAID THEY ARE NOT LOOKING RIGHT NOW/.test(q)]; }, [false, true]);
    check('about the customer only: wait, do not call, not ready; never our truck, our rep or our trade number', () => ['customer wants to wait until after the first of the year', 'asked us not to call until the new year', 'she is not ready until February', "told him the truck won't be ready until January", "I won't be able to call him until January", "won't have his trade value until next month"].map(n => (tl(P, noted(n), NOW) || [])[1] || null),
      ['waiting', 'waiting', 'waiting', null, null, null]);
    check('a newer message of theirs, or a later call that says nothing of the kind, supersedes the note', () => [tl(P, tac(cu('Do you have it in red?', '2:45 PM') + call('he is not looking until after the new year')), NOW), tl(P, noted('he asked about the towing capacity', {}), NOW), tl(P, tac(call('he asked about towing', '12/31/2026 2:50 PM') + call('he is not looking until after the new year')), NOW)], [null, null, null]);

    console.log(' 5. Saturday, January 2: the time they gave has come');
    const J = panel(F, tac(cu(SAY), { relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1, lastInboundAgeDays: 2 } }), [TAC], { now: SAT });
    check('the prompt opens on getting back to them when they said, and the two times are back', () => [/^THE TIME THEY GAVE US HAS COME \(12\/31\): /m.test(J.p), /THEY TOLD US THEIR TIMELINE/.test(J.p), /THEIR TIMELINE \(they told us when\) owns this/.test(J.p), /SUGGESTED APPOINTMENT TIMES/.test(J.p)], [true, false, false, true]);
    const r3 = await J.draft({ sms: S0, email: E0 });
    check('the rewrite knows it too, and no question is added to the draft', () => [/THE TIME THEY GAVE US HAS COME/.test(r3.rewriteAsked), flat(r3.sms)[0], /\?/.test(r3.email)], [true, 'Test, that makes sense, the new year works for us.', false]);
    check('it stands until we write; then, or after 45 days, it is done; a far date still waits; "after the new year" with no "not" holds nothing', () => [tl(P, tac(cu(SAY)), SAT), tl(P, tac(ag('Test, you said the new year, so here we are.', '01/02/2027 9:30 AM') + cu(SAY)), SAT), tl(P, tac(cu(SAY)), Date.UTC(2027, 1, 20, 17)), tl(P, tac(cu('not buying until March')), SAT), tl(P, tac(cu('I moved here after the new year')), SAT)].map(x => x && x.slice(1)),
      [['here', 'message', 'no ask'], null, null, ['waiting', 'message', 'ask'], null]);
    check('"cannot come in until" asks which day, and the timeline leaves it alone', () => { const c = tac(cu("I won't be able to come in until after the new year"), { customerSaidNotToday: true, customerScheduleConstraint: "NOT UNTIL LATER: after the new year | their message | I won't be able to come in until after the new year" }), q = panel(F, c, [TAC], { now: NOW }).p;
      return [/THEY CANNOT COME IN UNTIL AFTER THE NEW YEAR/.test(q), /THEY TOLD US THEIR TIMELINE/.test(q), /their EARLIEST DAY \(they cannot come in until later\) owns this/.test(q)]; }, [true, false, true]);

    console.log(' 6. lead 3138263299: the confirmation text says the day and the time');
    const B = panel(F, booked(), [USED], { now: MORN });
    check('the prompt asks every format for the day and the clock time, and the visit decision does not void them', () => [/EACH say the day and the clock time it is booked for, exactly as the notes give them\./.test(B.p), /the LIVE APPOINTMENT block \(a time is already booked\) owns this\.[^\n]* The appointment already booked is not an offer: say its day and time\./.test(B.p), /The appointment already booked/.test(P.p)], [true, true, false]);
    const b1 = await B.draft({ sms: 'Test, the blue Tacoma SR5 is ready for your 1:30 PM appointment today.\nAgent', rewrite: 'Test, the blue Tacoma SR5 is ready for your appointment today. Ask for Owner when you get here.\nAgent', email: E1 });
    check('the rewrite is told to say them (was: "no clock time")', () => [/it says the DAY and the CLOCK TIME of that appointment, exactly as the email or the first draft has them/.test(b1.rewriteAsked), /This message offers NO appointment time|This message makes NO visit ask/.test(b1.rewriteAsked)], [true, false]);
    check('a text that leaves the time out gets it', () => flat(b1.sms)[0], 'Test, the blue Tacoma SR5 is ready for your appointment today at 1:30 PM. Ask for Owner when you get here.');
    const b2 = await B.draft({ sms: 'Test, the blue Tacoma SR5 is ready for your appointment today.\nAgent', rewrite: 'Test, the Tacoma is ready for your 1:30 PM appointment today. Ask for Owner at the desk.\nAgent', email: E1 });
    const b3 = await B.draft({ sms: 'Test, the blue Tacoma SR5 is ready for your appointment today.\nAgent', rewrite: 'Test, the Tacoma is ready. Would 2:15 or 3:00 work better?\nAgent', email: E1 });
    check('a rewrite that adds the booked time ships; one that offers other times does not', () => [flat(b2.sms)[0], flat(b3.sms)[0]], ['Test, the Tacoma is ready for your 1:30 PM appointment today. Ask for Owner at the desk.', 'Test, the blue Tacoma SR5 is ready for your appointment today at 1:30 PM.']);
    const put = (sms, email, n, x) => { const d = booked(n, x); B.sb.__L = d; B.run('lastScrapedData = globalThis.__L;'); return B.sb._lpApptTimeEnsure(sms + '\nAgent', [].concat(email), d).replace('\nAgent', ''); };
    const ES = 'Hi Test,\n\nYour appointment is confirmed for Saturday, January 2 at 10:30 a.m.', SN = 'appt set for Saturday 1/2 at 10:30a', EF = 'Hi Test,\n\nYour appointment is confirmed for Saturday, January 9 at 10:30 AM.', FN = 'appt set for 1/9 10:30a';
    check('where it goes: beside the day, or with the day when the text names none', () => [put("Test, we're all set for today's appointment.", E1), put('Test, your appointment with Owner is confirmed. See you soon!', E1), put('Test, looking forward to seeing you this afternoon.', E1), put("Test, you're all set. The Tacoma is ready.", E1), put('Test, the Tacoma is pulled up. Anything else you want ready?', E1), put('Test, the Tacoma is ready. See you then!', E1)],
      ["Test, we're all set for today's 1:30 PM appointment.", 'Test, your appointment today at 1:30 PM with Owner is confirmed. See you soon!', 'Test, looking forward to seeing you this afternoon at 1:30 PM.', "Test, you're all set for today at 1:30 PM. The Tacoma is ready.", 'Test, the Tacoma is pulled up. We have you down for today at 1:30 PM. Anything else you want ready?', 'Test, the Tacoma is ready. See you today at 1:30 PM!']);
    check('another day: by name this week, with the date after that', () => [put('Test, your appointment is confirmed.', ES, SN), put('Test, your Saturday appointment is confirmed.', ES, SN), put('Test, we look forward to seeing you Saturday, January 2.', ES, SN), put('Test, your appointment is confirmed.', EF, FN)],
      ['Test, your appointment on Saturday at 10:30 AM is confirmed.', 'Test, your Saturday appointment at 10:30 AM is confirmed.', 'Test, we look forward to seeing you Saturday, January 2 at 10:30 AM.', 'Test, your appointment on Saturday, January 9 at 10:30 AM is confirmed.']);
    check('the time without the day gets the day; the first draft is read when the email has no time', () => [put('Test, your 1:30 PM appointment is confirmed.', E1), put('Test, see you at 1:30 PM!', E1), put('Test, your appointment today is confirmed.', ['Hi Test,\n\nYour appointment is today.', 'Test, your appointment is set for 1:30 PM today.'])],
      ['Test, your 1:30 PM appointment today is confirmed.', 'Test, see you at 1:30 PM today!', 'Test, your appointment today at 1:30 PM is confirmed.']);
    const same = (s, m, n, x) => put(s, m, n, x) === s, T0 = 'Test, your appointment today is confirmed.';
    check('left alone: both said; another day or time in the text; a time the notes do not have; a choice of times; store hours', () => [same('Test, see you today at 1:30 PM.', E1), same('Test, your appointment tomorrow is confirmed.', E1), same('Test, your appointment today is at 2:30 PM.', E1), same(T0, 'Hi Test,\n\nYour appointment is set for 4:15 today.'), same(T0, 'Hi Test,\n\nWould 1:30 or 2:15 work for your appointment?'), same(T0, 'Hi Test,\n\nDoes 1:30 today still work for your appointment?'), same(T0, 'Hi Test,\n\nYour appointment is today. We are open until 7:00 PM.', 'coming in today, we close at 7:00 PM')], [true, true, true, true, true, true, true]);
    check('a rewrite says only the booked time: that one passes; another, a choice or none does not', () => { B.sb.__L = booked(); return ['Your 1:30 PM appointment today is set.', 'Your appointment is at 2:30 PM today.', 'Would 1:30 or 2:15 work?', 'Your appointment today is set.'].map(t => B.sb._lpOnlyBooked(t, [E1], B.sb.__L)); }, [true, false, false, false]);
    check('left alone: already passed or missed, nothing booked, sold, Spanish, and the No Appt chip', () => { const o = [same(T0, 'Hi Test,\n\nYour appointment is confirmed for 10:30 today.', 'coming in at 10:30 today'), same('Test, sorry we missed you today.', 'Hi Test,\n\nWe missed you for your 1:30 appointment today.'), same(T0, E1, null, { hasApptSet: false }), same(T0, E1, null, { isSoldDelivered: true }), same('Test, la Tacoma est\u00e1 lista para su cita de hoy.', E1)];
      B.run('window._lpNoApptLeadId = globalThis.__L.autoLeadId; var __ac = _lpActiveChips; _lpActiveChips = function () { return ["no-appt"]; };'); o.push(same(T0, E1)); B.run('_lpActiveChips = __ac;'); return o; }, [true, true, true, true, true, true]);
  }
  await br.close();
  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' \u2014 ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
