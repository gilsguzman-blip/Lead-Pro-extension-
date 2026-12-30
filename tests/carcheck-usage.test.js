#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('carcheck-usage.test.js');
/**
 * carcheck-usage.test.js — proxy v7.96 /ccusage and Car Check v2.10's usage counter.
 * Owner, 12/30: "build the usage counter without names with the dashboard to view the usage".
 * Runs the worker with a fake KV: a session summary is cleaned to a fixed list of fields (a name, a search's text or a
 * stock number never survives), stored as metadata, and added up by /ccusage/report, which needs a director key.
 * Usage: carcheck-usage.test.js <cloudflare-worker.js> [carcheck/index.html] [carcheck/usage.html]
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const PROXY = process.argv[2], CC = process.argv[3] || 'carcheck/index.html', PAGE = process.argv[4] || 'carcheck/usage.html';
if (!PROXY) { console.error('usage: carcheck-usage.test.js <cloudflare-worker.js> [carcheck/index.html] [carcheck/usage.html]'); process.exit(2); }
const src = fs.readFileSync(PROXY, 'utf8');
let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
function fakeKV() {
  const m = new Map();
  return { m,
    get: async k => (m.has(k) ? m.get(k).v : null),
    put: async (k, v, o) => { m.set(k, { v, md: o && o.metadata, ttl: o && o.expirationTtl }); },
    list: async ({ prefix, limit }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).sort().slice(0, limit || 1000).map(k => ({ name: k, metadata: m.get(k).md })), list_complete: true }),
  };
}
function load() {
  const box = { console: { log() {}, warn() {}, error() {} }, Response, Request, Headers, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, AbortController, Promise, Date, Math, JSON,
    String, Number, Object, Array, RegExp, Error, Set, Map, crypto, setTimeout, clearTimeout, caches: { default: { match: () => Promise.resolve(undefined), put: () => Promise.resolve() } }, fetch: () => Promise.reject(new Error('no network')) };
  box.globalThis = box; vm.createContext(box);
  vm.runInContext(src.replace(/^export default\s*\{/m, 'globalThis.__WORKER = {'), box);
  return box.__WORKER;
}
(async function () {
  console.log('\n' + path.relative(process.cwd(), PROXY) + ' — Car Check usage (proxy v7.96)');
  const W = load(), KV = fakeKV(), env = { LEADPRO_REGISTRY: KV, DIRECTOR_KEYS: 'LP-DIRTEST1' };
  const post = async body => { const r = await W.fetch(new Request('https://p.test/ccusage', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'text/plain' } }), env, { waitUntil() {} }); return { status: r.status, j: await r.json().catch(() => null) }; };
  const report = async (q, key) => { const r = await W.fetch(new Request('https://p.test/ccusage/report' + q, { headers: key ? { 'X-LP-Key': key } : {} }), env, { waitUntil() {} }); return { status: r.status, j: await r.json().catch(() => null) }; };

  const a = await post({ did: 'abcdefgh12345678', p: 'phone', v: '2.10', o: 1, s: 3, l: 2, m: 1, f: 4, a: { available: 1, transit: 1, bogus: 9 }, st: { 6189: 4, 99999: 2 }, name: 'Pat Agent', q: 'TB088544', vin: '5FNYG1H8XTB088544' });
  check('a session summary is kept', [a.status, a.j], [200, { ok: true, kept: true }]);
  const rows = [...KV.m.entries()];
  check('stored under ccu:<Central day>:, empty value, 400-day TTL', [rows.length, /^ccu:\d{4}-\d{2}-\d{2}:[a-z0-9]+$/.test(rows[0][0]), rows[0][1].v, rows[0][1].ttl], [1, true, '', 400 * 24 * 3600]);
  const md = rows[0][1].md;
  check('only the fixed fields survive: no name, search text, stock or VIN; unknown answers and stores dropped', Object.keys(md).sort(), ['a', 'd', 'f', 'h', 'l', 'm', 'o', 'p', 's', 'st', 'v']);
  check('counts and answers as sent', [md.o, md.s, md.l, md.m, md.f, md.a, md.st, md.p, md.v], [1, 3, 2, 1, 4, { available: 1, transit: 1 }, { 6189: 4 }, 'phone', '2.10']);
  check('the stored summary holds nothing typed', /Pat|TB088544|5FNYG/.test(JSON.stringify(md)), false);
  check('a bad device id is not kept', (await post({ did: 'Pat Agent', o: 1 })).j, { ok: true, kept: false });
  check('a summary with nothing counted is not kept', (await post({ did: 'abcdefgh12345678', o: 0 })).j, { ok: true, kept: false });
  check('counts are capped at 500', (await post({ did: 'zzzzzzzz12345678', s: 99999 }), [...KV.m.values()].map(x => x.md.s).sort((x, y) => y - x)[0]), 500);
  check('bad JSON is a 400; an oversized body a 413', [(await post('{nope')).status, (await post('x'.repeat(3000))).status], [400, 413]);
  await post({ did: 'abcdefgh12345678', p: 'computer', v: '2.10', o: 0, s: 1, st: { all: 1 } });

  check('the report needs a director key', [(await report('?days=7')).status, (await report('?days=7', 'LP-WRONG00')).status], [403, 403]);
  const r = await report('?days=7', 'LP-DIRTEST1');
  const t = r.j && r.j.totals;
  check('report adds up: devices, sessions and every count', t && [t.devices, t.sessions, t.o, t.s, t.l, t.m, t.f], [2, 3, 1, 504, 2, 1, 4]);
  check('report: answers, stores, phone vs computer, versions', t && [t.a, t.st, t.p, t.v], [{ available: 1, transit: 1 }, { 6189: 4, all: 1 }, { phone: 1, computer: 2 }, { '2.10': 2 }]);
  check('report: 7 days, oldest first, today last with today\'s sessions', r.j && [r.j.days, r.j.perDay.length, r.j.perDay[6].day === r.j.through, r.j.perDay[6].sessions, r.j.perDay[0].sessions], [7, 7, true, 3, 0]);
  check('days is held to 1-90', [(await report('?days=500', 'LP-DIRTEST1')).j.days, (await report('?days=0', 'LP-DIRTEST1')).j.days], [90, 30]);

  // Car Check v2.10 and the usage page
  const cc = fs.readFileSync(CC, 'utf8'), pg = fs.readFileSync(PAGE, 'utf8');
  check('Car Check sends one summary when the page is hidden or closed, by beacon, as text/plain (no preflight)',
    [/document\.addEventListener\('visibilitychange', \(\) => \{ if \(document\.hidden\) sendUsage\(\); \}\)/.test(cc), /window\.addEventListener\('pagehide', sendUsage\)/.test(cc), /navigator\.sendBeacon\(USAGE_URL, new Blob\(\[body\], \{ type: 'text\/plain' \}\)\)/.test(cc)], [true, true, true]);
  check('Car Check counts a search once the typing stops, and a lookup with its answer',
    [/usageT = setTimeout\(countSearch, 1500\)/.test(cc), /noteShown\('lookup', st === 'available' && one\._inTransit && !one\._gone \? 'transit' : st\)/.test(cc), /noteShown\('lookup', 'none'\)/.test(cc)], [true, true, true]);
  check('Car Check never sends the query: the body is the device id, phone or computer, version and the counts', /JSON\.stringify\(Object\.assign\(\{ did: usageDid\(\), p: phone \? 'phone' : 'computer', v: CC_VERSION \}, u\)\)/.test(cc), true);
  check('usage page reads the report with the director key, kept in the browser only', [/ccusage\/report/.test(pg), /'X-LP-Key': k/.test(pg), /const KEY_STORE = 'lp_director_key'/.test(pg), /LP-[A-Z0-9]{8}/.test(pg)], [true, true, true, false]);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
