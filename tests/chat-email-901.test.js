#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('chat-email-901.test.js');
// (v9.7.901) A CHAT AGENT'S QUESTION IS NOT THE CUSTOMER'S, AND NO EMAIL ADDRESS WE WERE NOT GIVEN. Owner, 12/1, on Toyota Baytown
// lead 3124047773 (Gubagoo chat, log434): "Don't know where the email in the message came from but it's totally made up and out of
// sorts". The chat agent's "Can you please provide your e-mail as well?" was read as the customer's inquiry; the text rewrite then
// opened "my email is <made-up address>". (1) runs the SHIPPED inlineScraper in Chromium on a page of that shape; (2) the arc's open
// question; (3) the render guard; (4) both prompts' rule. Placeholder names and addresses only.
//
// Usage: node tests/chat-email-901.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const { chromium } = require('playwright');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: chat-email-901.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
let id = 570000000;
const note = (dir, when, title, html) => { id++; return '<span id="notes-and-history-item-' + id + '" data-tags="x" data-direction="' + dir
  + '" data-unique-identifier-type="AutoLeadMessageID" data-unique-identifier-value="' + id + '" class="notes-and-history-item list-group-item">'
  + '<div class="notes-and-hsitory-item-date">' + when + '</div><div class="notes-and-hsitory-item-detail"><div class="notes-and-history-item-header">'
  + '<div class="legacy-notes-and-history-title">' + title + '</div></div><div class="notes-and-history-item-content">' + html + '</div></div></span>'; };
const PAGE = (notes) => '<html><body><div>Lead Info<br>Status:\tActive<br>Created:\t12/01/26 10:51a (0d)<br>Source:\tGubagoo Chat</div><div id="notes">' + notes.join('') + '</div></body></html>';
const T = (who, t, text) => who + ' (12/01/26 ' + t + ' am):<br> ' + text + ' <br>';
const CHAT = '<div>By: System</div><div>Click for Lead Info: <a href="https://chat.example.test/l/abc">chat.example.test%2fl%2fabc...</a> <br>Lead Type: chat<br>Department: New Vehicle Sales<br>Visitor Score: 2/10<br>Subject: looking for 2027 Toyota Camry le<br><br>'
  + T('Guest', '10:27:27', 'looking for 2027 Toyota Camry le') + T('Agentname', '10:27:27', 'Hi my name is Agentname. I\'d be happy to help you with that!')
  + T('Agentname', '10:27:27', 'Are there any additional special features or colors you would like?') + T('System', '10:27:28', 'Sales notification sent')
  + T('Guest', '10:28:05', 'dark colors') + T('Agentname', '10:28:05', 'May I have your name?') + T('Guest', '10:28:25', 'Test')
  + T('Agentname', '10:28:38', 'Thanks Test, What\'s the best phone number to contact you on?') + T('Guest', '10:28:56', '555 010-0199')
  + T('Agentname', '10:28:56', 'Can you please provide your e-mail as well?') + T('Guest', '10:29:09', 'buyer@example.com')
  + T('Agentname', '10:29:09', 'What day would you like to come in?')
  + T('Guest', '10:29:49', 'I need numbers first and then I will decide which day to come in due to my work schedule')
  + '<br><br>Referer: www.google.com%2f<br>Total Visits: 1<br>Returning Visitor: No<br>Chats: 1<br>Previous Page Views: <br>1. www.example.test%2f</div>';
const CHAT_Q = CHAT.replace('dark colors', 'can you please provide the out the door price?');
const NOCHAT = '<div>By: System</div><div>Please provide the out the door price on the Camry SE.</div>';

// log434's history as the scraper wrote it (names, phone, address and site replaced), less the misread inquiry line.
const HIST434 = "[12/01/2026 11:00 AM] [NOTE] General Note\n  By: Manager Name [LP: Camry LE is currently out of stock. Pivot transparently without pressure to available Camry SE trims, highlight key SE upgrades, and ask if they want to review SE options or explore incoming LE availability.]\n[12/01/2026 10:55 AM] [NOTE] General Note\n  By: Agent Name no dupes - Test Buyer Cell: (555) 010-0199 buyer@example.com\n[12/01/2026 10:51 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted. The transcript is newest-first. Everything ABOVE this line is the active conversation for THIS lead (today's outreach, replies, calls). Everything BELOW is older history from prior interactions -- use only for background context, not as active conversation. Count attempts, recent messages, and outreach only from above this marker.\n[12/01/2026 10:51 AM] [GUBAGOO CHAT] Chat transcript:\n  [CHAT SUBJECT] looking for 2027 Toyota Camry le\n  [CUSTOMER] looking for 2027 Toyota Camry le\n  [CHAT BOT] Hi my name is Agentname. I'd be happy to help you with that!\n  [CHAT BOT] Are there any additional special features or colors you would like?\n  [CHAT BOT] Sales notification sent\n  [CUSTOMER] dark colors\n  [CHAT BOT] Let me check with my team to confirm availability.\n  [CHAT BOT] May I have your name?\n  [CUSTOMER] Test\n  [CHAT BOT] And your last name too, please?\n  [CUSTOMER] Buyer\n  [CHAT BOT] Thanks Test, What's the best phone number to contact you on?\n  [CUSTOMER] 555 010-0199\n  [CHAT BOT] Can you please provide your e-mail as well?\n  [CHAT BOT] Thanks Test! This week our sales department is open Mon-Sat: 9:00am - 8:00pm\n  [CHAT BOT] What day would you like to come in?\n  [CHAT BOT] Quick Replies: Today, Tomorrow, Thu Dec 3, Fri Dec 4, Sat Dec 5, Mon Dec 7, Tue Dec 8, Wed Dec 9\n  [CUSTOMER] I need numbers first and then I will decide which day to come in due to my work schedule\n  [CHAT BOT] I understand???you need pricing before choosing a day around your work schedule. I don???t have pricing available for your requested vehicle, so I???ll have our sales team follow up regarding pricing and availability. Is there anything else I can help you with?\n  [CHAT BOT] Just checking if you are still there. I'll be here if you need help. Referer: www.google.com%2f\nTotal Visits: 1\nReturning Visitor: No\nChats: 1\nPrevious Page Views:\n1. www.example.test%2f\n2. www.example.test%2fsearch/new-toyota/?tp=new\n3. www.example.test%2fauto/new-2027-toyota-corolla-se/127301328/\n4. www.example.test%2fsearch/new-toyota/?tp=new\n5. www.example.test%2fsearch/new-toyota/?q=toyota+Camry+le+2027&tp=new\n6. www.example.test%2fsearch/\n7. www.example.test%2fsearch/new-toyota/?tp=new\n8. www.example.test%2fsearch/new-toyota/?mk=63&tp=new\n9. www.example.test%2fsearch/new-toyota-camry/?md=300&mk=63&tp=new\n10. www.example.test%2fsearch/new-2027-toyota-camry/?md=300&mk=63&tp=new&yr=2027\n11. www.example.test%2fauto/new-2027-toyota-camry-se/127334967/\n12. www.example.test%2fsearch/new-2027-toyota-camry/?md=300&mk=63&tp=new&yr=2027";
const MARK = '[12/01/2026 10:51 AM] [=== CURRENT LEAD SUBMITTED HERE ===]\n  This is when the current inquiry was submitted.\n';
const LEAD = (h, x) => Object.assign({ name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Toyota Camry SE', condition: 'New', dealerId: '6189',
  store: 'Community Toyota Baytown', leadSource: 'Gubagoo Chat', convState: 'first-touch', leadAgeDays: 0, hasOutbound: false, hasCustomerReply: false, totalNoteCount: 3, phone: '(555) 010-0199',
  email: 'buyer@example.com', customerZip: '12345', relationshipSignals: { unansweredQuestions: [] }, conversationBrief: 'CONVERSATION TRANSCRIPT (newest first — read the full thread before responding):\n---\n' + h + '\n---\n', history: h, context: '', autoLeadId: 'TEST901', outboundSends: [] }, x || {});
const SMS = 'Test, my email is agent.name@communitytoyotabaytown.example. The Camry LE is out of stock right now, but we have Camry SE options here. Would you like to come take a look?\n\nAgent Name\nCommunity Toyota Baytown';

(async () => {
  const br = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined }).catch(() => chromium.launch());
  for (const f of BUILDS) {
    console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
    let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
    const run = (e) => { try { return vm.runInContext(e, sb); } catch (x) { return undefined; } };
    const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; const out = []; sb.console.log = (...a) => out.push(a.join(' ')); sb.console.warn = (...a) => out.push(a.join(' ')); try { return [g(), out]; } finally { sb.console.log = ol; sb.console.warn = ow; } };

    console.log(' 1. a chat agent\'s question is not the customer\'s inquiry (shipped scraper):');
    const sa = src.indexOf('  function inlineScraper() {'), sbx = src.indexOf('  } // end inlineScraper', sa);
    const scraper = src.slice(sa, sbx + 3);
    const scrape = async (html) => {
      const ctx = await br.newContext({ timezoneId: 'America/Chicago' }); const page = await ctx.newPage();
      await page.route('**/*', r => /\/CarDashboard\/lead$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE([note('Inbound', '12/01/2026 10:51 AM', 'Lead received', html)]) }) : r.abort());
      await page.clock.install({ time: new Date('2026-12-01T11:00:00-06:00').getTime() });
      await page.goto('https://crm.example.test/CarDashboard/lead', { waitUntil: 'domcontentloaded' });
      let res; try { res = await page.evaluate('(async()=>{' + scraper + '\n; return await inlineScraper();})()'); } catch (e) { res = { err: e.message }; }
      await ctx.close(); return res || {};
    };
    const s1 = await scrape(CHAT);
    const inq = (s) => (String(s.conversationBrief || '').match(/\[CUSTOMER REQUEST FROM INQUIRY\] ([^\n]*)/) || [])[1] || '';
    check('lead 3124047773\'s shape: the agent\'s "please provide your e-mail" is not their inquiry, nor their last message', () =>
      [/e-mail/i.test(inq(s1)), /e-mail/i.test(String(s1.lastInboundMsg || '')), s1.err || ''], [false, false, '']);
    const s2 = await scrape(CHAT_Q);
    check('control: the GUEST\'s own "can you please provide the out the door price?" still is', () => /out the door price/.test(inq(s2)), true);
    const s3 = await scrape(NOCHAT);
    check('control: a note that is not a chat reads as before', () => inq(s3), 'Please provide the out the door price on the Camry SE.');

    console.log(' 2. the arc: a chat transcript is not one customer message:');
    const prompt = (h, x) => quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpAddApptLeadId = "";'); sb.__L = LEAD(h, x); run('lastScrapedData = globalThis.__L;'); sb.populateFromData(LEAD(h, x));
      return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: LEAD(h, x), context: String(run('leadContext') || '') }))); })[0];
    const p1 = prompt(HIST434);
    check('the bot\'s questions never become an OPEN QUESTION FROM CUSTOMER', () => /OPEN QUESTION FROM CUSTOMER[^\n]*\n\s*"[^\n]*(?:CHAT BOT|provide your e-mail)/.test(p1), false);
    check('the customer\'s own chat words still reach the prompt', () => /\[CUSTOMER\] I need numbers first and then I will decide/.test(p1), true);

    console.log(' 3. no email address we were not given (render guard):');
    const G = run('_lpEmailGuard') || (() => { throw new Error('_lpEmailGuard is not in this build'); });
    const PR = 'Customer Phone: (555) 010-0199\nCustomer Email: buyer@example.com (already on file. Do NOT ask)';
    let g1 = '', l1 = []; try { [g1, l1] = quiet(() => G(SMS, 'sms', PR)); } catch (e) { g1 = 'THREW ' + e.message; }
    check('log434\'s opener: the sentence with the made-up address goes, the rest stays', () => [/@/.test(g1), /^Test, my email/.test(g1), /The Camry LE is out of stock right now/.test(g1), /Agent Name\nCommunity Toyota Baytown$/.test(g1)], [false, false, true, true]);
    check('...logged as [LP EMAIL GUARD DIAG], the address masked', () => l1.some(x => /\[LP EMAIL GUARD DIAG\] sms: removed/.test(x) && !/agent\.name@/.test(x)), true);
    check('control: the customer\'s own address (in the prompt) is kept', () => G('Test, I will send it to buyer@example.com today. Does that work?', 'sms', PR), 'Test, I will send it to buyer@example.com today. Does that work?');
    check('control: a draft with no address is returned as is', () => G(SMS.replace(/my email is \S+ /, ''), 'email', PR), SMS.replace(/my email is \S+ /, ''));
    check('nothing left: kept as written (never an empty draft)', () => quiet(() => G('My email is a.b@x.example.', 'sms', PR))[0], 'My email is a.b@x.example.');
    check('the render pipeline runs it last, on both the text and the email (outside the existing chain)', () => [/const smsText   = enforceSmsSig\(_lpEmailGuard\(_correctOurPhone\([^\n]*_canonAgentPhone\), 'sms'\)\);/.test(src), /const emailText = enforceEmailPhone\(_lpEmailGuard\(_correctOurPhone\([^\n]*_canonAgentPhone\), 'email'\), _emailStoreFallback\);/.test(src)], [true, true]);

    console.log(' 4. both prompts say so:');
    const sys = String(run('buildSystemPrompt')('default') || '');
    sb.__L = LEAD(HIST434); run('lastScrapedData = globalThis.__L;');
    const ref = String(quiet(() => run('_lpBuildSmsRefinePrompt')('Test, the Camry SE is here.', 'Hi Test,\n\nThe Camry SE is here.\n\nAgent Name', LEAD(HIST434)))[0] || '');
    check('main system prompt: never an email address not in the prompt word for word; offer the address on file', () => /EMAIL ADDRESSES: never write an email address unless it appears in this prompt, word for word\.[^\n]*never make one up\.[^\n]*address on file/.test(sys), true);
    check('text rewrite (its user turn; the system prompt stays under a tenth of the brief): the same rule', () => /NO MADE-UP EMAIL ADDRESS: never write an email address that is not in front of you, word for word\.[^\n]*address on file/.test(ref), true);
  }
  await br.close();
  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
