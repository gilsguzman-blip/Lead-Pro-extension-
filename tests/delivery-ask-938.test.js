#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('delivery-ask-938.test.js');
// (v9.7.938) THE OTHER WAYS PEOPLE ASK ABOUT DELIVERY, AND A PLAIN ANSWER. Honda Lafayette lead 3133250047 (12/22, on 937): "I also wanted
// to ask if the free delivery was still an option for this vehicle, I ask because I'm easily about 8-9 hrs away" matched none of
// LP_SHIP_ASK_RX's shapes, so the 806 transport block never reached the prompt; the out-of-area rule said transport is a late-stage
// topic, and the text that went out read "I'll confirm whether free delivery applies to this Civic". Owner, 12/22: the customer is
// told we do not deliver, that we will coordinate with a carrier they choose, and the carriers we picked out.
// Builds the prompt through the shipped populateFromData and panel payload, and executes _lpShipAsk, _lpShipperPair and
// _lpBuildSmsRefinePrompt. Placeholder data only.
//
// Usage: node tests/delivery-ask-938.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: delivery-ask-938.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const sure = (fn) => { try { return fn(); } catch (e) { return 'THREW: ' + e.message; } };
const H = 3600000, NOW = Date.now();
const fmt = (ms) => { const f = new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
  .formatToParts(new Date(ms)).reduce((o, p) => (o[p.type] = p.value, o), {}); return f.month + '/' + f.day + '/' + f.year + ' ' + f.hour + ':' + f.minute + ' ' + f.dayPeriod.toUpperCase(); };
const E = (ms, tag, title, body) => '[' + fmt(ms) + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
const MARK = (ms) => '[' + fmt(ms) + '] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const ASK = 'Yes please & I also wanted to ask if the free delivery was still an option for this vehicle, I ask because I\u2019m easily about 8-9 hrs away. Yes I was hoping to purchase one before the year ends';
const LEAD = (said, x) => { const T0 = NOW - 6 * H; const h = E(T0 + 4 * H, 'CUSTOMER', 'Inbound Text Message', said)
    + E(T0 + 2 * H, 'AGENT', 'Outbound Text Message', 'By: Agent Name\n  Test, the 2027 Honda Civic Sedan Hybrid Sport Touring is here in Urban Gray Pearl. I can send you a video walkaround of this exact car. Agent') + MARK(T0);
  return Object.assign({ autoLeadId: '3133250047', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Honda Civic Sedan Hybrid Sport Touring',
    condition: 'New', stockNum: 'H0001', dealerId: '24399', store: 'Community Honda Lafayette', leadSource: 'CarGurus', convState: 'active-follow-up', leadAgeDays: 5, hasOutbound: true,
    hasCustomerReply: true, totalNoteCount: 6, phone: '(555) 010-0199', email: 'test@example.com', customerState: 'TX', lastInboundMsg: said, relationshipSignals: { unansweredQuestions: [] },
    history: h, conversationBrief: 'CONVERSATION TRANSCRIPT (newest first):\n---\n' + h + '---' }, x || {}); };
const SHIPPERS = ['uShip', 'Ship That Car', 'Sherpa Auto Transport', 'Montway Auto Transport'];
const RF1 = 'Test, I\u2019ll send you a video of the Civic.\nAgent', RFE = 'Subject: Civic\n\nTest,\n\nI\u2019ll send you a video of the Civic.\n\nAgent Name';

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  const src = fs.readFileSync(f, 'utf8');
  let sb; try { sb = loadPopup(f, { withAuth: true }); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  const viaPanel = (lsd) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(lsd);
    return sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: lsd, context: run('leadContext') })); });
  const asks = (t) => !!sure(() => sb._lpShipAsk(LEAD(t)));
  const block = (p) => (String(p).match(/\ud83d\ude9a THEY ASKED ABOUT GETTING THE CAR TO THEM:[^\n]*/) || [''])[0];

  console.log(' 1. lead 3133250047: "if the free delivery was still an option" is their question, and it is answered:');
  check('the message is read as a delivery question (937 read nothing)', sure(() => sb._lpShipAsk(LEAD(ASK))), ASK.slice(0, 160));
  const pair = sure(() => sb._lpShipperPair(LEAD(ASK)));
  check('...this lead\'s two carriers come from the list', Array.isArray(pair) && pair.length === 2 && pair.every(s => SHIPPERS.includes(s)) && pair[0] !== pair[1], true);
  const p = String(sure(() => viaPanel(LEAD(ASK)))), b = block(p);
  check('...the prompt carries the block, quoting them', /THEY ASKED ABOUT GETTING THE CAR TO THEM: "Yes please & I also wanted to ask if the free delivery/.test(b), true);
  check('...it says we do not deliver, so there is no free delivery, and we coordinate with a carrier they choose',
    /we do not deliver or ship vehicles ourselves, so there is no free delivery from us; we will gladly coordinate the pickup with a transport company they choose/.test(b), true);
  check('...it names this lead\'s two carriers, and no other', [b.indexOf('these two and no others: ' + pair[0] + ' or ' + pair[1] + '.') >= 0,
    SHIPPERS.filter(s => b.indexOf(s) >= 0).length], [true, 2]);
  check('...it forbids "I will check / confirm whether delivery is available or free"', /never write that you will check, confirm, find out or look into whether delivery is available, free or an option/.test(b), true);
  check('...the out-of-area rule points at it and no longer says to put transport off', [/OUT-OF-AREA BUYER/.test(p), /- TRANSPORT: they asked about it -- answer it in this message[^\n]*we do not deliver ourselves/.test(p),
    /TRANSPORT\/SHIPPING IS A LATE-STAGE TOPIC/.test(p), /Do not volunteer that we do not deliver/.test(p)], [true, true, false, false]);
  const rf = String(quiet(() => sure(() => sb._lpBuildSmsRefinePrompt(RF1, RFE, LEAD(ASK)))));
  check('...the text rewrite says the same, with the same two carriers', [/━━━ THEY ASKED ABOUT GETTING THE CAR TO THEM ━━━/.test(rf),
    /we do not deliver or ship vehicles ourselves, so there is no free delivery from us; we will gladly coordinate the pickup with a transport company they choose, and suggest two: /.test(rf),
    rf.indexOf(pair[0] + ' or ' + pair[1]) >= 0, /never that you will check or confirm whether delivery is available or free/.test(rf)], [true, true, true, true]);

  console.log(' 2. the other ways people ask:');
  const YES = ['is delivery an option?', 'do you offer delivery', 'Do y\u2019all offer free shipping', 'can I get it delivered', 'what about shipping?', 'Delivery?', 'Ok great. Shipping?',
    'is shipping included in the price', 'Is delivery still possible?', 'can it be shipped?', 'could the truck be delivered', 'do you guys do delivery', 'how about the delivery',
    'I saw free delivery on the listing', 'Free shipping too?'];
  check('each is read as a delivery question', YES.filter(t => !asks(t)), []);
  check('...and the old shapes still are ("Can you ship it to Ohio?", "do you ship", "Si lo compro podran traerlo hasta Maryland")',
    ['Can you ship it to Ohio?', 'do you ship', 'Si lo compro podran traerlo hasta Maryland'].map(asks), [true, true, true]);
  const pn = String(sure(() => viaPanel(LEAD('is delivery an option?')))), bn = block(pn);
  check('without "free": the block says we do not deliver, with no "free delivery" clause', [/we do not deliver or ship vehicles ourselves; we will gladly coordinate/.test(bn), /no free delivery/.test(bn)], [true, false]);

  console.log(' 3. controls -- not a question about getting the car to them:');
  const NO = ['if you could send me pics', 'I hope you deliver great service', 'I\'ll come pick it up Saturday', 'Can you send 2 application', 'When is my delivery?',
    'Is our delivery still on for Saturday, is that possible?', 'I can take delivery Friday if that\'s possible', 'Is the delivery date still available?', 'Will you have delivery mileage on it?',
    'Do you have the delivery date?', 'Is it still available?', 'I work in delivery, is the price negotiable', 'When will they get it delivered to the dealership?', 'When will it be shipped to the store?'];
  check('none of these is read', NO.filter(asks), []);
  check('...but a real ask beside a car delivered to the store still is', asks('It was delivered to the dealership, but can you ship it to me?'), true);
  check('...our own text about delivery is not their question', !!sure(() => sb._lpShipAsk(LEAD('Sounds good', { history: E(NOW - H, 'AGENT', 'Outbound Text Message', 'Is delivery an option for you? We can help coordinate.') + MARK(NOW - 3 * H) }))), false);
  const pq = String(sure(() => viaPanel(LEAD('Can you send me more pictures?'))));
  check('...and with no question there is no block, and the late-stage rule stands', [/THEY ASKED ABOUT GETTING THE CAR TO THEM/.test(pq), /TRANSPORT\/SHIPPING IS A LATE-STAGE TOPIC/.test(pq)], [false, true]);

  console.log(' 4. a CarGurus deal-builder delivery request:');
  const DB = (said) => LEAD(said, { leadSource: 'CarGurus Digital Deal', context: 'Deal builder: Delivery requested: YES | Credit App: No' });
  const pd = String(sure(() => viaPanel(DB('Thanks'))));
  check('with no question in a message it keeps its timing line', [/DELIVERY REQUESTED — APPROVED PHRASING ONLY/.test(pd), /TIMING: transport is a LATE-STAGE topic/.test(pd)], [true, true]);
  const pa = String(sure(() => viaPanel(DB('is delivery an option?'))));
  check('...and when they also asked, it defers to the answer', [/DELIVERY REQUESTED — APPROVED PHRASING ONLY/.test(pa), /They also asked about it in a message: answer it now/.test(pa), /TIMING: transport is a LATE-STAGE topic/.test(pa)], [true, true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
