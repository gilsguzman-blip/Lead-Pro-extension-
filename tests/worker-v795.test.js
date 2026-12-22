#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('worker-v795.test.js');
/**
 * worker-v795.test.js — proxy v7.95: GET /gubagoo reads a Gubagoo lead page (https://dealer.gubagoo.com/l/<token>, no login) and
 * answers what the shopper did in Click & Go -- never the page. Honda Lafayette lead 3130511313 (12/15): the VinSolutions note said
 * "Lead Type: Gubagoo Dynamic Credit App" and nothing more; the drafts said the credit application was in; the owner opened the link
 * and nothing had been filled out -- the page has no "Deal notes" block. Runs the SHIPPED handler with fetch stubbed to serve
 * placeholder pages. [new] fails on v7.94 (no route). Placeholder data only.
 *
 *   usage: worker-v795.test.js <cloudflare-worker.js>
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const GP = require('./helpers/gubagoo-page.js');
const PROXY = process.argv[2];
if (!PROXY) { console.error('usage: worker-v795.test.js <cloudflare-worker.js>'); process.exit(2); }
const src = fs.readFileSync(PROXY, 'utf8');
let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function load(serve) {
  const asked = [], logs = [];
  const box = { console: { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) }, Response, Request, Headers, URL, URLSearchParams,
    TextEncoder, TextDecoder, Intl, AbortController, Promise, Date, Math, JSON, String, Number, Object, Array, RegExp, Error, Set, Map, crypto, setTimeout, clearTimeout,
    caches: { default: { match: () => Promise.resolve(undefined), put: () => Promise.resolve() } } };
  box.fetch = (url, o) => { asked.push({ url: String(url), redirect: o && o.redirect }); return Promise.resolve(serve(String(url))); };
  box.globalThis = box; vm.createContext(box);
  vm.runInContext(src.replace(/^export default\s*\{/m, 'globalThis.__WORKER = {'), box);
  return { box, asked, logs };
}
const html = (body, status) => new Response(body, { status: status || 200, headers: { 'content-type': 'text/html' } });
const ask = async (w, u) => {
  const r = await w.box.__WORKER.fetch(new Request('https://proxy.example.test/gubagoo?u=' + encodeURIComponent(u)), {}, { waitUntil() {} });
  let j = null; try { j = await r.json(); } catch (e) {}
  return { status: r.status, j };
};
(async function () {
  console.log('\n' + path.relative(process.cwd(), PROXY) + ' — proxy v7.95');

  const empty = load(() => html(GP.page({ type: 'Other' })));
  const e = await ask(empty, GP.URL);
  check('[new] lead 3130511313\'s page (no Deal notes): read, and every step is false', e.j,
    { ok: true, leadType: 'Other', dealNotes: false, creditApp: null, payment: false, trade: false, completed: false, droppedOff: false, sections: ['Clickpath'] });
  check('[new] fetched once, the link as given, with redirects refused', empty.asked.map(a => [a.url, a.redirect]), [[GP.URL, 'manual']]);

  const deal = load(() => html(GP.page({ type: 'Virtual Retailing', deal: GP.VR_DEAL })));
  const d = await ask(deal, GP.URL);
  check('[new] a Virtual Retailing deal: payment built, trade entered, stopped early, credit app not started',
    d.j && [d.j.leadType, d.j.dealNotes, d.j.creditApp, d.j.payment, d.j.trade, d.j.droppedOff, d.j.completed], ['Virtual Retailing', true, 'not_started', true, true, true, false]);
  check('[new] the section headings come back, and only them', d.j && d.j.sections, ['Deal notes', 'Vehicle of interest', 'Clickpath']);
  const body = JSON.stringify(d.j || {});
  check('[new] nothing of the page leaves: no name, town, phone, email, figure, VIN, stock or link', [!!(d.j && d.j.ok), ['Test Buyer', 'Test Town', '12345', '555', 'test@example.com', '$', '512', 'TESTVIN', 'K0001', 'http', '<'].filter(x => body.indexOf(x) >= 0)], [true, []]);
  check('[new] and nothing is logged, though the page was read', [deal.asked.length, deal.logs.filter(l => /gubagoo|Test Buyer|TESTtoken/i.test(l))], [1, []]);

  const st = async (line) => (await ask(load(() => html(GP.page({ type: 'Virtual Retailing', deal: ['Customer is online', line] }))), GP.URL)).j.creditApp;
  check('[new] the credit application line: Submitted / Completed / Started / In Progress / Not Started / No / something else',
    [await st('Credit App: Submitted'), await st('Credit App: Completed'), await st('Credit App: Started'), await st('Credit App: In Progress'), await st('Credit App: Not Started'), await st('Credit App: No'), await st('Credit App: Pending review')],
    ['submitted', 'submitted', 'started', 'started', 'not_started', 'not_started', 'unrecognized']);
  check('[new] "Customer completed VR deal" is a completed deal; "No Payment selected" is no payment', await (async () => {
    const r = (await ask(load(() => html(GP.page({ type: 'Virtual Retailing', deal: ['Customer completed VR deal', 'No Payment selected', 'Payment: $0'] }))), GP.URL)).j;
    return [r.completed, r.payment, r.creditApp];
  })(), [true, false, null]);

  const notLead = load(() => html('<html><head><title>Link expired</title></head><body>Gubagoo. This link has expired.</body></html>'));
  check('[new] a page that is not a lead notice (an expired link) is ok:false -- never read as "no steps"', (await ask(notLead, GP.URL)).j, { ok: false, error: 'not a lead page' });
  const redir = load(() => new Response('', { status: 302, headers: { location: 'https://elsewhere.example.test/' } }));
  check('[new] a redirect is not followed: ok false with its status', (await ask(redir, GP.URL)).j, { ok: false, status: 302 });
  const down = load(() => { throw new Error('network'); });
  check('[new] a failed fetch: ok false', (await ask(down, GP.URL)).j, { ok: false, error: 'fetch failed' });

  const none = load(() => { throw new Error('should not fetch'); });
  const refused = [];
  for (const u of ['http://dealer.gubagoo.com/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==', 'https://app.gubagoo.com/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==',
    'https://dealer.gubagoo.com.example.test/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==', 'https://dealer.gubagoo.com/admin/', 'https://dealer.gubagoo.com/l/short',
    'https://dealer.gubagoo.com/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==?x=1', 'https://dealer.gubagoo.com:8443/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==',
    'https://user:pw@dealer.gubagoo.com/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==', 'not a url']) refused.push((await ask(none, u)).status);
  check('[new] refused without a fetch: http, another host, a look-alike host, another path, a short token, a query, a port, credentials, junk',
    [refused, none.asked.length], [[400, 400, 400, 400, 400, 400, 400, 400, 400], 0]);

  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
