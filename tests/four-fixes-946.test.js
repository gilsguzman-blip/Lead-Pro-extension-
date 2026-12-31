#!/usr/bin/env node
'use strict';
process.env.TZ = 'America/Chicago';   // the stores' time
require('./lib/fatal-guard.js')('four-fixes-946.test.js');
// (v9.7.946) FOUR FIXES FROM THE 12/26 REPORT.
//  1. Leads 3136062758, 3135954075, 3135759271: the agent grabbed the next lead before the draft came back, and the draft was put on whatever lead was
//     open. A draft belongs to the lead it was written for; on another lead, or on a cleared panel, it is dropped. Text, email and voicemail.
//  2. Kia Baytown leads 3135623986 and 3136006066: first messages with no thank-you, or with it second. The warm line opens, at any distance.
//  3. Toyota Baytown lead 3135846207: "secure this VIN before it arrives". A car on its way to us is said in a customer's words, with no push.
//  4. Lead 3135623986 again: eight texts offered to check the trims and colors of a model with none on the lot. The draft says we don't have one
//     and offers the closest ones we do have.
// Executes the shipped generateAll, generateVoicemail, clearFields, populateFromData, buildUserPrompt, _lpBuildSmsRefinePrompt, _lpWarmFirst,
// _lpNoVinTalk, _lpNoneOfModel. Placeholder data only.
//
// Usage: node tests/four-fixes-946.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: four-fixes-946.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + String(g).slice(0, 900)); } }
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }
const wait = ms => new Promise(r => setTimeout(r, ms));

const NOW = Date.UTC(2026, 11, 26, 16, 46);   // 12/26/2026, 10:46 AM Central
const SUBMITTED = '[12/26/2026 8:05 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const clock = sb => { sb.__FIX = NOW; vm.runInContext('(function(){ var RD = Date; function FD(){ if (!(this instanceof FD)) return new RD(globalThis.__FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(globalThis.__FIX); }'
  + ' FD.now = function(){ return globalThis.__FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })();', sb); };
const lead = (id, first, vehicle, dealerId, store, x) => Object.assign({ name: first + ' Buyer', firstName: first, agent: 'Agent Name', salesRep: '', vin: '', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 2,
  phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: '', lastOutboundMsg: '', relationshipSignals: { unansweredQuestions: [] }, history: SUBMITTED, conversationBrief: SUBMITTED, context: SUBMITTED, autoLeadId: id, vehicle, condition: 'New', store, dealerId,
  leadSource: 'Edmunds', stockNum: '', outboundSends: [] }, x);

// ── the panel while a draft is being written ──
// at: the step the next lead is grabbed at. site: what they did on the site is being read; draft: the draft itself; rewrite: the text rewrite;
// '' : nobody grabs anything. to: 'B' another lead, 'B+' another lead and Generate is pressed on it, 'A' the same lead again, 'cleared' the panel is empty, 'none'.
async function panel(f, at, to, what) {
  const sb = loadPopup(f, { withAuth: true }), run = e => vm.runInContext(e, sb), logs = [], els = {};
  sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = (...a) => logs.push(a.join(' ')); sb.console.error = () => {};
  const mk = id => { const cls = new Set(); return { id, value: '', textContent: '', innerHTML: '', disabled: false, style: {}, dataset: {}, className: '', _cls: cls, classList: { add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, toggle() {}, contains(c) { return cls.has(c); } },
    setAttribute() {}, getAttribute() { return ''; }, addEventListener() {}, appendChild() {}, removeChild() {}, insertBefore() {}, focus() {}, click() {}, querySelector() { return mk('x'); }, querySelectorAll() { return []; }, get offsetWidth() { return 0; } }; };
  sb.document.getElementById = id => els[id] || (els[id] = mk(id));
  sb.__A = lead('3000000001', 'Alpha', '2027 Toyota Camry', '6189', 'Community Toyota Baytown'); sb.__B = lead('3000000002', 'Bravo', '2027 Kia Seltos', '6190', 'Community Kia Baytown');
  const text = what === 'words' ? 'Alpha, I can go over the 2027 Toyota Camry with you. Thanks for reaching out. We can secure this VIN before it arrives. Would 2:00 PM or 2:45 PM work better?' : 'Alpha, thanks for asking about the 2027 Toyota Camry. Would 2:00 PM or 2:45 PM work better?';
  const json = o => ({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(o))), text: () => Promise.resolve('') });
  const reply = o => json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(o) }] } }] });
  const gates = {}, open = {}, hit = {}; ['site', 'draft', 'rewrite'].forEach(k => { gates[k] = new Promise(r => { open[k] = r; }); });
  const seen = [], mine = {}; let openB, onB = null; mine.gate = new Promise(r => { openB = r; });   // the next lead's own draft
  sb.fetch = (u, o) => { const b = o && o.body ? String(o.body) : ''; if (!/"contents"/.test(b)) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null), text: () => Promise.resolve('') });
    const k = /ALREADY been written and is going out/.test(b) ? 'rewrite' : 'draft'; hit[k] = (hit[k] || 0) + 1; seen.push([k, b]);
    if (/Bravo/.test(b)) { mine.hit = 1; const t = text.replace('Alpha', 'Bravo').replace('Toyota Camry', 'Kia Seltos'); return mine.gate.then(() => reply({ sms: t, email: 'Subject: Your Seltos\n\nHi Bravo,\n\nThanks for asking about the 2027 Kia Seltos.\n\nAgent Name', voicemail: 'Hi Bravo, this is Agent calling about the Seltos you asked about.' })); }
    if (what === 'error') return gates[k].then(() => { throw new Error('Failed to fetch'); });
    return gates[k].then(() => k === 'rewrite' ? reply({ sms: text }) : reply({ sms: text, email: 'Subject: Your Camry\n\nHi Alpha,\n\nThanks for asking about the 2027 Toyota Camry.\n\nWould 2:00 PM or 2:45 PM work better?\n\nAgent Name', voicemail: 'Hi Alpha, this is Agent calling about the Camry you asked about. We can secure this VIN for you.' })); };
  sb.setTimeout = (fn, ms) => (ms > 0 && ms <= 3500) ? setTimeout(fn, 1) : 0;
  run('getEndpoint = function () { return { url: "https://example.invalid/generate" }; }; _leadProProfile = { name: "Agent Name", firstName: "Agent", title: "Internet Sales Coordinator", persona: "bdc", phone: "(555) 010-0199" }; window._leadProProfile = _leadProProfile;');
  sb.__site = gates.site; run('_lpLoadClickPath = function () { globalThis.__siteHit = 1; return globalThis.__site.then(function () { return { pages: ["A looked at this"] }; }); };');
  const loadLead = n => run('window._activeLeadId = globalThis.__' + n + '.autoLeadId; lastScrapedData = globalThis.__' + n + '; populateFromData(globalThis.__' + n + ');');
  loadLead('A');
  const done = run(what === 'voicemail' ? 'generateVoicemail()' : 'generateAll()');
  const order = what === 'voicemail' ? ['draft'] : ['site', 'draft', 'rewrite'];
  for (const k of order) {
    for (let i = 0; i < 300 && !(k === 'site' ? sb.__siteHit : hit[k]); i++) { if (await Promise.race([done.then(() => 1), wait(2)])) break; }
    if (k === at) { if (to !== 'none') run('clearFields();'); if (to[0] === 'B') loadLead('B'); if (to === 'B+') { sb.__siteHit = 0; onB = run(what === 'voicemail' ? 'generateVoicemail()' : 'generateAll()'); for (let i = 0; i < 300 && !mine.hit; i++) await wait(2); } if (to === 'A') { sb.__A = Object.assign({}, sb.__A); loadLead('A'); } }
    open[k]();
  }
  await Promise.race([done, wait(4000)]);
  const working = () => [(what === 'voicemail' ? ['vm'] : ['sms', 'email']).some(k => els['output-' + k] && els['output-' + k]._cls.has('generating')), !!(els[what === 'voicemail' ? 'btnVoicemail' : 'btnGenerate'] || {}).disabled];
  const mid = working(); if (onB) { openB(); await Promise.race([onB, wait(4000)]); }
  const v = k => String((els['output-' + k] || {}).value || ''), st = k => String(((els['output-' + k] || {}).dataset || {}).lpLeadId || '');
  return { sms: v('sms'), email: v('email'), vm: v('vm'), stamp: st('sms'), vmStamp: st('vm'), logs, seen, mid, end: working(), clickPathOnB: sb.__B.clickPath || null, busy: ['sms', 'email', 'vm'].some(k => els['output-' + k] && els['output-' + k]._cls.has('generating')),
    button: !!(els.btnGenerate || {}).disabled, status: String((els['crm-status'] || {}).textContent || ''), history: logs.filter(l => /LP LATE DRAFT DIAG/.test(l)).length };
}

// ── the prompt and the text rewrite ──
const U = (stock, y, make, model, cond, cls, price, color) => ({ stock, vin: '', vehicle: y + ' ' + make + ' ' + model, year: y, make, model, condition: cond, certified: cond === 'cpo', class: cls, body: '', color: color || 'White', odometer: cond === 'new' ? 5 : 9000, daysOnLot: 24, price });
const SMALL = 'SUV, Compact Sport Utility', MID = 'SUV, Intermediate Sport Utility', CAR = 'Car, Compact';
const NIRO = U('K0009', '2026', 'Kia', 'Niro LX', 'new', SMALL, 27000);
const KIA = [U('K0001', '2027', 'Kia', 'Sportage LX', 'new', SMALL, 32000), U('K0002', '2027', 'Kia', 'Seltos LX', 'new', SMALL, 26500, 'Fusion Black'), U('K0003', '2027', 'Kia', 'Seltos S', 'new', SMALL, 28900), U('K0004', '2027', 'Kia', 'Sorento LX', 'new', MID, 34000), U('K0005', '2024', 'Kia', 'Seltos EX', 'used', SMALL, 22000)];
const TOY = [U('T0001', '2027', 'Toyota', 'Camry SE', 'new', 'Car, Intermediate', 33000), U('T0002', '2025', 'Toyota', 'Corolla LE', 'used', CAR, 21000)], HON = [U('H0001', '2026', 'Honda', 'CR-V EX', 'new', SMALL, 34000)];

(async () => {
for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  console.log(' 1. a draft whose lead is no longer open:');
  const [ctl, ctlVm, site, draft, rewrite, cleared, again, vmB, err, errCtl, both, bothVm, words] = await Promise.all([panel(f, '', 'none'), panel(f, '', 'none', 'voicemail'), panel(f, 'site', 'B'), panel(f, 'draft', 'B'), panel(f, 'rewrite', 'B'), panel(f, 'draft', 'cleared'), panel(f, 'draft', 'A'),
    panel(f, 'draft', 'B', 'voicemail'), panel(f, 'draft', 'B', 'error'), panel(f, '', 'none', 'error'),
    panel(f, 'draft', 'B+'), panel(f, 'draft', 'B+', 'voicemail'), panel(f, '', 'none', 'words')]);
  const said = x => (x.logs.filter(l => /LP LATE DRAFT DIAG/.test(l))[0] || '').replace(/^.*?was dropped ([^:]*):.*$/, '$1');
  check('control: nobody moves on, and the text, the email and the lead they are labeled with are the first lead\'s', () => [/^Alpha, thanks for asking about the 2027 Toyota Camry\./.test(ctl.sms), /Toyota Baytown/.test(ctl.sms), /Hi Alpha,/.test(ctl.email), ctl.stamp, ctl.history], [true, true, true, '3000000001', 0]);
  check('control: the voicemail too', () => [/Alpha/.test(ctlVm.vm), ctlVm.vmStamp], [true, '3000000001']);
  check('the next lead is grabbed while the draft is written: nothing of the first customer\'s is on it, and it can generate', () => [draft.sms, draft.email, draft.vm, draft.busy, draft.button, draft.history], ['', '', '', false, false, 1]);
  check('...while what they did on the site is being read: no draft is asked for, and it is not put on the next lead', () => [site.sms, site.email, site.seen.length, site.clickPathOnB, site.button], ['', '', 0, null, false]);
  check('...while the text is being rewritten', () => [rewrite.sms, rewrite.email, rewrite.busy, rewrite.history], ['', '', false, 1]);
  check('...and the panel is cleared but the next lead has not loaded: nothing is shown unsigned', () => [cleared.sms, cleared.email, cleared.history], ['', '', 1]);
  check('the log says when it was dropped, at the first wait after the switch', () => [site, draft, rewrite, vmB, err].map(said), ['before it was written', 'when it came back', 'after the text rewrite', 'when it came back', 'when its request failed']);
  check('the same lead grabbed again keeps its draft', () => [/^Alpha, /.test(again.sms), again.stamp, again.history], [true, '3000000001', 0]);
  check('the voicemail is dropped on the next lead too', () => [vmB.vm, vmB.vmStamp, vmB.busy, vmB.history], ['', '', false, 1]);
  check('Generate already pressed on the next lead: it still reads as working when the first draft is dropped, then gets its own', () => [both.mid, both.end, /^Bravo, thanks for asking about the 2027 Kia Seltos\./.test(both.sms), /Alpha|Camry/.test(both.sms + both.email), both.stamp, both.history], [[true, true], [false, false], true, false, '3000000002', 1]);
  check('...the voicemail too', () => [bothVm.mid, bothVm.end, /Bravo/.test(bothVm.vm), bothVm.vmStamp, bothVm.history], [[true, true], [false, false], true, '3000000002', 1]);
  check('the first lead\'s failed request is not reported on the next lead', () => [/Network error/.test(err.status), err.history], [false, 1]);
  check('control: on its own lead it is', () => errCtl.history === 0 && errCtl.logs.length > 0 && errCtl.sms === '', true);

  let src, sb; try { src = fs.readFileSync(f, 'utf8'); sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const logs = []; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; clock(sb);
  const run = e => vm.runInContext(e, sb), has = n => run('typeof ' + n + ' === "function"');
  // lots: { dealer id: units, or { inv, raw } when the sold log holds one back }
  const load = (x, lots) => { const d = lead('TEST946', 'Test', x.vehicle || '', x.dealerId, x.store, x); sb.__L = d; sb.__LOTS = lots;
    run('(function(){ var c = _lpValueFactCache; Object.keys(c).forEach(function(k){ delete c[k]; }); Object.keys(globalThis.__LOTS).forEach(function(k){ var u = globalThis.__LOTS[k], i = u.inv || u, r = u.raw || i;'
      + ' c[k] = { inv: { units: i }, invRaw: { units: r, generated: new Date().toISOString() }, vf: { incentives: [] }, fetchedAt: Date.now() - 5000, invSettledAt: Date.now() - 1000, _settled: true }; }); })();'
      + 'activeFlags = new Set(); leadContext = ""; lastScrapedData = globalThis.__L; window._lpGrabStartedAt = 0; window._activeLeadId = "TEST946"; window._lpAddApptLeadId = ""; window._lpRegenChipKey = "";');
    return d; };
  const gen = (x, lots) => { const d = load(x, lots); logs.length = 0; sb.populateFromData(d); const p = String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: d, context: String(run('leadContext') || '') }))); return { d, p }; };
  const refine = (g, first) => String(run('_lpBuildSmsRefinePrompt')(first, 'Hi Test,\n\n' + first + '\n\nI look forward to helping you with this and going over every option we have for you.\n\nAgent Name', g.d));
  const line = (p, rx) => p.split('\n').map(l => l.trim()).filter(l => rx.test(l))[0] || '(no line)';
  const at = (p, rx) => p.search(rx);
  const KB = { dealerId: '6190', store: 'Community Kia Baytown', leadSource: 'Gubagoo - Mobile Chat' }, TB = { dealerId: '6189', store: 'Community Toyota Baytown' };
  const NEAR = '77521', FAR = '71301', LOTS = { '6190': { inv: KIA, raw: KIA.concat([NIRO]) }, '6189': TOY, '6191': HON };
  const SIG = '\nHappy New Year!\nAgent\nInternet Sales Coordinator | Community Kia Baytown\n(555) 010-0199';

  console.log(' 2. our first message opens on its warm line:');
  check('on the panel: a late thank-you moves up, and "this VIN" is "this one"', () => words.sms.split(' Would ')[0], 'Alpha, thanks for reaching out. I can go over the 2027 Toyota Camry with you. We can secure this one before it arrives.');
  check('and in the voicemail', () => [/We can secure this one for you/.test(ctlVm.vm), /VIN/.test(ctlVm.vm)], [true, false]);
  const far = gen(Object.assign({}, KB, { vehicle: '2027 Kia Seltos S', customerZip: FAR }), LOTS), farRf = refine(far, 'Test, great choice on the 2027 Kia Seltos S. Would you like to come take a look?');
  check('a customer a long way off: the light invite says the warm line opens, and an answer comes after it', () => [/FIRST REACH-OUT — LIGHT VISIT INVITE, NO TIMES/.test(far.p), /- THE WARM LINE OPENS\. One warm line that shows you read their lead: great choice on the 2027 Kia Seltos S\./.test(far.p),
    at(far.p, /- THE WARM LINE OPENS/) < at(far.p, /- Then answer anything they asked/), /answered before anything else/.test(far.p)], [true, true, true, false]);
  check('and still offers no time and no day', () => [/offers no appointment time and no day/.test(far.p), /WARM INVITE WITH TWO TIMES/.test(far.p)], [true, false]);
  check('the text rewrite is told so too', () => [/keep the email's warm line \(the thank-you or the compliment\) and its useful line/.test(farRf), /The warm line opens the text, right after their name; everything else comes after it\./.test(farRf)], [true, true]);
  const wf = (sms, email, d) => { run('window._lpRegenChipKey = "";'); return has('_lpWarmFirst') ? String(run('_lpWarmFirst')(sms, email, d || far.d)) : sms; };
  const CHAT = 'Subject: Your Kia\n\nHi Test,\n\nThanks for chatting with us about the 2027 Kia Seltos S. I can go over the trims with you.\n\nWould you like to come take a look?\n\nAgent Name';
  check('the text lost it and the email has it: it goes in, right after the name', () => wf('Test, I can go over the Seltos S colors we have. Would you like to come take a look?' + SIG, CHAT),
    'Test, thanks for chatting with us about the 2027 Kia Seltos S. I can go over the Seltos S colors we have. Would you like to come take a look?' + SIG);
  check('it came second: it moves up', () => wf('Test, I can go over the Seltos S colors we have. Thanks for reaching out! Would you like to come take a look?' + SIG, CHAT), 'Test, thanks for reaching out! I can go over the Seltos S colors we have. Would you like to come take a look?' + SIG);
  check('the name they go by, when it is not the one on the lead', () => wf('Alex, I can go over the Seltos S colors. Would you like to come take a look?', CHAT), 'Alex, thanks for chatting with us about the 2027 Kia Seltos S. I can go over the Seltos S colors. Would you like to come take a look?');
  check('who we are stays in front of it', () => wf('Hi Test, this is Agent with Community Kia Baytown. I can go over the Seltos S colors. Thanks for reaching out. Would you like to come take a look?', CHAT),
    'Hi Test, this is Agent with Community Kia Baytown. Thanks for reaching out. I can go over the Seltos S colors. Would you like to come take a look?');
  check('a text that opens on it is not touched', () => ['Test, thanks for chatting with us about the Seltos. Would you like to come take a look?', 'Test, great choice on the Seltos S! It is here. Would you like to come take a look?', 'Hi Test, this is Agent with Community Kia Baytown. Thanks for reaching out. Would you like to come take a look?'].map(t => wf(t, CHAT) === t), [true, true, true]);
  check('a sentence that also asks or names a time is not moved', () => ['Test, the Seltos S is here. Great choice, and would 2:15 or 3:30 work better?', 'Test, the Seltos S is here. Thanks for asking, and I have 2:15 open.'].map(t => wf(t, 'Hi Test,\n\nThe Seltos S is here.\n\nAgent Name') === t), [true, true]);
  check('no warm line in the email either: nothing is made up', () => { const t = 'Test, I can go over the Seltos S colors. Would you like to come take a look?'; return wf(t, 'Hi Test,\n\nI can go over the colors.\n\nAgent Name') === t; }, true);
  const kbb = gen(Object.assign({}, KB, { vehicle: '2019 Kia Sorento LX', condition: 'Used', customerZip: NEAR, leadSource: 'KBB Instant Cash Offer' }), LOTS);
  check('the owner\'s KBB opener is left alone', () => { const t = 'Test, you\'ve received your initial offer on your Sorento. Thanks for using KBB. Would 2:15 or 3:30 work better?'; return wf(t, CHAT, kbb.d) === t; }, true);
  const later = gen(Object.assign({}, KB, { vehicle: '2027 Kia Seltos S', customerZip: FAR, convState: 'active-follow-up', hasOutbound: true, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1 },
    history: SUBMITTED + '[12/26/2026 9:00 AM] [AGENT] Outbound Text Message\n  Test, the Seltos S is here.\n', outboundSends: [{ ms: Date.UTC(2026, 11, 26, 15, 0), title: 'Outbound Text Message', body: 'Test, the Seltos S is here.' }] }), LOTS);
  check('the text rewrite of a second message is not told it is a first one', () => /This is our first reach-out on the lead/.test(refine(later, 'Test, I can go over the Seltos S colors. Would you like to come take a look?')), false);
  check('a second message is not a first one', () => { const t = 'Test, I can go over the Seltos S colors. Would you like to come take a look?'; return wf(t, CHAT, later.d) === t; }, true);
  check('what a warm line is: a chat, a Click & Go request, a question', () => ['Test, thanks for chatting with us about the Seltos.', 'Test, thank you for your Click & Go request.', 'Test, thanks for the chat.', 'Test, thanks for your question about the Seltos.', 'Test, thanks for your patience.', 'Test, thank you for your time.'].map(t => run('_lpWarmPlace')(t)), ['open', 'open', 'open', 'open', '', '']);
  gen(Object.assign({}, KB, { vehicle: '2027 Kia Seltos S', customerZip: FAR }), LOTS);   // the far customer's visit decision again
  const pass2 = async out => { sb.fetch = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ candidates: [{ content: { parts: [{ text: JSON.stringify({ sms: out }) }] } }] }), text: () => Promise.resolve('') }); run('window._lpRefineOutcome = ""; getEndpoint = function () { return { url: "https://example.invalid/generate" }; };');
    const first = 'Test, thanks for chatting with us about the 2027 Kia Seltos S. I can go over the Seltos S colors we have on our lot with you. Would you like to come take a look?';
    logs.length = 0; const r = await run('_lpRefineSms')(first, CHAT, far.d); return [r === null ? 'first draft kept' : 'rewrite shipped', logs.some(l => /dropped its warm line/.test(l)), logs.some(l => /moved its warm line out/.test(l))]; };
  await acheck('a rewrite that drops it does not ship', () => pass2('Test, I can go over the Seltos S colors we have on our lot with you. Would you like to come take a look?'), ['first draft kept', true, false]);
  await acheck('nor one that moves it back', () => pass2('Test, I can go over the Seltos S colors we have on our lot. Thanks for chatting with us about it. Would you like to come take a look?'), ['first draft kept', false, true]);
  await acheck('control: one that keeps it ships', () => pass2('Test, thanks for chatting with us about the 2027 Kia Seltos S. I can go over the colors we have on our lot. Would you like to come take a look?'), ['rewrite shipped', false, false]);

  console.log(' 3. a car on its way to us:');
  const TR = Object.assign({}, TB, { vehicle: '2027 Toyota Camry', vin: 'XXXXXXXXXXX123456', isInTransit: true, leadSource: 'Gubagoo Virtual Retailing', vrDeal: true, customerZip: NEAR }), tr = gen(TR, LOTS), trRf = refine(tr, 'Test, great choice on the 2027 Toyota Camry. It is on its way to us. Would 12:15 or 1:00 work better?');
  check('nothing tells the draft to push it', () => /secure it before it arrives|lock it before arrival|light urgency|Invite them to commit now|STRONG selling|Lead with that|VIN allocated/.test(tr.p), false);
  check('it is on its way to us, after the warm line, never "VIN" to the customer', () => [/VEHICLE STATUS: IN TRANSIT — this exact vehicle is on its way to us and is not here yet/.test(tr.p), /never write "VIN", "allocated", "inbound", "in transit" or "confirmed" about it/.test(tr.p),
    /- The warm line opens a first message\. Then say plainly, once, that it is on its way to us, and that we can reserve it for them before it gets here\./.test(tr.p), /^INVENTORY: VEHICLE NOTE: The 2027 Toyota Camry is on its way to us/.test(line(tr.p, /^INVENTORY:/))], [true, true, true, true]);
  check('it can be reserved: offered once, plainly, on a first message too (owner, 12/29), never a push', () => /It can be reserved before it arrives: offer that once, plainly \("we can reserve it for you before it gets here"\), on a first message too, and not again once a message of ours has\. Say nothing about a deposit or terms\. Never with pressure: no "secure it"/.test(tr.p), true);
  check('the text rewrite keeps "on its way", and never says VIN', () => [/THE CAR IS ON ITS WAY/.test(trRf), /Never write "VIN", "secure it" or "lock it in"/.test(trRf), /THE CAR IS NOT CONFIRMED HERE/.test(trRf)], [true, true, false]);
  const nv = (t, x) => has('_lpNoVinTalk') ? run('_lpNoVinTalk')(t, Object.assign({}, tr.d, x)) : t;
  check('"secure this VIN" reaches nobody', () => [nv('Test, we can secure this VIN before it arrives.'), nv('This VIN is on its way to us.'), nv('We can lock in that exact VIN for you.')], ['Test, we can secure this one before it arrives.', 'This one is on its way to us.', 'We can lock in this one for you.']);
  check('a VIN they asked for, or one we give, stays', () => [nv('This VIN is the one you asked for.', { lastInboundMsg: 'Can you send me the VIN?' }), nv('This VIN is XXXXXXXXXXX123456.'), nv('I can send you the VIN.')], ['This VIN is the one you asked for.', 'This VIN is XXXXXXXXXXX123456.', 'I can send you the VIN.']);
  const lot = gen(Object.assign({}, TB, { vehicle: '2027 Toyota Camry SE', stockNum: 'T0001', customerZip: NEAR }), LOTS);
  check('control: a car on the lot is not "on its way"', () => [/VEHICLE STATUS: IN TRANSIT/.test(lot.p), /THE CAR IS ON ITS WAY/.test(refine(lot, 'Test, great choice on the Camry. Would 12:15 or 1:00 work better?'))], [false, false]);

  console.log(' 4. a model we have none of:');
  const nr = gen(Object.assign({}, KB, { vehicle: '2026 Kia Niro', customerZip: NEAR }), LOTS), nf = gen(Object.assign({}, KB, { vehicle: '2026 Kia Niro', customerZip: FAR }), LOTS);
  const nfRf = refine(nf, 'Test, great choice on the 2026 Kia Niro. We don\'t have a Niro right now, but the 2027 Seltos LX is close to it. Would you like to come take a look?');
  check('the draft is told there is none, and not to offer to check trims and colors', () => [/WE HAVE NO NIRO RIGHT NOW/.test(line(nr.p, /^INVENTORY:/)), /say so once, plainly, right after the warm line \("we don't have a Niro right now"\)/i.test(nr.p), /Do NOT offer to check its trims, colors or availability/.test(nr.p), /because we carry that line|What trim and color are you set on/.test(nr.p)], [true, true, true, false]);
  check('and the closest ones we do have: its size class, nearest in price first, one of each model, new as they shop', () => (nr.p.match(/nearest first: (.*?)\. Name one/) || [])[1], 'new 2027 Kia Seltos LX (Fusion Black); new 2027 Kia Sportage LX (White)');
  check('warm line, then the news, then what we do have, then the two times', () => [/We have no Niro on our lot today \(see the INVENTORY line\)/.test(nr.p), at(nr.p, /1\. Open with one warm line/) < at(nr.p, /2\. Then, once and plainly, what the INVENTORY line says: we do not have a Niro right now/), /Never invite them to see or drive the Niro/.test(nr.p), /4\. Two specific appointment times/.test(nr.p)], [true, true, true, true]);
  check('a long way off: the same, with the light invite to what we do have', () => [/WE HAVE NO NIRO RIGHT NOW/.test(nf.p), at(nf.p, /- THE WARM LINE OPENS/) < at(nf.p, /- Then, once and plainly, what the INVENTORY line says: we do not have a Niro right now/), /to come see what we do have and go over their options, never to see or drive the one they asked about/.test(nf.p), /check a specific configuration/.test(nf.p)], [true, true, true, false]);
  check('the text rewrite keeps the news and the one offered instead', () => [/WE HAVE NO NIRO RIGHT NOW/.test(nfRf), /Never offer to check a Niro's trims, colors or availability/.test(nfRf), /news that what they asked about is not in stock comes after it/.test(nfRf)], [true, true, true]);
  const fu = gen(Object.assign({}, KB, { vehicle: '2026 Kia Niro', customerZip: NEAR, leadAgeDays: 1, convState: 'active-follow-up', hasOutbound: true, relationshipSignals: { unansweredQuestions: [], leadOutboundCount: 1 },
    history: SUBMITTED + '[12/26/2026 9:00 AM] [AGENT] Outbound Text Message\n  Test, I can go over the Niro with you.\n', outboundSends: [{ ms: Date.UTC(2026, 11, 26, 15, 0), title: 'Outbound Text Message', body: 'Test, I can go over the Niro with you.' }] }), LOTS);
  check('a second message says it only if ours never did, and only if it talks about that car', () => [/WE HAVE NO NIRO RIGHT NOW/.test(fu.p), /If this message talks about that car and no message of ours has told them yet, say so once, plainly/.test(fu.p), /because we carry that line/.test(fu.p)], [true, true, false]);
  const old = gen(Object.assign({}, KB, { vehicle: '2023 Kia Niro EX', condition: 'Used', customerZip: NEAR }), LOTS);
  check('an older one, pre-owned: the same, and the closest is pre-owned', () => [/WE HAVE NO NIRO RIGHT NOW/.test(line(old.p, /^INVENTORY:/)), (old.p.match(/nearest first: (.*?)\. Name one/) || [])[1]], [true, 'pre-owned 2024 Kia Seltos EX (White)']);
  const no = (x, lots) => { const d = load(Object.assign({}, KB, { customerZip: NEAR }, x), lots || LOTS); const r = has('_lpNoneOfModel') ? run('_lpNoneOfModel')(d) : null; return r ? r.name : null; };
  check('never when one is here, new or pre-owned, however its name is written', () => [no({ vehicle: '2026 Kia Sorento SX' }), no({ vehicle: '2026 Kia Niro' }, Object.assign({}, LOTS, { '6190': KIA.concat([U('K0010', '2023', 'Kia', 'Niro EX', 'used', SMALL, 21000)]) })), no({ dealerId: '6191', store: 'Community Honda Baytown', vehicle: '2026 Honda CRV' })], [null, null, null]);
  check('...nor when it is on the lot under another spelling', () => { const I = n => U('K0011', '2025', 'Hyundai', n, 'used', SMALL, 30000); return no({ vehicle: '2025 Hyundai Ioniq5', condition: 'Used' }, Object.assign({}, LOTS, { '6190': { inv: KIA.concat([I('IONIQ 5 SEL')]), raw: KIA.concat([I('IONIQ 5 SEL'), I('Ioniq5 SEL')]) } })); }, null);
  check('never on a name our records do not know (a misspelling), or a make alone', () => [no({ vehicle: '2026 Kia Nero' }), no({ vehicle: '2026 Kia' })], [null, null]);
  check('never on a list that is not from this grab', () => { const d = load(Object.assign({}, KB, { vehicle: '2026 Kia Niro' }), LOTS); run('_lpValueFactCache["6190"].invSettledAt = 1;'); return has('_lpNoneOfModel') ? run('_lpNoneOfModel')(d) : 'no such check'; }, null);
  check('never about the car they own, are selling, or lease, or a program\'s pick', () => [no({ vehicle: '2026 Kia Niro', leadSource: 'KBB Instant Cash Offer' }), no({ vehicle: '2026 Kia Niro', leadSource: 'KMF Loyalty' }), no({ vehicle: '2026 Kia Niro', tradeDescription: '2026 Kia Niro LX' }), no({ vehicle: '2026 Kia Niro', leadSource: 'AI Buying Signals' })], [null, null, null, null]);
  check('never with an appointment set, a stock number or a VIN', () => [no({ vehicle: '2026 Kia Niro', hasApptSet: true }), no({ vehicle: '2026 Kia Niro', stockNum: 'K0009' }), no({ vehicle: '2026 Kia Niro', vin: 'XXXXXXXXXXX123456' })], [null, null, null]);
  const PRE = { vehicle: '2024 Toyota Corolla', condition: 'Used' }, KNOWN = [U('H0009', '2022', 'Toyota', 'Corolla LE', 'used', CAR, 19000)];
  check('a pre-owned one at another Baytown store is ours to offer; with that store\'s list not in hand, nothing is said', () => [no(PRE), no(PRE, { '6190': { inv: KIA, raw: KIA.concat(KNOWN) }, '6191': HON }), no(PRE, { '6190': { inv: KIA, raw: KIA.concat(KNOWN) }, '6189': [TOY[0]], '6191': HON })], [null, null, 'Corolla']);
  check('a new car of another brand is left to its own rule', () => no({ vehicle: '2027 Toyota Corolla', condition: 'New' }, { '6190': { inv: KIA, raw: KIA.concat(KNOWN) }, '6189': [TOY[0]], '6191': HON }), null);
  const A7 = U('A0001', '2026', 'Audi', 'A7 Premium', 'new', 'Car, Luxury', 78000), A6 = U('A0002', '2026', 'Audi', 'A6 Prestige', 'new', 'Car, Luxury', 70000), AUD = { dealerId: '21135', store: 'Audi Lafayette', vehicle: '2026 Audi A7', leadSource: 'Website' };
  check('Audi Lafayette never discloses a sale: silent when its last one sold, plain when it never had one', () => [no(AUD, { '21135': { inv: [A6], raw: [A6, A7] } }), no(AUD, { '21135': [A6], '24399': [A7] })], [null, 'A7']);
  check('the closest is never a car on its way, and none is named when nothing is in its class (a shared trim word is not one)', () => { const d = load(Object.assign({}, TB, { vehicle: '2027 Toyota Corolla SE', customerZip: NEAR }), { '6189': { inv: [Object.assign(U('', '2027', 'Toyota', 'Prius LE', 'new', CAR, 30000), { vin: 'XXXXXXXXXXX123456' }), TOY[0]], raw: [TOY[0], U('T0009', '2027', 'Toyota', 'Corolla LE', 'new', CAR, 25000)] }, '6190': KIA, '6191': HON });
    const r = has('_lpNoneOfModel') ? run('_lpNoneOfModel')(d) : null; return r ? [r.name, r.alts.length, /Name no particular vehicle/.test(run('_lpNoneOfModelText')(r, d))] : r; }, ['Corolla', 0, true]);
  check('a or an', () => ['Niro', 'Accord', 'F-150', 'MDX', 'RAV4', 'HR-V', 'K5', 'EV6', 'Camry', 'Super Duty'].map(n => has('_lpAnModel') ? run('_lpAnModel')(n) : ''), ['a Niro', 'an Accord', 'an F-150', 'an MDX', 'a RAV4', 'an HR-V', 'a K5', 'an EV6', 'a Camry', 'a Super Duty']);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
})();
