#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('close-out-947.test.js');
// (v9.7.947) THREE FIXES FROM THE 12/28 REPORT, AND THE WISH ON ITS OWN LINE.
//  1. Honda Baytown lead 3122410013: the car on a quiet lead sold and ten more like it were on the lot; the close-out promised to say "if another
//     CR-V option comes up". The close-out says we have more like it.
//  2. That lead and Toyota Baytown lead 3122458907: a regenerate on the close-out reworded "text, email, or not at all?". It asks a different question.
//  3. Toyota Baytown lead 3136544542: a phone-up's first text opened on a question while its email said thanks for calling. The text opens on it too.
//  4. Leads 3136544542 and 3121661998: "Happy New Year" ran on after the last sentence. It goes on its own line.
// Executes the shipped generateAll, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt, _lpRefineSms and the helpers. Placeholder data only.
//
// Usage: node tests/close-out-947.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: close-out-947.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 1200)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const NOW = Date.UTC(2026, 11, 28, 17, 36);   // Monday 12/28/2026, 11:36 AM Central
const clock = sb => { sb.__FIX = NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const U = (stock, y, make, model, cond, price, color, x) => Object.assign({ stock, vin: '', vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: cond, certified: cond === 'cpo', class: 'SUV, Compact Sport Utility', body: '', color: color || 'White', odometer: cond === 'new' ? 5 : 9000, daysOnLot: 24, price }, x);
const SOLD = U('H0001', '2027', 'Honda', 'CR-V EX', 'new', 35000), EX = U('H0002', '2027', 'Honda', 'CR-V EX', 'new', 35100, 'Urban Gray Pearl'), EX2 = U('H0003', '2027', 'Honda', 'CR-V EX', 'new', 35200, 'Canyon River Blue'),
  LX = U('H0004', '2027', 'Honda', 'CR-V LX', 'new', 33000, 'Platinum White Pearl'), LX2 = U('H0005', '2027', 'Honda', 'CR-V LX', 'new', 33100), PILOT = U('H0006', '2027', 'Honda', 'Pilot EX-L', 'new', 47000), HRV = U('H0007', '2027', 'Honda', 'HR-V EX', 'new', 30000), USED = U('H0008', '2027', 'Honda', 'CR-V EX', 'used', 31000);
const SUB = '=== CURRENT LEAD SUBMITTED HERE ===';
const FILE_Q = 'Test, would you like me to keep your file open or close it out?', PITCH = 'Test, the CR-V is a great fit for you. Would you like to come see it?';
const thread = (days, sent) => (sent || []).map((s, i) => '[12/2' + (7 - i) + '/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + s + '\n').join('') + ['12/19', '12/16', '12/12', '12/06', '12/02', '11/28'].map(x => '[' + x + '/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + PITCH + '\n').join('')
  + '[11/26/2026 9:00 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n';
const quiet = (x, sent) => { const h = thread(32, sent), n = h.split('Outbound Text Message').length - 1; return Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: '', vin: '', convState: 'active-follow-up', leadAgeDays: 32, hasOutbound: true, hasCustomerReply: false, totalNoteCount: 2, phone: '(555) 010-0199', email: 'test@example.com',
  lastInboundMsg: '', lastOutboundMsg: '', history: h, conversationBrief: h, context: h, autoLeadId: '3000000947', dealerId: '6191', store: 'Community Honda Baytown', leadSource: 'Thirdparty Honda -', vehicle: '2027 Honda CR-V EX', condition: 'New', stockNum: 'H0001',
  outboundSends: h.split('\n[').filter(e => /Outbound Text/.test(e)).map((e, i) => ({ ms: Date.UTC(2026, 11, 27 - i * 4, 15), title: 'Outbound Text Message', body: PITCH })), relationshipSignals: { unansweredQuestions: [], leadOutboundCount: n } }, x); };
const CALL = '[12/28/2026 11:20 AM] [CALL NOTE] Inbound phone call (Contacted)\n  By: Rep Name\n  In the market for a new vehicle.\n';
const phone = (x, h) => { h = h || CALL + '[12/28/2026 11:20 AM] [' + SUB + ']\n  This is when the current inquiry was submitted.\n'; return quiet(Object.assign({ convState: 'call-followup', leadAgeDays: 0, hasOutbound: false, history: h, conversationBrief: h, context: h, leadSource: 'Phone Up', vehicle: '', condition: '', stockNum: '', outboundSends: [], salesRep: 'Rep Name',
  relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 0 } }, x)); };

// one panel: loads the build, the lots and the lead. replies: what the model returns, draft by draft; rewrites: the text rewrite's answers ('' = none).
function panel(f, d, lot, soldLog) {
  const src = fs.readFileSync(f, 'utf8'), sb = loadPopup(f, { withAuth: true }), run = e => vm.runInContext(e, sb), logs = [], els = {};
  sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = (...a) => logs.push(a.join(' ')); sb.console.error = () => {}; clock(sb);
  const mk = id => { const cls = new Set(); return { id, value: '', textContent: '', innerHTML: '', disabled: false, style: {}, dataset: {}, className: '', classList: { add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, toggle() {}, contains(c) { return cls.has(c); } },
    setAttribute() {}, getAttribute() { return ''; }, addEventListener() {}, appendChild() {}, removeChild() {}, insertBefore() {}, focus() {}, click() {}, querySelector() { return mk('x'); }, querySelectorAll() { return []; }, get offsetWidth() { return 0; } }; };
  sb.document.getElementById = id => els[id] || (els[id] = mk(id));
  sb.__L = d; sb.__INV = lot; sb.__RAW = lot.indexOf(SOLD) < 0 ? lot.concat([SOLD]) : lot; sb.__SOLDLOG = soldLog === undefined ? [{ stock: 'H0001', vehicle: SOLD.vehicle, store: String(d.dealerId), condition: 'new', status: 'sold', statusText: 'Delivered', soldDate: '2026-12-26T18:05' }] : soldLog;
  run('_lpSoldFeeds.sold = { units: globalThis.__SOLDLOG }; _lpSoldFeeds.deal = { units: [] }; _lpSoldFeeds.fetchedAt = Date.now(); (function(){ var c = _lpValueFactCache; ["6189","6190","6191","24399","21135"].forEach(function(k){ var own = k === String(globalThis.__L.dealerId);'
    + ' c[k] = { inv: { units: own ? globalThis.__INV : [] }, invRaw: { units: own ? globalThis.__RAW : [], generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; if (own) _lpApplySoldFilter(k); }); })();'
    + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _leadProProfile = { name: "Agent Name", firstName: "Agent", title: "Internet Sales Coordinator", persona: "bdc", phone: "(555) 010-0199" }; window._leadProProfile = _leadProProfile;'
    + '_lpLoadClickPath = function () { return Promise.resolve(null); }; activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0; window._activeLeadId = globalThis.__L.autoLeadId; lastScrapedData = globalThis.__L; populateFromData(globalThis.__L);');
  const json = o => ({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(o))), text: () => Promise.resolve('') }), reply = o => json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(o) }] } }] });
  let cur = null; const seen = [];
  sb.fetch = (u, o) => { const b = o && o.body ? String(o.body) : ''; if (!/"contents"/.test(b) || !cur) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null), text: () => Promise.resolve('') });
    const rw = /ALREADY been written and is going out/.test(b); seen.push([rw ? 'rewrite' : 'draft', b]); return Promise.resolve(reply(rw ? { sms: cur.rewrite || cur.sms } : { sms: cur.sms, subject: (cur.email.match(/^Subject: (.*)/) || [])[1], email: cur.email.replace(/^Subject:.*\n+/, ''), voicemail: 'Hi Test, this is Agent.' })); };
  sb.setTimeout = (fn, ms) => (ms > 0 && ms <= 3500) ? setTimeout(fn, 1) : 0;
  const val = k => String((els['output-' + k] || {}).value || '');
  return { sb, run, logs, d, seen, load(n) { sb.__L = n; d = n; run('clearFields(); window._activeLeadId = globalThis.__L.autoLeadId; lastScrapedData = globalThis.__L; populateFromData(globalThis.__L);'); },
    prompt: () => String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))),
    async draft(r) { cur = r; seen.length = 0; logs.length = 0; await Promise.race([run('generateAll()'), new Promise(ok => setTimeout(ok, 6000))]);
      const body = b => { try { return JSON.parse(b).contents.map(c => c.parts.map(p => p.text).join('\n')).join('\n'); } catch (e) { return b; } };
      return { sms: val('sms'), email: val('email'), asked: seen.filter(s => s[0] === 'draft').map(s => body(s[1]))[0] || '', rewriteAsked: seen.filter(s => s[0] === 'rewrite').map(s => body(s[1]))[0] || '', outcome: run('window._lpRefineOutcome') }; } };
}
const mail = (subject, body) => 'Subject: ' + subject + '\n\nTest,\n\n' + body + '\n\nAgent Name';
const CH = 'would you prefer to hear from us by text, by email, or not at all?', cap = s => s[0].toUpperCase() + s.slice(1);
const APPROACH = p => p.split('\n').filter(l => /^YOUR APPROACH:/.test(l))[0] || '(none)';
const QFOR = p => (APPROACH(p).match(/(?:THE QUESTION FOR THIS MESSAGE IS|KEEP THE QUESTION THE NEWEST DRAFT ASKED --) ([A-Z ]+):/) || [, 'the four choices'])[1];

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const has = (p, n) => p.run('typeof ' + n + ' === "function"');

  console.log(' 1. theirs sold, and we have more like it:');
  const lot = [EX, EX2, LX, LX2, PILOT, HRV], more = (d, l, log) => { const p = panel(f, d, l, log), t = p.prompt(); return { p, t, a: APPROACH(t), m: p.run('(typeof _lpSoldMoreOn === "function") ? _lpSoldMoreOn(lastScrapedData) : null') }; };
  const ex = more(quiet(), lot), EXC = /THE ONE EXCEPTION TO NAMING A VEHICLE -- THEIRS SOLD, AND WE HAVE MORE LIKE IT ON THE LOT TODAY: /;
  check('control: the lead is on the close-out rung, the car reads as sold, and the ones to pivot to are listed', () => [/PHASE 5 -- GRACEFUL CLOSE-OUT/.test(ex.t), /VEHICLE STATUS: SOLD/.test(ex.t), /PIVOT TO THESE/.test(ex.t)], [true, true, true]);
  check('the close-out says we have others like it, by name', () => [EXC.test(ex.a), /TODAY: other 2027 Honda CR-V EX models\./.test(ex.a), ex.m && [ex.m.exact, ex.m.n]], [true, true, [2, 4]]);
  check('...as good news with no price, time or count, no promise to watch for one, and no apology for the timing', () => [/no price, no times, no list, no count/.test(ex.a), /Never write "if another one comes up"/.test(ex.a), /Never apologize for when or how they are hearing that it sold/.test(ex.a)], [true, true, true]);
  check('...and the warmth rule beside it says so too, instead of forbidding it', () => /The one exception: theirs sold and we have more like it, so say that/.test(ex.t.split('\n').filter(l => /^WARMTH, NOT A FACT/.test(l))[0] || ''), true);
  check('one of the same: "another"', () => { const a = more(quiet(), [EX, LX, PILOT]).a; return /TODAY: another 2027 Honda CR-V EX\./.test(a); }, true);
  check('only other trims: the model, and the closest one', () => { const a = more(quiet(), [LX, LX2, PILOT]).a; return /TODAY: other CR-V models \(the closest: 2027 Honda CR-V LX/.test(a); }, true);
  check('none of that model: nothing is said', () => { const a = more(quiet(), [PILOT, HRV]); return [EXC.test(a.a), a.m]; }, [false, null]);
  check('only a pre-owned one for a new-car shopper: nothing', () => more(quiet(), [USED, PILOT]).m, null);
  check('the car did not sell: nothing', () => { const p = panel(f, quiet(), lot.concat([SOLD]), []), t = p.prompt(); return [/PHASE 5 -- GRACEFUL CLOSE-OUT/.test(t), EXC.test(t)]; }, [true, false]);
  check('a Corolla Cross is no Corolla; a car on its way does not count; an old list says nothing; Audi Lafayette never', () => { const p = ex.p, T = (d, sold, us, fresh) => { p.sb.__a = [d, sold, us.map(u => ({ text: u.vehicle, unit: u, inTransit: false })), us, fresh]; return !!p.run('_lpSoldMoreLikeIt.apply(null, globalThis.__a)'); }, d = { dealerId: '6189', condition: 'New', stockNum: 'T0001' };
    const cross = U('T0002', '2027', 'Toyota', 'Corolla Cross LE', 'new', 27000), cor = U('T0003', '2027', 'Toyota', 'Corolla LE', 'new', 25000), way = U('', '2027', 'Toyota', 'Corolla LE', 'new', 25000, '', { vin: 'XXXXXXXXXXX123456' });
    return [T(d, '2027 Toyota Corolla LE', [cor], true), T(d, '2027 Toyota Corolla LE', [cross], true), T(d, '2027 Toyota Corolla LE', [way], true), T(d, '2027 Toyota Corolla LE', [cor], false), T(Object.assign({}, d, { dealerId: '21135' }), '2027 Toyota Corolla LE', [cor], true), T(Object.assign({}, d, { stockNum: 'T0003' }), '2027 Toyota Corolla LE', [cor], true)]; }, [true, false, false, false, false, false]);
  check('the name as a person says it: no "-Benz", and a short or numbered one keeps its make', () => { const say = (sold, other) => { const u = U('T0009', '2024', '', '', 'used', 40000); u.vehicle = other; ex.p.sb.__a = [{ dealerId: '6189', condition: 'Used', stockNum: 'T0001' }, sold, [{ text: other, unit: u, inTransit: false }], [u], true]; return ex.p.run('(function(){ var m = _lpSoldMoreLikeIt.apply(null, globalThis.__a); return m && _lpSoldMoreSay(m); })()'); };
    return [say('2023 Mercedes-Benz GLE 450', '2024 Mercedes-Benz GLE 350'), say('2023 Mercedes-Benz GLE 450', '2024 Mercedes-Benz GLC 300'), say('2022 Ram 1500 Laramie', '2023 Ram 1500 Lone Star'), say('2022 Kia K5 LXS', '2024 Kia K5 GT'), say('2022 Honda Pilot EX-L', '2023 Honda Pilot Touring')]; }, ['another GLE', null, 'another Ram 1500', 'another Kia K5', 'another Pilot']);
  const asked2 = more(quiet({}, [FILE_Q, 'Test, ' + CH]), lot);
  check('the close-out already asked twice: the one new reason is that we have more like it', () => [/PHASE 5 -- CLOSE-OUT ALREADY ASKED/.test(asked2.t), EXC.test(asked2.a)], [true, true]);
  const watch = 'Test, thanks for considering the CR-V. The 2027 Honda CR-V EX has sold. I can keep you posted by email if another CR-V option comes up. Would you like me to keep your file open or close it out?';
  const w1 = await panel(f, quiet(), lot).draft({ sms: watch, email: mail('Your CR-V', 'Thank you for considering the CR-V. The 2027 Honda CR-V EX has sold.\n\nIf you\u2019d like, I can keep you posted by email when another CR-V option comes up. Would you like me to keep your file open or close it out?') });
  check('on the panel: a promise to watch for another one becomes "we have others here", in the text and the email', () => [/The 2027 Honda CR-V EX has sold\. We have other 2027 Honda CR-V EX models here now\. Would you like me to keep your file open or close it out\?/.test(w1.sms), /comes up|keep you posted/.test(w1.sms + w1.email), /\n\nWe have other 2027 Honda CR-V EX models here now\. Would you like me to keep your file open/.test(w1.email)], [true, false, true]);
  check('...the rewrite is told the same, and that its step-back carries that one fact', () => [/\u2022 THE ONE EXCEPTION TO NAMING A VEHICLE/.test(w1.rewriteAsked), /The one exception: theirs sold and we have more like it on the lot, so the text says that too/.test(w1.rewriteAsked)], [true, true]);
  const w2 = await panel(f, quiet(), [PILOT, HRV]).draft({ sms: watch, email: mail('Your CR-V', 'The CR-V has sold. I can keep you posted if another CR-V comes up. Would you like me to keep your file open or close it out?') });
  check('control: with none like it on the lot, the promise stands', () => [/I can keep you posted by email if another CR-V option comes up\./.test(w2.sms), /We have other/.test(w2.sms + w2.email)], [true, false]);
  const more1 = (s, m) => { const p = ex.p; p.sb.__s = s; p.sb.__m = m || { sold: '2027 Honda CR-V EX', model: 'CR-V', exact: 1, n: 1, closest: '' }; p.run('window._lpCoNow = { pick: null, more: globalThis.__m }'); return p.run('typeof _lpSoldMoreEnsure === "function" ? _lpSoldMoreEnsure(globalThis.__s, "text") : ""'); };
  check('asked as a question, it offers the one we have; the name in front stays; said twice, it goes in once', () => [more1('Test, would you like a heads-up if another one comes in?'), more1('Test, I can let you know when another one arrives. If a similar one becomes available, I will text you. Thanks.')],
    ['Test, we have another 2027 Honda CR-V EX here now. Would you like to hear more about it?', 'Test, we have another 2027 Honda CR-V EX here now. Thanks.']);
  check('a sentence that is not about another car is left alone', () => ['If anything changes, I am here.', 'Whenever the timing is right, one text is all it takes.', 'If one of those days works, tell me.'].map(s => more1(s) === s), [true, true, true]);

  console.log(' 2. a regenerate on the close-out asks a different question:');
  const KEEP = [LX, PILOT], alive = quiet({ stockNum: '', vehicle: '2027 Honda CR-V' });
  const p2 = panel(f, alive, KEEP, []), say = (q, s) => ({ sms: 'Test, thanks for considering us. ' + q, email: mail(s || 'Your CR-V', 'Thank you for considering us. The door stays open.\n\n' + q) });
  const d1 = await p2.draft(say(cap(CH), 'How would you prefer we reach you?'));
  check('the first draft on a lead never asked is as it was: the four choices, the file first', () => [/FOUR DIFFERENT MOVES DO THAT[^]*START WITH \(A\): \(A\) THE FILE -- THE DEFAULT/.test(APPROACH(d1.asked)), QFOR(d1.asked), /or not at all\?/.test(d1.sms)], [true, 'the four choices', true]);
  const d2 = await p2.draft(say(cap(CH), 'How would you prefer we reach you?'));
  check('regenerate: one question is named, the file, and the one just passed on is ruled out', () => [QFOR(d2.asked), /THE AGENT JUST PASSED ON DRAFTS THAT ASKED how they want to hear from us \(text, email, or not at all\): do not ask that again, in any wording\./.test(APPROACH(d2.asked)), /FOUR DIFFERENT MOVES|\(B\) THE CHANNEL/.test(d2.asked)], ['THE FILE', true, false]);
  check('...the rest of the rung stands', () => [/^YOUR APPROACH: This is the last rung: concede gracefully/.test(APPROACH(d2.asked)), /ASSERT NOTHING about what they did/.test(APPROACH(d2.asked)), /Warm, no pitch, no appointment, no second ask\./.test(APPROACH(d2.asked))], [true, true, true]);
  check('...and if the draft asks it again anyway, the finished text and email ask the picked one', () => [/Test, thanks for considering us\. Would you like me to keep your file open, or close it out\?/.test(d2.sms), /or not at all/.test(d2.sms + d2.email), /\n\nWould you like me to keep your file open, or close it out\?/.test(d2.email), /^Subject: Your file with us\n/.test(d2.email)], [true, false, true, true]);
  check('...the rewrite is given the same question', () => /\u2022 THE QUESTION FOR THIS MESSAGE IS THE FILE: ask what to do with their file/.test(d2.rewriteAsked), true);
  const d3 = await p2.draft(say('Should I check back later, or stop here?')), d4 = await p2.draft(say('I can put together the numbers on your trade. Would that help?')), d5 = await p2.draft(say('Would you like me to keep your file open or close it out?'));
  check('again: the timing, then one last useful thing, then back to the one passed on longest ago', () => [d3, d4, d5].map(d => QFOR(d.asked)), ['THE TIMING', 'ONE LAST USEFUL THING', 'THE CHANNEL']);
  check('...each ruled out as it is passed on', () => [/whether to keep their file open or close it out; and how they want to hear from us/.test(APPROACH(d3.asked)), /whether to check back later or stop/.test(APPROACH(d4.asked)), /An earlier draft asked it too: come at it a different way\./.test(APPROACH(d5.asked))], [true, true, true]);
  check('a draft that asks the picked question is left as written', () => [/Should I check back later, or stop here\?/.test(d3.sms), /I can put together the numbers on your trade\. Would that help\?/.test(d4.sms)], [true, true]);
  const pick = (moves, h, chip) => { ex.p.sb.__a = [{ moves: Object.assign({ record: [], channel: [], timing: [] }, moves) }, h, chip || '']; const r = ex.p.run('typeof _lpCoPick === "function" ? _lpCoPick.apply(null, globalThis.__a) : 0'); return r && r.key + (r.chip ? '+chip' : ''); };
  const Q = { file: 'Would you like me to keep your file open or close it out?', keep: 'Would you rather I stop contacting you or keep communication open?', ch: '[NAME], ' + CH, ch2: 'Would you prefer a text, an email, or no more messages from us?', ch3: 'Would you prefer no more messages, or is email better than text?', t: 'Is this a not right now, or a not at all?', u: 'I can send the window sticker. Want it?' };
  check('what each draft asked is read from its question', () => [Q.file, Q.keep, Q.ch, Q.ch2, Q.ch3, Q.t, Q.u, 'I will keep your file open. Want the sticker?', 'I want to keep the line open. Would the sticker help?', 'The door stays open.'].map(s => { ex.p.sb.__s = s; return ex.p.run('_lpCoDraftMoves(globalThis.__s)').join('+'); }), ['record', 'record', 'channel', 'channel', 'channel', 'timing', 'useful', 'useful', 'useful', '']);
  check('our own sent messages: the question counts as asked, saying we will keep the line open does not', () => ['Test, would you rather I stop contacting you or keep communication open?', 'Test, I want to keep the lines of communication open. See you soon.'].map(b => { ex.p.sb.__s = '[12/22/2026 9:10 AM] [AGENT] Outbound Text Message\n  ' + b + '\n'; return ex.p.run('_lpCloseOutAsked(globalThis.__s).moves.record.length'); }), [1, 0]);
  check('one we already sent is skipped, on the first draft too', () => [pick({ record: ['12/22'] }, []), pick({ record: ['12/22'] }, [Q.ch]), pick({ channel: ['12/22'] }, []), pick({ record: ['12/22'] }, [Q.ch, Q.t, Q.u]), pick({}, [])], ['channel', 'timing', 'record', 'channel', null]);
  check('a chip keeps the newest draft\'s question', () => [pick({}, [Q.file, Q.ch], 'Warm the tone.'), pick({ record: ['12/22'] }, [Q.ch], 'x')], ['channel+chip', 'channel+chip']);
  const chipP = panel(f, quiet({ stockNum: '', vehicle: '2027 Honda CR-V' }), KEEP, []); await chipP.draft(say(cap(CH))); chipP.run('window._lpRegenDirective = "Warm the tone."; window._lpRegenChipKey = "warmer";'); const chip = await chipP.draft(say('We would love to help. ' + cap(CH)));
  check('...on the panel: Warmer keeps the question, and the finished draft too', () => [/KEEP THE QUESTION THE NEWEST DRAFT ASKED -- THE CHANNEL/.test(APPROACH(chip.asked)), /or not at all\?/.test(chip.sms)], [true, true]);
  const sentP = panel(f, quiet({ stockNum: '', vehicle: '2027 Honda CR-V' }, [FILE_Q]), KEEP, []), s1 = await sentP.draft(say('Would you like me to keep your file open or close it out?'));
  check('the file question already went out: the first draft asks how to reach them instead', () => [QFOR(s1.asked), /ALREADY ASKED ON THIS LEAD, NO ANSWER: whether to keep the file open or close it out/.test(APPROACH(s1.asked)), /Would you rather hear from us by text, by email, or not at all\?/.test(s1.sms)], ['THE CHANNEL', true, true]);
  const rwP = panel(f, quiet({ stockNum: '', vehicle: '2027 Honda CR-V' }, [FILE_Q]), KEEP, []), rw = await rwP.draft(Object.assign(say(cap(CH)), { rewrite: 'Test, thanks for considering us. The door stays open whenever you are ready. Should I check back later, or stop here?' }));
  check('a rewrite that swaps the question for another one does not ship, and the report can count it', () => [/or not at all\?/.test(rw.sms), rw.outcome], [true, 'held:close-out-question']);
  const two = (h, t) => { ex.p.sb.__a = [{ moves: { record: [], channel: [], timing: [] } }, h, '']; ex.p.sb.__s = t; return ex.p.run('typeof _lpCoEnsure === "function" ? (window._lpCoNow = { pick: _lpCoPick.apply(null, globalThis.__a), more: null }, _lpCoEnsure(globalThis.__s, "text")) : ""'); };
  check('only the sentence that asks it again changes: another question beside it, and their name in front, stay', () => [two([Q.ch], 'Test, did the numbers on your trade come through? Would you prefer text, email, or not at all?'), two([Q.ch], 'Test, would you prefer text, email, or not at all? The door stays open.')],
    ['Test, did the numbers on your trade come through? Would you like me to keep your file open, or close it out?', 'Test, would you like me to keep your file open, or close it out? The door stays open.']);
  const young = panel(f, quiet({ leadAgeDays: 9 }), KEEP, []), y1 = await young.draft(say(cap(CH)));
  check('control: a lead not at the close-out is not touched', () => [/PHASE 5/.test(y1.asked), /or not at all\?/.test(y1.sms), young.run('window._lpCoNow || null')], [false, true, null]);

  p2.load(quiet({ leadAgeDays: 9, autoLeadId: '3000000948', stockNum: '', vehicle: '2027 Honda CR-V' })); const nx = await p2.draft(say('Would you like me to keep your file open or close it out? ' + cap(CH)));
  check('the next lead on the same panel starts clean: nothing from this close-out is applied to it', () => [p2.run('window._lpCoNow || null'), /or not at all\?/.test(nx.sms), /QUESTION FOR THIS MESSAGE|JUST PASSED ON/.test(nx.asked)], [null, true, false]);

  console.log(' 3. they called us, and this is our first message since:');
  const PH = { sms: 'Test, are you looking for a new Honda or another make? I can help narrow down the options.', email: mail('Your search', 'Thanks for calling about being in the market for a new vehicle. I can help you narrow down the options.\n\nAre you looking for a new Honda, or another make?') };
  const c1 = await panel(f, phone(), KEEP, []).draft(PH);
  check('the draft and the rewrite are told the thank-you for calling opens', () => [/THIS IS OUR FIRST MESSAGE SINCE THEY CALLED\. The text and the email each open, right after their name, with a warm thank-you for calling us/.test(c1.asked), /THEY CALLED US, AND THIS IS OUR FIRST TEXT SINCE/.test(c1.rewriteAsked)], [true, true]);
  check('a text that opens on the question gets the email\'s thank-you', () => c1.sms.split('\n')[0], 'Test, thanks for calling about being in the market for a new vehicle. Are you looking for a new Honda or another make? I can help narrow down the options.');
  const c2 = await panel(f, phone(), KEEP, []).draft({ sms: PH.sms, email: mail('Your search', 'I can help you narrow down the options.\n\nAre you looking for a new Honda, or another make?') });
  check('...and a plain one when the email has none', () => c2.sms.split('\n')[0], 'Test, thanks for calling us. Are you looking for a new Honda or another make? I can help narrow down the options.');
  const c3 = await panel(f, phone(), KEEP, []).draft({ sms: 'Test, I\u2019m glad you called today. Are you looking for a new Honda or another make?', email: PH.email, rewrite: 'Test, are you looking for a new Honda or another make? I can go over the options with you whenever you like.' });
  check('one that already opens warm is left alone, and a rewrite that drops it does not ship', () => [/^Test, I\u2019m glad you called today\. Are you looking/.test(c3.sms), c3.outcome], [true, 'held:warm-line']);
  const first = (d) => { ex.p.sb.__a = [d]; return ex.p.run('typeof _lpTheyCalledFirst === "function" ? _lpTheyCalledFirst.apply(null, globalThis.__a) : 0'); }, mk = '[12/28/2026 11:20 AM] [' + SUB + ']\n  x\n';
  check('only our first message, only when they called: not once we have written or reached them, not with an appointment, not a web lead', () => [first(phone()), first(phone({ outboundSends: [{ ms: Date.UTC(2026, 11, 28, 17, 25), title: 'Outbound Text Message', body: 'Test, thanks for calling.' }] })),
    first(phone({}, '[12/28/2026 11:30 AM] [CALL NOTE] Outbound phone call (Contacted)\n  By: Agent Name\n  Spoke with them.\n' + CALL + mk)), first(phone({}, '[12/28/2026 11:30 AM] [CALL NOTE] Outbound phone call (Contacted)\n  By: Agent Name\n  Spoke with them.\n' + CALL)), first(phone({}, CALL)), first(phone({ hasApptSet: true })), first(phone({ leadSource: 'Dealers WebSite' })), first(phone({ leadSource: 'Showroom' }))], [true, false, false, false, true, false, false, false]);
  check('control: it is still not a "first reach-out", so no invite with two times is added', () => { ex.p.sb.__a = [phone()]; return ex.p.run('_lpFirstReachOut.apply(null, globalThis.__a)'); }, false);

  console.log(' 4. the wish on its own line:');
  const wish = (s, ch) => { ex.p.sb.__s = s; return ex.p.run('_lpCheerEnsure(globalThis.__s, ' + JSON.stringify(ch) + ')'); };
  ex.p.run('lastScrapedData = ' + JSON.stringify(quiet()) + ';');
  check('the text: off the end of the last sentence', () => wish('Test, I can help narrow down the options. Happy New Year', 'sms'), 'Test, I can help narrow down the options.\nHappy New Year');
  check('...already on its own line, or said earlier in the text: as written', () => ['Test, want the list?\nHappy New Year!', 'Happy New Year, Test! Want the list?', 'Test, want the list?\n\nHappy New Year!'].map(s => wish(s, 'sms') === s), [true, true, true]);
  check('the email: a blank line above it, and above the sign-off', () => [wish('Test,\n\nWant me to send it? Happy New Year', 'email'), wish('Test,\n\nWhich would you prefer?\nHappy New Year', 'email'), wish('Test,\n\nWhich would you prefer? Happy New Year!\nBest regards,', 'email')],
    ['Test,\n\nWant me to send it?\n\nHappy New Year', 'Test,\n\nWhich would you prefer?\n\nHappy New Year', 'Test,\n\nWhich would you prefer?\n\nHappy New Year!\n\nBest regards,']);
  check('a two-sentence wish moves whole; a question or a longer sentence that names the holiday stays', () => [wish('Test, want the list? Happy New Year! Wishing you a great holiday.', 'sms'), wish('Test, are you back after the holidays? Do you have plans to shop after the New Year holiday?', 'sms').split('\n').length, wish('Happy New Year', 'sms')],
    ['Test, want the list?\nHappy New Year! Wishing you a great holiday.', 1, 'Happy New Year']);
  check('the voicemail is spoken, so it is not split', () => wish('Hi Test, call me back. Happy New Year!', 'voicemail'), 'Hi Test, call me back. Happy New Year!');
  const wP = await panel(f, phone(), KEEP, []).draft({ sms: 'Test, thanks for calling us. Are you looking for a new Honda? I can help. Happy New Year', email: mail('Your search', 'Thanks for calling. Would you like me to send the list? Happy New Year') });
  check('on the panel, both', () => [/I can help\.\nHappy New Year\nAgent/.test(wP.sms), /send the list\?\n\nHappy New Year\n\nAgent Name/.test(wP.email)], [true, true]);
}
console.log('\n───────────────────────────────────────────────────────────');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
