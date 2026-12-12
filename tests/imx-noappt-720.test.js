#!/usr/bin/env node
'use strict';
// (v9.7.720) Lead 2089026834, Community Honda Lafayette, 9/24 -- regenerated 14 times in 3 minutes.
//  1. The IdentityMax lead-received note carries the offer the customer claimed on the lines AFTER
//     "Customer claimed IdentityMax offer:". The generic "Customer ...: <text>" match kept only the label,
//     so the inquiry read "claimed IdentityMax offer:" -- the vendor's name and no offer.
//  2. "No appointment" was one-shot: the next chip rebuilt without it and the times came back. It now
//     holds for the lead it was pressed on until a different lead is grabbed.
// (v9.7.721) Gil: "this is the other IdentityMax offer for new cars vs the pre-owned offer. Does the model know
//     to tell the difference." The new-car offer is a discount on new vehicles only (never attached to a
//     pre-owned car on the lead); the pre-owned one is a PRICE RANGE, and the customer "more than likely
//     picked one out of that range", so we offer to find the vehicles that fit it.
// (v9.7.722) Gil: "https://bit.ly/4AxRv4A pre-owned/CPO 25k or less maybe send link definitely offer a visit on
//     first reach out. Especially when there's no VOI." The store's search link for the pre-owned offer, and a
//     required visit ask on the first touch (off when the agent chose no appointment).
// (v9.7.724) log249: once a PERSON has written on the lead, even on day zero with no reply, it is a follow-up: the
//     offer is background, and a link that already went out is not sent again. Only the automated assistant
//     having written still leaves the first human message its offer, link and visit.
// Executes the shipped extraction slice, _lpImxOfferGuidance, buildUserPrompt, and the shipped chip-handler line.
//
// Usage: node tests/imx-noappt-720.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: imx-noappt-720.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const NOTE = 'By: System\nClick for full IdentityMax customer Profile:\ne.atrc.link%2fu%2fXXXX...\nCustomer claimed IdentityMax offer:\n'
  + 'Pre-owned and Certified Vehicles under $25,000!\nPre-owned and Certified Vehicles under $25,000!\nAn exclusive offer for you!\n'
  + 'Customer ID: 1000000001\nLeadID: 2000000001\nDealerID: 24399';
for (const f of BUILDS) {
  const src = fs.readFileSync(f, 'utf8');
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));

  console.log(' 1. the IdentityMax offer reaches the prompt, without the vendor name:');
  const imx = (content, prior) => {
    const a = src.indexOf('        // ── (v9.7.720) IDENTITYMAX'), b = src.indexOf('        } catch (eImx) {}', a);
    if (a < 0 || b < 0) throw new Error('extraction slice not found');
    const logs = [];
    const sb = { String, RegExp, content, extractedCustQ: prior || '', _lpD: (...x) => logs.push(x.join(' ')) };
    vm.createContext(sb);
    vm.runInContext(src.slice(a, b) + '        } catch (eImx) {}', sb);
    return { q: sb.extractedCustQ, logs };
  };
  check('line-structured note: the offer, deduped, as the inquiry', () => imx(NOTE, 'claimed IdentityMax offer:').q,
    'claimed the website offer "Pre-owned and Certified Vehicles under $25,000! An exclusive offer for you!"');
  check('flattened note (no line breaks) gives the same offer', () => imx(NOTE.replace(/\n/g, ' '), 'claimed IdentityMax offer:').q,
    'claimed the website offer "Pre-owned and Certified Vehicles under $25,000! An exclusive offer for you!"');
  check('the vendor name and the profile link never reach the inquiry', () => /identitymax|atrc\.link/i.test(imx(NOTE).q), false);
  check('...and the diag names the offer', () => imx(NOTE).logs.some(l => /^\[LP IDENTITYMAX DIAG\] offer claimed: "Pre-owned and Certified/.test(l)), true);
  check('a label with nothing after it gives no inquiry rather than the label', () => imx('Customer claimed IdentityMax offer:\nCustomer ID: 1000000001', 'claimed IdentityMax offer:').q, '');
  check('control: a non-IdentityMax note is left to the existing parser', () => imx('Customer Comment: Is the Accord still available?', 'Is the Accord still available?').q, 'Is the Accord still available?');

  // (v9.7.721) The new-car offer's note repeats a line with and without "!" -- one copy only.
  const NEW_NOTE = 'By: System\nClick for full IdentityMax customer Profile:\ne.atrc.link%2fu%2fYYYY...\nCustomer claimed IdentityMax offer:\n'
    + '$1,000 OFF MSRP on All New Hondas!\nLimited Time Savings on All New Inventory\nLimited Time Savings on All New Inventory!\nCustomer ID: 1000000002';
  check('v9.7.721: a repeated line differing only in punctuation is kept once', () => imx(NEW_NOTE).q,
    'claimed the website offer "$1,000 OFF MSRP on All New Hondas! Limited Time Savings on All New Inventory"');

  console.log(' 2. "no appointment" holds for the lead:');
  const sb = loadPopup(f, { withAuth: true });
  const lead = (id) => ({ name: 'Test Buyer', agent: 'Agent Name', phone: '(555) 010-0199', email: 'test@example.com', vehicle: '2025 Honda Accord Sedan SE',
    stockNum: 'P0000001', dealerId: '24399', store: 'Community Honda Lafayette', leadSource: 'Identitymax', convState: 'first-touch', leadAgeDays: 0,
    hasOutbound: true, hasCustomerReply: false, totalNoteCount: 3, relationshipSignals: {}, autoLeadId: id, context: '', lastInboundMsg: '' });
  const prompt = (id, sticky) => {
    vm.runInContext('leadContext = ""; window._lpSuppressApptChip = false; window._lpNoApptLeadId = ' + JSON.stringify(sticky || '') + ';', sb);
    const p = sb.__lp.buildUserPrompt(lead(id));
    return [/AGENT OVERRIDE — NO APPOINTMENT ASK/.test(p), /SUGGESTED APPOINTMENT TIMES/.test(p)];
  };
  check('after "no appointment" on this lead, a later regen (any chip) still carries the override and no times', () => prompt('2000000001', '2000000001'), [true, false]);
  check('control: a different lead is unaffected', () => prompt('2000000002', '2000000001'), [false, true]);
  check('control: without the chip, times are offered as before', () => prompt('2000000001', ''), [false, true]);
  check('the chip handler records the lead it was pressed on', () =>
    /if \(key === 'no-appt'\) \{\s*try \{ window\._lpNoApptLeadId = String\(\(lastScrapedData && lastScrapedData\.autoLeadId\) \|\| window\._activeLeadId \|\| ''\); \}/.test(src), true);

  console.log(' 2b. v9.7.721 -- the two offers are different things:');
  const g = (offer, cond, veh) => vm.runInContext('_lpImxOfferGuidance', sb)('claimed the website offer "' + offer + '"', cond, veh);
  const PRE = 'Pre-owned and Certified Vehicles under $25,000! An exclusive offer for you!', NEW = '$1,000 OFF MSRP on All New Hondas! Limited Time Savings on All New Inventory';
  check('pre-owned: a price range, not a discount, and "work on finding vehicles that fit", starting with the lead\'s car', () => {
    const t = g(PRE, 'Pre-Owned', '2025 Honda Accord Sedan SE');
    return [/PRICE RANGE for pre-owned and certified vehicles, not a discount on one car/.test(t), /under \$25,000/.test(t),
      /you can work on finding the ones that fit what they want, starting with the 2025 Honda Accord Sedan SE/.test(t), /Do NOT invent a discount/.test(t)]; }, [true, true, true, true]);
  check('new-car offer on a NEW lead vehicle: applies to it, eligibility in person, no invented end date', () => {
    const t = g(NEW, 'New', '2026 Honda Civic Sport');
    return [/discount on NEW vehicles only/.test(t), /applies to new models like the 2026 Honda Civic Sport/.test(t), /do NOT invent an end date/.test(t)]; }, [true, true, true]);
  check('new-car offer on a PRE-OWNED lead vehicle: does NOT apply to it, ask which new model', () => {
    const t = g(NEW, 'Pre-Owned', '2025 Honda Accord Sedan SE');
    return [/is PRE-OWNED, so the offer does NOT apply to it/.test(t), /ask which new one they have in mind/.test(t)]; }, [true, true]);
  check('control: no claimed offer on the lead -> no offer guidance', () => vm.runInContext('_lpImxOfferGuidance', sb)('no inquiry here', 'New', '2026 Honda Civic'), '');
  const imxPrompt = (hasOutbound, offer, src) => {
    vm.runInContext('leadContext = ""; window._lpNoApptLeadId = "";', sb);
    const d = Object.assign(lead('2000000003'), { hasOutbound, convState: hasOutbound ? 'active-follow-up' : 'first-touch', leadSource: src || 'Identitymax',
      context: '[09/24/2026 12:36 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n[CUSTOMER REQUEST FROM INQUIRY] claimed the website offer "' + offer + '"\n',
      condition: 'Pre-Owned' });
    return sb.__lp.buildUserPrompt(d);
  };
  check('the offer guidance reaches the prompt on a first touch', () => /THE OFFER THEY CLAIMED: "Pre-owned and Certified Vehicles under \$25,000/.test(imxPrompt(false, PRE)), true);
  check('...and on a follow-up, framed as how the lead began', () => /HOW THIS LEAD BEGAN \(background for a follow-up[^\n]*\n- THE OFFER THEY CLAIMED/.test(imxPrompt(true, PRE)), true);
  check('control: a non-IdentityMax lead gets no IdentityMax offer guidance', () => /THE OFFER THEY CLAIMED|HOW THIS LEAD BEGAN/.test(imxPrompt(false, PRE, 'Cars.com')), false);

  console.log(' 2c. v9.7.722 -- the pre-owned search link and the first-touch visit:');
  const G = (offer, cond, veh, o) => vm.runInContext('_lpImxOfferGuidance', sb)('claimed the website offer "' + offer + '"', cond, veh, o);
  const LAF = { dealerId: '24399', firstTouch: true }, LINK = 'https://www.communityhondalafayette.com/search/used/?pr=469:25000&tp=used';   // (v9.7.723) was the bit.ly link
  const has = (t) => [t.includes(LINK), /SEND THE SEARCH LINK[^\n]*in BOTH the SMS[^\n]*and the email/.test(t), /OFFER A VISIT \(first reach-out, required\)/.test(t)];
  check('pre-owned, no vehicle picked out: the link in SMS and email, and the visit, asking what they want', () => {
    const t = G(PRE, '', '', LAF); return has(t).concat(/ask what they want in one \(size, features, budget\)/.test(t)); }, [true, true, true, true]);
  check('pre-owned with a vehicle: the link is optional and email-only; the visit names their car', () => {
    const t = G(PRE, 'Used', '2025 Honda Accord Sedan SE', LAF);
    return [/THE SEARCH LINK \(optional here[^\n]*to the EMAIL[^\n]*Keep the SMS on the 2025 Honda Accord Sedan SE/.test(t), /SEND THE SEARCH LINK/.test(t),
      /invite them in to see the 2025 Honda Accord Sedan SE and the others under \$25,000/.test(t)]; }, [true, false, true]);
  check('a year and make alone ("2026 Honda", a Full Line lead) counts as no vehicle picked out', () => has(G(PRE, '', '2026 Honda', LAF)), [true, true, true]);
  check('follow-up: the link is background for if they ask, and no visit line', () => {
    const t = G(PRE, '', '', { dealerId: '24399', firstTouch: false });
    return [/If they ask what else is in that range[^\n]*: (\S+) \(copy it exactly\)/.exec(t)?.[1] === LINK, /SEND THE SEARCH LINK|OFFER A VISIT/.test(t)]; }, [true, false]);
  check('the agent chose no appointment: the visit line is off, the link stays', () => has(G(PRE, '', '', { dealerId: '24399', firstTouch: true, noAppt: true })), [true, true, false]);
  check('control: another store has no link on file -> no link line, the visit still asked', () => has(G(PRE, '', '', { dealerId: '6191', firstTouch: true })), [false, false, true]);
  check('v9.7.723: the link is the full $25,000 search, not the bit.ly short link', () => {
    const t = G(PRE, '', '', LAF); return [t.includes(LINK), /bit\.ly/.test(t), /pr=469:25000&tp=used/.test(t)]; }, [true, false, true]);
  check('control: the new-car offer gets no pre-owned link; on a pre-owned car the visit is for the new models', () => {
    const t = G(NEW, 'Used', '2025 Honda Accord Sedan SE', LAF); return [t.includes(LINK), /invite them in to see the new models/.test(t)]; }, [false, true]);
  const imxP = (sticky) => {
    vm.runInContext('leadContext = ""; window._lpSuppressApptChip = false; window._lpNoApptLeadId = ' + JSON.stringify(sticky || '') + ';', sb);
    return sb.__lp.buildUserPrompt(Object.assign(lead('2000000004'), { vehicle: '', stockNum: '', hasOutbound: false, convState: 'first-touch',
      context: '[09/24/2026 12:36 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n[CUSTOMER REQUEST FROM INQUIRY] claimed the website offer "' + PRE + '"\n' }));
  };
  // (v9.7.889) owner, 11/20: the first reach-out builds engagement and makes no visit ask (it was "definitely offer a visit", 9/24)
  // (v9.7.897) owner, 11/27: the first reach-out makes a light, open visit invitation -- no times, no day
  // (v9.7.904) owner, 12/4: the first reach-out is a warm invite with two times again
  check('buildUserPrompt, Honda Lafayette, no vehicle, first touch: the link reaches the prompt, and the visit uses the appointment times (the warm invite, v9.7.904)', () => { const p = imxP(''); return [p.includes(LINK), /OFFER A VISIT \(first reach-out, required\): [^\n]*without naming times[^\n]*Keep it a light ask/.test(p), /using the appointment times in this prompt/.test(p), /FIRST REACH-OUT \u2014 WARM INVITE WITH TWO TIMES/.test(p)]; }, [true, false, true, true]);
  check('...and "no appointment" pressed on this lead turns the visit off there too', () => { const p = imxP('2000000004'); return [p.includes(LINK), /OFFER A VISIT/.test(p)]; }, [true, false]);
  check('generateAll\'s prompt-input object carries the vehicle\'s condition (v9.7.721 read data.condition and it was never passed)', () => {
    const a = src.indexOf('    var _lpPromptInputData = {'), b = src.indexOf('\n    };\n', a);
    return /\n\s+condition: lastScrapedData \? \(lastScrapedData\.condition \|\| ''\) : '',/.test(src.slice(a, b)); }, true);

  console.log(' 2d. v9.7.724 -- log249: a person already sent the offer, the link and times; day zero, no reply:');
  const SENT = (bodies) => bodies.map((b, i) => ({ title: 'outbound text message', ms: 1790000000000 + i, body: b }));
  const OURS = 'Sent to: (555) 010-0199 Sent by: Agent Name Test, the under-$25,000 pre-owned and certified offer is real. Here is where you can browse the vehicles: https://bit.ly/XXXXXXX Would 9:15 AM or 10:30 AM Friday work?';
  const BOT = 'Sent to: (555) 010-0199 Sent by: Vinessa Virtual Assistant Community Honda Welcome to Community Honda. Reply YES to receive text messages. Reply STOP to cancel.';
  const log249 = (sends, last) => {
    vm.runInContext('leadContext = ""; window._lpSuppressApptChip = false; window._lpNoApptLeadId = "";', sb);
    return sb.__lp.buildUserPrompt(Object.assign(lead('2000000005'), { vehicle: '', stockNum: '', hasOutbound: true, hasCustomerReply: false, convState: 'first-touch',
      outboundSends: SENT(sends), lastOutboundMsg: last, lastSubstantiveOutboundMsg: last,
      context: '[09/24/2026 9:42 PM] [AGENT] Outbound Text Message\n  ' + last + '\n[09/24/2026 9:37 PM] [=== CURRENT LEAD SUBMITTED HERE ===]\n[CUSTOMER REQUEST FROM INQUIRY] claimed the website offer "' + PRE + '"\n' }));
  };
  const shape = (p) => [/IdentityMax lead with PRIOR OUTREACH/.test(p), /SEND THE SEARCH LINK/.test(p), /OFFER A VISIT/.test(p), /HOW THIS LEAD BEGAN[^\n]*do NOT present it again/.test(p)];
  check('our text already went out: follow-up rules, no "send the link", no first-reach-out visit, offer as background only', () => shape(log249([OURS], OURS)), [true, false, false, true]);
  check('...and it says the link already went out, and not to send one again unless they ask', () =>
    /A browse link already went out on this lead\. Do NOT send a link again unless they ask/.test(log249([OURS], OURS)), true);
  check('a follow-up where no link went out yet keeps the "if they ask" line instead', () => {
    const t = 'Sent to: (555) 010-0199 Sent by: Agent Name Test, thanks for claiming the pre-owned offer. What are you shopping for?';
    const p = log249([t], t); return [/A browse link already went out/.test(p), /If they ask what else is in that range/.test(p)]; }, [false, true]);
  check('control: only the store\'s automated assistant has written -> the first human message still gets the link; a light visit invite since v9.7.897', () => shape(log249([BOT], BOT)), [false, true, true, false]);
  check('control: nothing sent yet -> first touch, as in v9.7.722 (a light visit invite, no times, since v9.7.897)', () => { const p = imxP(''); return [/PRIOR OUTREACH/.test(p), /SEND THE SEARCH LINK/.test(p), /OFFER A VISIT/.test(p)]; }, [false, true, true]);

  console.log(' 3. the IdentityMax first-touch rules point at the claimed offer:');
  check('"Lead with THAT offer in its own words, and add no amount, term, model or eligibility it does not state"', () =>
    /THE OFFER THEY CLAIMED is quoted in the inquiry line[^']*Lead with THAT offer in its own words, and add no amount, term, model or eligibility it does not state/.test(src), true);
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
