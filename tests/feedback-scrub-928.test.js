#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('feedback-scrub-928.test.js');
// (v9.7.928) A CUSTOMER'S FIRST NAME LEFT IN A LEAD-CHANGE ROW. Kia Baytown lead 3126262720 (12/14, on 927): an Expand left unsent,
// the next lead grabbed, and the row v9.7.919 sends at that moment carried the customer's first name in its text and its email; the
// prior drafts in the same row, masked when they were captured, read "[NAME]". The grab saved the drafts it cleared unmasked, after
// lastScrapedData was cleared, and the row was masked when it was sent -- against the lead loaded by then, the next one.
// Now the grab masks what it saves while their own lead is still loaded, and the row says whose name to mask when it is sent
// (_lpFeedback.scrubFor, never sent), so the voicemail and anything read at send time are masked for the right customer too.
// Executes clearFields, populateFromData, _lpFeedbackReset, _lpFeedbackCaptureMeta, _lpFeedbackFlush, _lpFeedbackSend (fetch
// captured) and _lpScrubPII. Placeholder data only.
//
// Usage: node tests/feedback-scrub-928.test.js <dev popup.js> <commercial popup.js>
const path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: feedback-scrub-928.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function rec(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function check(name, fn, want) { let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; } rec(name, got, want); }

const A = '3000000001', B = '3000000002';
const LEAD_A = { autoLeadId: A, customerId: '4000000001', name: 'Test Buyer', email: 'test@example.com', agent: 'Agent Name', store: 'Community Kia Baytown', dealerId: '6190', leadSource: 'Facebook', convState: 'active-follow-up' };
const LEAD_B = { autoLeadId: B, customerId: '4000000002', name: 'Sample Shopper', email: 'shopper@example.com', agent: 'Agent Name', store: 'Community Kia Baytown', dealerId: '6190', leadSource: 'Facebook', convState: 'first-touch', history: '', context: '' };
const SMS = 'Test, I can help narrow down the options and make getting started simple. Has your timeline shifted, or have you just been busy?\nAgent';
const EMAIL = 'Subject: A simpler way to get started\n\nTest,\n\nI can help narrow down the options and make getting started simple. I can also send it to test@example.com.\n\nAgent Name\nCommunity Kia Baytown\n(555) 010-0199';
const VM = 'Hi Test, this is Agent with Community Kia Baytown. I can help narrow down the options. Call me back at (555) 010-0199.';
const NAME_RX = /\bTest\b|Buyer/;   // the customer's name

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const logs = [];
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = (...a) => logs.push(a.join(' ')); sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const els = {};
  const el = (id) => els[id] = els[id] || { id, value: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, removeEventListener() {}, setAttribute() {}, focus() {} };
  ['output-sms', 'output-email', 'output-vm', 'regenStrip'].forEach(el);
  const _gid = sb.document.getElementById;
  sb.document.getElementById = (id) => els[id] || _gid(id);
  run('globalThis.__posts = []; fetch = function (u, o) { try { var b = JSON.parse((o && o.body) || "{}"); if (b && b.type === "feedback") globalThis.__posts.push(b); } catch (e) {} return Promise.resolve({ ok: true, json: function () { return Promise.resolve({}); } }); };');
  const setLead = (d) => { sb.__d = Object.assign({}, d); run('lastScrapedData = globalThis.__d;'); };
  // A generation on lead d, an Expand pressed and left unsent, its drafts on screen (the 12/14 row).
  const session = (d, withVm) => quiet(() => {
    setLead(d);
    run('_lpFeedbackReset(); _lpFeedbackCaptureMeta(); _lpFeedback.chipCount = 1; _lpFeedback.chipsUsed = ["expand"]; globalThis.__posts.length = 0;');
    els['output-sms'].value = SMS; els['output-sms'].dataset.lpLeadId = d.autoLeadId;
    els['output-email'].value = EMAIL; els['output-email'].dataset.lpLeadId = d.autoLeadId;
    els['output-vm'].value = withVm ? VM : ''; els['output-vm'].dataset.lpLeadId = withVm ? d.autoLeadId : '';
    logs.length = 0;
  });
  const grab = (d) => quiet(() => {
    run('try { clearFields(); } catch (e) {}');
    run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;');
    setLead(d); try { run('populateFromData(globalThis.__d)'); } catch (e) {}
  });
  const posts = () => run('globalThis.__posts');
  const row = () => posts()[0] || {};
  const fin = () => (row().drafts || {}).final || {};

  console.log(' 1. the 12/14 shape: an Expand left unsent on lead A, lead B grabbed:');
  check('A\'s row is sent then (trigger "lead_changed") with the drafts the grab cleared', () => {
    session(LEAD_A); grab(LEAD_B);
    return [posts().length, row().trigger, (row().meta || {}).autoLeadId, ((row().drafts || {}).onScreen || {}).clearedByGrab === true, /narrow down the options/.test(fin().sms || ''), /narrow down the options/.test(fin().email || '')]; },
    [1, 'lead_changed', A, true, true, true]);
  check('...and the text and the email name nobody: "[NAME]" where A\'s first name was', () => [
    (fin().sms || '').slice(0, 13), /^Subject: A simpler way to get started\n\n\[NAME\],/.test(fin().email || ''), NAME_RX.test(fin().sms || ''), NAME_RX.test(fin().email || '')],
    ['[NAME], I can', true, false, false]);
  check('...A\'s email address is masked too, and so is the phone', () => [/\[EMAIL\]/.test(fin().email || ''), /test@example\.com/.test(fin().email || ''), /\[PHONE\]/.test(fin().email || '')], [true, false, true]);
  check('...and nothing in the row as sent carries A\'s name or address, or says whose name was masked', () => {
    const j = JSON.stringify(row()); return [NAME_RX.test(j), /test@example\.com/.test(j), /scrubFor/.test(j)]; }, [false, false, false]);
  check('the voicemail A left on screen is masked for A, though lead B is loaded when it is read', () => {
    session(LEAD_A, true); grab(LEAD_B);
    return [/^Hi \[NAME\], this is Agent/.test(fin().voicemail || ''), NAME_RX.test(fin().voicemail || '')]; }, [true, false]);
  check('the field log says it was masked and when, by lead number and count only -- never the name', () => {
    session(LEAD_A, true); grab(LEAD_B);
    const d = logs.filter(l => /LP FEEDBACK SCRUB DIAG/.test(l));
    return [d.some(l => /saved for lead 3000000001: the customer name masked in 2 place\(s\) before the lead was cleared/.test(l)),
      d.some(l => /lead 3000000001: its own customer name masked 1 place\(s\) .*\(3000000002\) would have let through/.test(l)), d.some(l => NAME_RX.test(l))]; },
    [true, true, false]);

  console.log(' 2. the Clear button, then the row sent later with no lead loaded:');
  check('the drafts the Clear saved are masked, and the row sent with nothing loaded still names nobody', () => {
    session(LEAD_A, true);
    quiet(() => { run('try { clearFields(); } catch (e) {}'); run('lastScrapedData = null; _lpFeedbackFlush("panel_closed");'); });
    return [posts().length, (fin().sms || '').slice(0, 6), NAME_RX.test(JSON.stringify(row()))]; }, [1, '[NAME]', false]);

  console.log(' 3. what did not change:');
  check('control: a regenerate on the same lead (the row superseded, A still loaded) masks A as before', () => {
    session(LEAD_A); quiet(() => run('_lpFeedbackReset();'));
    return [row().trigger, (fin().sms || '').slice(0, 6), NAME_RX.test(JSON.stringify(row()))]; }, ['superseded', '[NAME]', false]);
  check('control: lead B\'s own row masks B\'s name', () => {
    session(LEAD_B);
    els['output-sms'].value = 'Sample, the 2027 Seltos is here. Would 9:15 AM or 10:30 AM work better?\nAgent';
    quiet(() => run('_lpFeedbackReset();'));
    return [(fin().sms || '').slice(0, 8), /Sample|Shopper/.test(JSON.stringify(row()))]; }, ['[NAME], ', false]);
  check('control: one-argument calls mask the loaded lead\'s name as before, and masking twice changes nothing', () => {
    setLead(LEAD_A);
    const s1 = run('_lpScrubPII')('Test, the Seltos is here.');
    return [s1, run('_lpScrubPII')(s1, { name: 'Test Buyer', email: 'test@example.com' })]; },
    ['[NAME], the Seltos is here.', '[NAME], the Seltos is here.']);
  check('an address whose first part is the first name goes out as "[EMAIL]", not "[NAME]@example.com"', () => {
    setLead(LEAD_A); return run('_lpScrubPII')('Test, write to test@example.com.'); }, '[NAME], write to [EMAIL].');
  check('control: with no lead loaded and no row lead given, text passes through unchanged but for addresses and phones', () => {
    run('lastScrapedData = null;');
    return run('_lpScrubPII')('Test, call (555) 010-0199.'); }, 'Test, call [PHONE].');
  check('control: a row that was already copied is not sent again when the next lead loads (919)', () => {
    session(LEAD_A); quiet(() => run('_lpFeedback.hasCopied = true;')); grab(LEAD_B); return posts().length; }, 0);
  sb.document.getElementById = _gid;
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
