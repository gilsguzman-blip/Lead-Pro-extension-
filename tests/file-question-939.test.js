#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('file-question-939.test.js');
require('./lib/ordinary-day.js');   // (v9.7.940) its drafts offer evening times today
// (v9.7.939) FOUR FROM THE 12/22 REVIEW. Owner, 12/23: "fix 1,2 and 3 and make the file question default and keep other three in
// rotation. Also fix the KBB within the $500 line It's not necessary."
// 1. Audi Lafayette leads 3134069066 and 3134539502: until a Brand Specialist is assigned, VinSolutions lists the agent in both
//    fields, and the Concierge offered "your Audi Brand Specialist, <her own name>". The signer is never the Brand Specialist.
// 2. Honda Lafayette lead 3132403251: Expand said one thing twice and it was sent. It is sent back once; if that fails, the text that
//    was on screen goes back.
// 3. The last stalled rung starts with the file question (keep it open, or close it out); channel, timing and one last useful thing
//    are the rotation. The angle table reads the file question as a step-back however it is worded.
// 4. The trade line no longer says appraisals are within $500 of the final value.
// Executes the shipped prompt builders, the render guards and _lpExpandEnsure (worker stubbed). Placeholder data only.
//
// Usage: node tests/file-question-939.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: file-question-939.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const pad = n => String(n).padStart(2, '0');
const D = (daysAgo, h) => { const d = new Date(Date.now() - daysAgo * 86400000); return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + d.getFullYear() + ' ' + (h || '10:00 AM'); };
const BASE = { name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: '',
  relationshipSignals: { unansweredQuestions: [] }, history: '', context: '' };
// 1. the Audi lead: the agent in both fields, then a real Brand Specialist
const AUDI = (x) => Object.assign({}, BASE, { autoLeadId: '3134069066', vehicle: '2026 Audi A3 Premium Plus', condition: 'New', dealerId: '21135', store: 'Audi Lafayette', leadSource: 'Click & Go',
  convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 2, context: '[' + D(0, '8:00 AM') + '] [=== CURRENT LEAD SUBMITTED HERE ===]\n' }, x || {});
const REP = { salesRep: 'Rep Name' };
const MAILER = (x) => AUDI(Object.assign({ leadSource: 'Automotive Mastermind', vehicle: '2027 Audi Q7 Premium quattro' }, x || {}));
const M2 = { convState: 'active-follow-up', hasOutbound: true, totalNoteCount: 6, leadAgeDays: 3 };
// 3. the stalled lead
const sends = (last) => [[1, 'Outbound Text Message', last || 'Test, the Accord Hybrid is still a good fit. What matters most to you?']]
  .concat([4, 9, 17, 25, 35, 40].map(d => [d, 'Email reply to prospect', 'Hi Test, what can I do to help?']))
  .map(([d, t, b]) => '[' + D(d) + '] [AGENT] ' + t + '\n  ' + b).join('\n') + '\n[' + D(45) + '] [=== CURRENT LEAD SUBMITTED HERE ===]\n';
const STALLED = (last) => Object.assign({}, BASE, { salesRep: 'Rep Name', vehicle: '2026 Honda Accord Hybrid Sport-L', dealerId: '24399', store: 'Community Honda Lafayette', leadSource: 'Facebook',
  convState: 'active-follow-up', leadAgeDays: 45, hasOutbound: true, hasCustomerReply: false, isContacted: false, _isStalled: true, _neverReplied: true, totalNoteCount: 30,
  relationshipSignals: { unansweredQuestions: [], totalOutboundCount: 9 }, context: sends(last), history: sends(last) });
// 2. Expand
const SIG = '\nAgent\nCommunity Honda Lafayette\n(555) 010-0100';
const BEFORE = 'Test, the Civic is here. I can send you a video walkaround. What would you like to see first?';
const TWICE = 'Test, the Civic is here and ready to see. I can send you a video walkaround of this exact car so you can get a closer look before deciding whether to make the trip. That gives you a chance to see the car before deciding whether to come in. What would you like to see first?';
const ONCE = 'Test, the Civic is here and ready to see. I can send you a video walkaround of this exact car so you can get a closer look before you make the trip, and I can have the numbers ready for your visit. What would you like to see first?';
const EMAIL = 'Hi Test,\n\nThe Civic is here and ready to see. I can send you a video walkaround of this exact car, and I can have the numbers ready for your visit so you are not waiting. What would you like to see first?\n\nAgent Name';

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const signer = (name, title) => run('window._leadProResolvedSigner = ' + JSON.stringify({ name: name, firstName: name.split(' ')[0], title: title || 'Audi Concierge', phone: '(555) 010-0100' }) + ';');
  const on = (d) => { sb.__L = d; run('activeFlags = new Set(); window._lpGrabStartedAt = 0; lastScrapedData = globalThis.__L;'); };
  // everything the model is sent on a lead: system prompt, user prompt, and the text rewrite's prompt
  const all = (d) => quiet(() => { on(d); return [sb.__lp.buildSystemPrompt('bdc'), sb.__lp.buildUserPrompt(d), run('_lpBuildSmsRefinePrompt')('Test, the A3 is here.' + SIG, 'Hi Test,\n\nThe A3 is here.\n\nAgent Name', d)].map(String); });
  const up = (d) => quiet(() => { on(d); return String(sb.__lp.buildUserPrompt(d)); });
  const guard = (t, ch) => quiet(() => run('_lpHouseGuard')(t, ch || 'sms'));

  console.log(' 1. the Concierge is not the Brand Specialist (leads 3134069066, 3134539502):');
  signer('Agent Name');
  const self = all(AUDI()), selfAll = self.join('\n'), rep = all(AUDI(REP)), repAll = rep.join('\n');
  check('the agent in both fields: nothing the model reads calls them the Brand Specialist', () =>
    [/Brand Specialist,? Agent/.test(selfAll), /Brand Specialist(?: for this visit)?: Agent/.test(selfAll), /Agent Name is your Audi Brand Specialist/.test(selfAll)], [false, false, false]);
  check('...it says "one of our Audi Brand Specialists", and that the Concierge does not take that title', () =>
    [/- No Brand Specialist assigned — reference as "one of our Audi Brand Specialists\." You are the Concierge, not the Brand Specialist: never give yourself that title or refer to yourself by name as the one who will help them\./.test(selfAll),
     /- A WALKAROUND VIDEO OR PHOTOS COME FROM THE BRAND SPECIALIST[^\n]*Write "I'll have one of our Audi Brand Specialists send you a walkaround video"/.test(selfAll)], [true, true]);
  check('...the text rewrite the same', () => /STORE POLICY \(Audi Lafayette\): a walkaround video or photos come from the Brand Specialist, never from you -- "I'll have one of our Audi Brand Specialists send you a walkaround video"\./.test(self[2]), true);
  check('control: a real Brand Specialist is named everywhere, as before', () =>
    [/- Brand Specialist for this visit: Rep Name — reference as "your Audi Brand Specialist, Rep Name"/.test(repAll), /Specifically: Rep Name is your Audi Brand Specialist and must NEVER be called a Concierge\./.test(repAll),
     /Write "I'll have your Audi Brand Specialist, Rep Name, send you a walkaround video"/.test(repAll), /\nBrand Specialist: Rep Name(?:\n|$)/.test(rep[1]), /"I'll have your Audi Brand Specialist, Rep, send you a walkaround video"/.test(rep[2]),
     /You are the Concierge, not the Brand Specialist/.test(repAll)], [true, true, true, true, true, false]);
  check('control: no one in the field -> "one of our Audi Brand Specialists", without the extra line', () => { const n = all(AUDI({ salesRep: '' })).join('\n');
    return [/- No Brand Specialist assigned — reference as "one of our Audi Brand Specialists\."/.test(n), /You are the Concierge, not the Brand Specialist/.test(n)]; }, [true, false]);
  check('the owner offer: the signer is not "their Brand Specialist" on the first touch, a follow-up or the voicemail example', () => {
    const a = all(MAILER()).join('\n'), b = all(MAILER(M2)).join('\n');
    return [/they were specifically selected\. One of our Audi Brand Specialists is prepared to help them/.test(a), /Agent is their Brand Specialist|Agent can go over it with you|Agent by name|Agent as their Brand/.test(a + b)]; }, [true, false]);
  check('control: the owner offer with a real Brand Specialist names them', () => { const a = all(MAILER(REP)).join('\n');
    return [/they were specifically selected\. Rep is their Brand Specialist and is prepared to help them/.test(a), /, and Rep can go over it with you/.test(a)]; }, [true, true]);
  quiet(() => on(AUDI()));
  check('a draft that still says it ("your Audi Brand Specialist, <signer>") -> one of our Audi Brand Specialists', () =>
    [guard('Test, the A3 is here. Would you like your Audi Brand Specialist, Agent, to send you a walkaround video first?'), guard('Test, I can have everything ready for a test drive with your Audi Brand Specialist, Agent Name. Would 5:15 or 6:00 PM today work better?'),
     guard('Your Audi Brand Specialist, Agent Name, can help.', 'email'), guard('I can coordinate your visit with Audi Brand Specialist Agent Name.', 'email')],
    ['Test, the A3 is here. Would you like one of our Audi Brand Specialists to send you a walkaround video first?', 'Test, I can have everything ready for a test drive with one of our Audi Brand Specialists. Would 5:15 or 6:00 PM today work better?',
     'One of our Audi Brand Specialists can help.', 'I can coordinate your visit with one of our Audi Brand Specialists.']);
  check('...introducing themselves with it -> their own title', () => guard('Hi Test, I\'m your Audi Brand Specialist, Agent. The A3 is here.', 'email'), 'Hi Test, I\'m your Audi Concierge, Agent. The A3 is here.');
  check('...and the walkaround the Concierge offered goes to one of our Brand Specialists, not to her by name', () => guard('Test, I can send you a video walkaround of the A3.'), 'Test, I can have one of our Audi Brand Specialists send you a walkaround video of the A3.');
  check('control: another person\'s name in the role is left alone, a longer name that starts the same included', () =>
    [guard('Your Audi Brand Specialist, Rep Name, can help.', 'email'), guard('Your Audi Brand Specialist, Agentina, can help.', 'email')], ['Your Audi Brand Specialist, Rep Name, can help.', 'Your Audi Brand Specialist, Agentina, can help.']);
  check('control: when the lead has a real Brand Specialist, or the signer signs as one, the guard does nothing', () => { const t = 'Your Audi Brand Specialist, Agent Name, can help.'; quiet(() => on(AUDI(REP))); const a = guard(t, 'email');
    quiet(() => on(AUDI())); signer('Agent Name', 'Brand Specialist'); const b = guard(t, 'email'); signer('Agent Name'); return [a === t, b === t]; }, [true, true]);

  console.log(' 2. Expand never says it twice (lead 3132403251):');
  const ensure = async (raw, reply, o) => { o = o || {}; sb.__reply = reply; sb.__calls = []; sb.__d = { autoLeadId: '3132403251', name: 'Test Buyer' }; sb.__log = [];
    run('window._lpRegenChipKey = "expand"; window._lpExpandOutcome = ""; window._lpShorterFrom = ' + JSON.stringify({ lead: '3132403251', body: o.before || BEFORE, at: 1, key: 'expand' }) + ';'
      + 'getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _lpAttachLicense = function (p) { return p; };'
      + 'fetch = function (u, opt) { globalThis.__calls.push(JSON.parse(opt.body));' + (o.down ? 'var q = Promise.reject(new Error("down")); q.finally = function (fn) { fn(); return q; }; return q;' : '')
      + '  var r = { json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: globalThis.__reply }) }] } }] }); } };'
      + '  var p = Promise.resolve(r); p.finally = function (fn) { return Promise.resolve(r).then(function (v) { fn(); return v; }); }; return p; };');
    const ol = sb.console.log; sb.console.log = (...x) => sb.__log.push(x.join(' ')); let out; try { out = await run('_lpExpandEnsure(' + JSON.stringify(raw) + ', ' + JSON.stringify(EMAIL) + ', globalThis.__d)'); } finally { sb.console.log = ol; }
    return { out, code: run('window._lpExpandOutcome'), calls: sb.__calls.length, req: sb.__calls[0] ? sb.__calls[0].contents[0].parts[0].text : '' }; };
  await acheck('it grew but said it twice: sent back once, told which two sentences, and the retry that says it once ships with the signature', async () => { const r = await ensure(TWICE + SIG, ONCE);
    return [r.calls, r.code, r.out === ONCE + SIG, r.req.indexOf('- THE TEXT SAYS ONE THING TWICE: "I can send you a video walkaround of this exact car so you can get a closer look before deciding whether to make the trip." and "That gives you a chance to see the car before deciding whether to come in." Say it once') > -1,
      r.req.indexOf('- Every sentence says something the others do not.') > -1]; }, [1, 'retried:shipped', true, true, true]);
  await acheck('...the floor is from the text on screen, not from the repeated length (the retry may be shorter than the draft)', async () => { const r = await ensure(TWICE + SIG, ONCE);
    return [ONCE.length < TWICE.length, r.req.indexOf('at least ' + Math.max(BEFORE.length + 60, Math.round(BEFORE.length * 1.5)) + ' characters') > -1]; }, [true, true]);
  await acheck('a retry that still says it twice: the text that was on screen goes back, and the feedback row says so', async () => { const r = await ensure(TWICE + SIG, TWICE.replace('is here and ready', 'is here, clean and ready'));
    return [r.calls, r.code, r.out === BEFORE + SIG, sb.__log.some(l => /\[LP EXPAND DIAG\] retried \([^\n]*, one thing said twice; floor \d+\)\) and put back the text that was on screen — says-twice/.test(l))]; }, [1, 'retried:kept:original:says-twice', true, true]);
  await acheck('...the same when the retry cannot be reached', async () => { const r = await ensure(TWICE + SIG, '', { down: true }); return [r.code, r.out === BEFORE + SIG]; }, ['retried:kept:original:error', true]);
  await acheck('...but not when the times on screen are no longer the ones offered: the draft stays, so the text and the email agree', async () => {
    const d2 = TWICE.replace('What would you like to see first?', 'Would 3:00 PM or 3:45 PM work?'); const r = await ensure(d2 + SIG, '', { down: true, before: 'Test, the Civic is here. Would 2:30 PM or 3:15 PM work?' }); return [r.code, r.out === d2 + SIG]; }, ['retried:kept:error', true]);
  await acheck('control: a text that grew and says each thing once ships with no second call', async () => { const r = await ensure(ONCE + SIG, ONCE); return [r.calls, r.code, r.out === ONCE + SIG]; }, [0, 'grew', true]);
  await acheck('control: a retry for length that says it twice is not shipped; that draft did not repeat, so it stays', async () => { const s = 'Test, the Civic is here now. I can send you a video walkaround. What would you like to see first?'; const r = await ensure(s + SIG, TWICE); return [r.code, r.out === s + SIG]; }, ['retried:kept:says-twice', true]);
  const tw = (t) => !!run('_lpSaysTwice')(t);
  check('the reader: the same thing in most of the same words counts', () => tw('I can have the paperwork and numbers prepared for your visit. The numbers and paperwork will be prepared when you visit.'), true);
  check('...a question that points back does not, nor a vehicle, color or time named twice, nor one sentence alone', () =>
    [tw('Test, I can check the exact trim and color you want and have those details ready. Which trim and color should I check?'),
     tw('Test, the 2026 Pilot Sport in Sonic Gray Pearl has a 3.49% APR offer for qualified buyers. I can also check the Sonic Gray Pearl Pilot Touring for you.'),
     tw('The 2026 Civic Hybrid Sport Touring is here. I can have the 2026 Civic Hybrid Sport Touring ready at 10:00 AM.'), tw('Test, I can send you a video walkaround before deciding whether to come in.'), tw('')], [false, false, false, false, false]);
  check('the Expand chip asks for each thing once', () => /Say each thing once: every sentence adds something the others do not\./.test(run('_regenDirectives.expand')), true);

  console.log(' 3. the file question is the default close-out:');
  const p5 = up(STALLED());
  check('the last rung starts with the file: keep it open, or close it out', () => [/PHASE 5 -- GRACEFUL CLOSE-OUT/.test(p5), /PICK ONE, AND START WITH \(A\): \(A\) THE FILE -- THE DEFAULT\. Ask what to do with their file: keep it open, or close it out\./.test(p5)], [true, true]);
  check('...the channel, the timing and one last useful thing are the rotation, once the file question has been asked', () =>
    [/\(B\) THE CHANNEL -- ask how they would rather hear from us, if at all: text, email, or not at all\. \(C\) THE TIMING[^\n]*\(D\) THE LAST USEFUL THING/.test(p5), /Use \(B\), \(C\) or \(D\) only when the file question has already been put to them/.test(p5),
     /THE CHANNEL -- THE DEFAULT|when the channel question has already/.test(p5)], [true, true, false]);
  check('the file question already sent and unanswered: told not to ask it again, to use a different move', () => { const p = up(STALLED('Test, the door is open. Would you like me to keep the file open or close it?'));
    return [/PHASE 5 -- GRACEFUL CLOSE-OUT/.test(p), /ALREADY ASKED ON THIS LEAD, NO ANSWER: whether to keep the file open or close it out \([^)]*\)\. Do NOT ask that again; if you offer an out, use a different move\./.test(p)]; }, [true, true]);
  check('the angle table counts the file question as the step-back, however it is worded', () =>
    ['Would you like me to keep the file open or close it?', 'Would you prefer I close your file?', 'Should I close out the file for now?', 'Would you like me to keep your file open or close it out?', 'I can send the file over today.', 'What matters most to you?']
      .map(b => run('_lpArcAnglesSpent')([{ body: b, ms: 1 }]).spent.some(s => s.angle === 'stepback')), [true, true, true, true, false, false]);
  check('the text rewrite reads an email that asks it as a step-back', () => quiet(() => { const d = STALLED(); on(d);
    return /The email steps back/.test(run('_lpBuildSmsRefinePrompt')('Test, would you like me to keep your file open or close it out?' + SIG, 'Hi Test,\n\nThe door stays open. Would you like me to keep your file open or close it out?\n\nAgent Name', d)); }), true);

  console.log(' 4. no promise about how close the appraisal lands:');
  const pT = up(Object.assign({}, STALLED(), { convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, _isStalled: false, _neverReplied: false, leadSource: 'KBB', totalNoteCount: 2, activeFlags: ['trade'], context: '', history: '' }));
  check('the trade rules ask for a real number in person and give no $500 range', () => [/- Frame the trade as a numbers conversation: "Let us get a real number on your trade in person\."/.test(pT), /\$500/.test(pT), /final value/.test(pT)], [true, false, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
