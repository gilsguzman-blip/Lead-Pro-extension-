#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('clickgo-page-930.test.js');
// (v9.7.930) WHAT A CLICK & GO SHOPPER DID, FROM CLICK & GO'S OWN PAGE -- AND NEVER FROM THE LEAD TYPE. Honda Lafayette lead 3130511313
// (12/15, source "Gubagoo - Drs"): the received note is "Lead Type: Gubagoo Dynamic Credit App" and visitor counts; since v9.7.649 the
// lead type counted as a submitted credit application, and both drafts said "your Click & Go application" and "with your application
// already in". The owner opened the note's "Click for Lead Info" link (no login): nothing had been filled out. Owner, 12/16: "can it
// follow the link and check what was done?" ... "no rush at all doesn't really do it for me ... It needs some variances" ... "Build 930
// and v7.95".
//  1. The shipped inlineScraper (Chromium) keeps the link; the lead type alone is not a submitted application; "Credit App: Started"
//     is started, not submitted; "Submitted" still is.
//  2. _lpLoadGubagoo asks the proxy's /gubagoo (v7.95) and memoizes; _lpApplyGubagoo puts the page's answer over the note's.
//  3. The prompt, built through the panel payload: no step to name -> four moves, a brand line with no step in it, no reassurance
//     opener; a submitted application is acknowledged as before; nothing known -> nothing claimed either way, and no (C).
//  4. Generate reads the page before the panel payload is built.
// Placeholder data only.
//
// Usage: node tests/clickgo-page-930.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const GP = require('./helpers/gubagoo-page.js');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { chromium = require('/opt/node22/lib/node_modules/playwright').chromium; }
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: clickgo-page-930.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
async function acheck(name, fn, want) { let got; try { got = await fn(); } catch (e) { got = 'THREW: ' + e.message; } check(name, () => got, want); }

// ── the CRM page, as the scraper sees it ──
let id = 560000000;
const note = (dir, when, title, html) => { id++; return '<span id="notes-and-history-item-' + id + '" data-tags="x" data-direction="' + dir
  + '" data-unique-identifier-type="AutoLeadMessageID" data-unique-identifier-value="' + id + '" class="notes-and-history-item list-group-item">'
  + '<div class="notes-and-hsitory-item-date">' + when + '</div><div class="notes-and-hsitory-item-detail"><div class="notes-and-history-item-header">'
  + '<div class="legacy-notes-and-history-title">' + title + '</div></div><div class="notes-and-history-item-content">' + html + '</div></div></span>'; };
const PAGE = (notes) => '<html><body><div>Lead Info<br>Status:\tActive<br>Created:\t12/15/26 10:18a (1d)<br>Source:\tGubagoo - Drs</div><div id="notes">' + notes.join('') + '</div></body></html>';
// The 12/15 note, as VinSolutions draws it (lead 3130511313's shape; placeholder link).
const RECEIVED = (link, extra) => note('Inbound', '12/15/2026 10:18 AM', 'Lead received', '<div>By: System</div><div><div id="TruncatedContentFor-1" class="adf_email_truncated">Click for Lead Info: '
  + '<a target="_blank" href="' + link + '">dealer.gubagoo.com%2fl%2f0a1b2...</a> <br>Lead Type: Gubagoo Dynamic Credit App<br>Department: Virtual Retailing<br>Visitor Score: 0/10<br>Referer: <br>'
  + 'Total Visits: 1<br>Returning Visitor: No<br>Chats: 0<br>Previous Page Views: 1. www.example-honda.co... <br>' + (extra || '') + 'Related Vehicles: </div></div>');

// ── the lead, as the prompt sees it (lead 3130511313's shape: replied twice today, our two texts, no vehicle) ──
const E = (date, time, tag, title, body) => '[' + date + ' ' + time + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = '[12/15/2026 10:18 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const ARC = E('12/16/2026', '10:29 AM', 'CUSTOMER', 'Inbound Text Message', 'Just seeing what\u2019s out there.')
  + E('12/16/2026', '9:51 AM', 'CUSTOMER', 'Inbound Text Message', 'haven\u2019t started yet.')
  + E('12/16/2026', '9:50 AM', 'AGENT', 'Outbound Text Message', 'How are you today Test? This is Agent here again from Community Honda Lafayette. How\u2019s the vehicle shopping going?');
const OLD = E('12/15/2026', '9:57 AM', 'AGENT', 'Outbound Text Message', 'Test, this is Agent from Community Honda Lafayette. I have included a link to our credit application down below.');
const LSD = (x) => { const h = ARC + MARK + OLD;
  return Object.assign({ autoLeadId: '3000000001', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Agent Name', vehicle: '', noVehicleAtAll: true,
    dealerId: '24399', store: 'Community Honda Lafayette', leadSource: 'Gubagoo - Drs', convState: 'active-follow-up', leadAgeDays: 1, hasOutbound: true, isContacted: true,
    hasCustomerReply: true, totalNoteCount: 8, phone: '(555) 010-0199', email: 'test@example.com', lastInboundMsg: 'Just seeing what\u2019s out there.',
    relationshipSignals: { unansweredQuestions: [] }, history: h, conversationBrief: 'CONVERSATION TRANSCRIPT (newest first):\n---\n' + h + '---' }, x || {}); };
const PAGE_NONE = { ok: true, leadType: 'Other', dealNotes: false, creditApp: null, payment: false, trade: false, completed: false, droppedOff: false, sections: ['Clickpath'] };
const PAGE_SUBMITTED = Object.assign({}, PAGE_NONE, { leadType: 'Virtual Retailing', dealNotes: true, creditApp: 'submitted', sections: ['Deal notes', 'Clickpath'] });
const PAGE_DEAL = Object.assign({}, PAGE_NONE, { leadType: 'Virtual Retailing', dealNotes: true, creditApp: 'not_started', payment: true, trade: true, droppedOff: true });

(async () => {
  const br = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined }).catch(() => chromium.launch());
  for (const f of BUILDS) {
    console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
    let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
    const run = (e) => { try { return vm.runInContext(e, sb); } catch (x) { return undefined; } };

    console.log(' 1. the shipped scraper: the link is kept, and the lead type is not an application:');
    const sa = src.indexOf('  function inlineScraper() {'), sbx = src.indexOf('  } // end inlineScraper', sa);
    const scraper = src.slice(sa, sbx + 3);
    const scrape = async (notes) => {
      const ctx = await br.newContext({ timezoneId: 'America/Chicago' }); const page = await ctx.newPage();
      await page.route('**/*', r => /\/CarDashboard\/lead$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE(notes) }) : r.abort());
      await page.clock.install({ time: new Date('2026-12-16T11:25:00-06:00').getTime() });
      await page.goto('https://crm.example.test/CarDashboard/lead', { waitUntil: 'domcontentloaded' });
      let res; try { res = await page.evaluate('(async()=>{' + scraper + '\n; return await inlineScraper();})()'); } catch (e) { res = { err: e.message }; }
      await ctx.close(); return res || {};
    };
    const s1 = await scrape([RECEIVED(GP.URL)]);
    check('lead 3130511313: the note\'s "Click for Lead Info" link is carried as gubagooUrl', () => [s1.gubagooUrl, s1.err || ''], [GP.URL, '']);
    check('"Lead Type: Gubagoo Dynamic Credit App" alone: NOT a submitted application -- recorded as the lead type only (649 through 929: submitted)', () =>
      [s1.vrCreditApp, s1.vrCreditAppStarted, s1.vrCreditAppTypeOnly], [false, false, true]);
    const s2 = await scrape([RECEIVED(GP.URL, 'Credit App: Started<br>')]);
    check('"Credit App: Started" is started and not submitted (649 through 929: submitted)', () => [s2.vrCreditApp, s2.vrCreditAppStarted, s2.vrCreditAppTypeOnly], [false, true, false]);
    const s3 = await scrape([RECEIVED(GP.URL, 'Credit App: Submitted<br>')]);
    check('control: "Credit App: Submitted" is submitted, as before', () => [s3.vrCreditApp, s3.vrCreditAppStarted, s3.vrCreditAppTypeOnly], [true, false, false]);
    const s4 = await scrape([RECEIVED('https://dealer.example.test/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9')]);
    check('a link that is not a Gubagoo lead page is not carried', () => s4.gubagooUrl, '');

    console.log(' 2. the page, read from the proxy at generate time:');
    const fetched = []; let answer = PAGE_NONE;
    sb.fetch = (u) => { fetched.push(String(u)); return Promise.resolve({ ok: true, json: () => Promise.resolve(answer) }); };
    run('window._leadProWorkerBase = "https://proxy.example.test";');
    const quietLogs = []; const ol0 = sb.console.log; sb.console.log = (...a) => quietLogs.push(a.join(' '));
    await acheck('it asks the proxy\'s /gubagoo for this link and returns the answer', async () => {
      const v = await run('_lpLoadGubagoo')({ gubagooUrl: GP.URL });
      return [fetched.length, fetched[0] === 'https://proxy.example.test/gubagoo?u=' + encodeURIComponent(GP.URL), v && v.dealNotes]; }, [1, true, false]);
    await acheck('a second generate on the same link reuses it; no link asks for nothing; an ok:false answer is no answer', async () => {
      await run('_lpLoadGubagoo')({ gubagooUrl: GP.URL }); const none = await run('_lpLoadGubagoo')({ gubagooUrl: '' });
      answer = { ok: false, error: 'not a lead page' }; const bad = await run('_lpLoadGubagoo')({ gubagooUrl: GP.URL.replace('AAAA', 'BBBB') });
      return [fetched.length, none, bad]; }, [2, null, null]);
    check('the diag says what the page held, by flag -- never the link', () => [quietLogs.some(l => /^\[LP CLICK&GO PAGE DIAG\] read \| deal notes:none \| credit app:\(no line\)/.test(l)),
      quietLogs.some(l => /^\[LP CLICK&GO PAGE DIAG\] not read \(not a lead page\)/.test(l)), quietLogs.some(l => /gubagoo\.com|TESTtoken/.test(l))], [true, true, false]);
    sb.console.log = ol0;
    const applied = (lsd, g) => { const d = Object.assign({}, lsd); const ok = run('_lpApplyGubagoo')(d, g); return [ok, d]; };
    check('page with no Deal notes over the lead-type-only note: no steps, nothing submitted, the lead-type flag cleared', () => {
      const [ok, d] = applied({ vrCreditAppTypeOnly: true }, PAGE_NONE); return [ok, d.vrNoSteps, d.vrCreditApp, d.vrCreditAppTypeOnly, d.gbgRead]; }, [true, true, false, false, true]);
    check('page with no Deal notes over a note that said submitted (a 649-era read): the page wins, and the figures go', () => {
      const [, d] = applied({ vrCreditApp: true, vrMonthlyPayment: '$400/mo' }, PAGE_NONE); return [d.vrNoSteps, d.vrCreditApp, d.vrMonthlyPayment]; }, [true, false, '']);
    check('page that says submitted: submitted, steps', () => { const [, d] = applied({ vrCreditAppTypeOnly: true }, PAGE_SUBMITTED); return [d.vrCreditApp, d.vrNoSteps]; }, [true, false]);
    check('a Virtual Retailing deal: payment, trade, stopped early, credit app not started -- the steps, and the note\'s figures kept', () => {
      const [, d] = applied({ vrMonthlyPayment: '$400/mo' }, PAGE_DEAL); return [d.vrPaymentSelected, d.vrTradeIn, d.vrDroppedOff, d.vrCreditAppNotStarted, d.vrNoSteps, d.vrMonthlyPayment]; },
      [true, true, true, true, false, '$400/mo']);
    check('no answer (proxy down, timeout, old worker): nothing applied, the note stands', () => { const [ok, d] = applied({ vrCreditAppTypeOnly: true }, null); return [ok, d.vrCreditAppTypeOnly, !!d.vrNoSteps]; }, [false, true, false]);

    console.log(' 3. the prompt, through the panel payload:');
    const built = (lsd) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {};
      try { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0; window._lpDraftHistory = []; window._lpRegenDirective = "";'); sb.populateFromData(lsd);
        return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: lsd, context: run('leadContext') }))); } finally { sb.console.log = ol; sb.console.warn = ow; } };
    const none = built(LSD({ vrNoSteps: true, gbgRead: true }));
    check('lead 3130511313, page read, nothing done: no "SUBMITTED A CREDIT APPLICATION", no "With your application already in"', () =>
      [/SUBMITTED A CREDIT APPLICATION/.test(none), /With your application already in/.test(none), /STEPS THIS CUSTOMER ALREADY TOOK/.test(none)], [false, false, false]);
    check('...it is told what Click & Go recorded: nothing, and not to suggest they applied, submitted, started or built anything', () =>
      [/^WHAT THEY DID IN CLICK & GO: NOTHING\. Click & Go's own record of this lead was read: they did not fill out the credit application, build a payment or enter a trade\./m.test(none),
       /Do not say or suggest that they applied, submitted, started or built anything -- no "your application"/.test(none)], [true, true]);
    check('...four moves, A the default, each a different message; (C) offers the credit application', () =>
      [/^- THIS MESSAGE MAKES ONE OF THESE MOVES\. They are different messages, not different wordings of one message:$/m.test(none),
       /^  \(A\) NARROW IT DOWN -- the default\./m.test(none), /^  \(B\) WHAT THEY DRIVE NOW/m.test(none), /^  \(C\) KNOW THEIR NUMBERS FIRST -- offer to walk them through the credit application on Click & Go/m.test(none),
       /^  \(D\) SEE A FEW IN PERSON/m.test(none)], [true, true, true, true, true]);
    check('...a regenerate makes a different move; no "no rush" opener', () =>
      [/If one of the drafts you already wrote for this lead \(listed further down, under their own heading\) made one of these moves, make a DIFFERENT one\./.test(none),
       /^- Open on the move itself\. No reassurance opener: no "no rush", "no pressure", "take your time" or "no worries"\.$/m.test(none)], [true, true]);
    check('...the brand line names Click & Go as where they looked, never as a step; the old examples are gone', () =>
      [/^- BRAND: name Click & Go once in BOTH the SMS and the email, in passing, as where they found us or looked around -- never as a step they took/m.test(none),
       /"your Click & Go application", "since you started/.test(none)], [true, false]);
    const typeOnly = built(LSD({ vrCreditAppTypeOnly: true }));
    check('page not read, lead type only: NOT RECORDED; nothing claimed either way; no (C); payments go to (A)', () =>
      [/^WHAT THEY DID IN CLICK & GO: NOT RECORDED\. The lead came in through the Click & Go credit application, and nothing on this lead says whether they filled it out\./m.test(typeOnly),
       /Do not say they did not fill it out either: that is not known\./.test(typeOnly), /\(C\) KNOW THEIR NUMBERS FIRST/.test(typeOnly), /payments, credit or approval -> \(A\)/.test(typeOnly),
       /SUBMITTED A CREDIT APPLICATION/.test(typeOnly)], [true, true, false, true, false]);
    const first = built(LSD({ vrNoSteps: true, hasOutbound: false, isContacted: false, hasCustomerReply: false, convState: 'new-lead', history: MARK, conversationBrief: '',
      lastInboundMsg: '', totalNoteCount: 1, leadAgeDays: 0 }));
    check('first contact, nothing done: the moves task, not "Customer took an online action"', () =>
      [/TASK: Click & Go lead — first contact\. They came to us through Click & Go; what they did there is below\. Make one of the moves below\./.test(first),
       /Customer took an online action/.test(first), /^  \(A\) NARROW IT DOWN/m.test(first)], [true, false, true]);
    const sub = built(LSD({ vrCreditApp: true, gbgRead: true }));
    check('control: a submitted application (the page says so) is acknowledged as before, and no moves', () =>
      [/STEPS THIS CUSTOMER ALREADY TOOK IN THEIR CLICK & GO SESSION — ACKNOWLEDGE THEM: SUBMITTED A CREDIT APPLICATION\./.test(sub), /THIS MESSAGE MAKES ONE OF THESE MOVES/.test(sub),
       /"your Click & Go application"/.test(sub)], [true, false, true]);
    const started = built(LSD({ vrCreditAppStarted: true }));
    check('a started application is named as started and NOT submitted; no moves', () =>
      [/ACKNOWLEDGE THEM: started a credit application and has NOT submitted it\./.test(started), /SUBMITTED A CREDIT APPLICATION/.test(started), /THIS MESSAGE MAKES ONE OF THESE MOVES/.test(started)],
      [true, false, false]);
    const deal = built(LSD({ vrPaymentSelected: true, vrTradeIn: true, vrCreditAppNotStarted: true, gbgRead: true }));
    check('control: a deal with steps is unchanged -- the steps, and the v9.7.839 credit-app offer', () =>
      [/ACKNOWLEDGE THEM: built a payment; entered a trade-in\./.test(deal), /THE NEXT STEP THEY CAN TAKE BEFORE COMING IN/.test(deal), /THIS MESSAGE MAKES ONE OF THESE MOVES/.test(deal)],
      [true, true, false]);

    console.log(' 4. generate reads the page before the panel payload is built:');
    check('started beside the click path, awaited and applied before _lpPromptInputData; the payload carries the new fields', () => {
      const a = src.indexOf('var _lpGbWait = (typeof _lpLoadGubagoo === \'function\') ? _lpLoadGubagoo(lastScrapedData)'), b = src.indexOf('var _lpGbR = await _lpGbWait;'),
        c = src.indexOf('if (_lpApplyGubagoo(lastScrapedData, _lpGbR))'), d = src.indexOf('    var _lpPromptInputData = {'), e = src.indexOf('\n    };', d), lit = src.slice(d, e);
      return [a > 0 && a < b && b < c && c < d, /vrNoSteps:\s+lastScrapedData \? !!lastScrapedData\.vrNoSteps/.test(lit), /vrCreditAppTypeOnly:/.test(lit), /vrCreditAppStarted:/.test(lit)]; },
      [true, true, true, true]);
  }
  await br.close();
  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
