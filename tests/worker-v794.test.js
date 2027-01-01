#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('worker-v794.test.js');

/**
 * worker-v794.test.js — proxy v7.94 (Gil, 12/13: "Build v7.94 with gpt-5.4-mini"). OpenAI shuts gpt-4.1-mini down on
 * 1/14/2027, and it was both the emergency tier and the phone-ask classifier. Both move to gpt-5.4-mini. It is a reasoning
 * model, so the emergency row pins fixedEffort 'none' (whatever the caller asked for) and the classifier sends
 * reasoning_effort 'none' in place of temperature 0. Runs the SHIPPED fetch handler with the model API stubbed per call and
 * a virtual clock (the worker-v787 harness), and the shipped classifyPhoneAsk (the worker-v789 harness).
 * [new] fails on v7.93; [control] passes on both. Placeholder data only.
 *
 *   usage: worker-v794.test.js <cloudflare-worker.js>
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const PROXY = process.argv[2];
if (!PROXY) { console.error('usage: worker-v794.test.js <cloudflare-worker.js>'); process.exit(2); }
const src = fs.readFileSync(PROXY, 'utf8');

let pass = 0, fail = 0;
function check(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}

const SENTINEL = '⟦LP_CACHE_BREAKPOINT⟧';
const SYS = 'You are a BDC agent. '.repeat(300) + SENTINEL + '\nPERSONA: agent at the store.\n';
const USER = 'Lead context. '.repeat(400);
const GOOD = JSON.stringify({
  sms: 'Thanks for reaching out on the Accord. It is here and available to see, and I can have everything ready for you when you arrive so the visit is quick.',
  subject: 'Your Accord',
  email: 'Subject: Your Accord\n\nHi there,\n\nThe Accord is here and ready for you to see whenever works. I can have everything staged so the visit is quick.\n\nAgent',
  voicemail: 'Hi, Agent at the store about the Accord. It is here and ready whenever you are.' });
const USAGE = { prompt_tokens: 12000, completion_tokens: 300, prompt_tokens_details: { cached_tokens: 7000, cache_write_tokens: 0 } };
const FAST500 = { status: 500, error: { message: 'server had an error' } };

function makeKV() {
  const store = new Map(), puts = [];
  return { store, puts,
    put: (k, v, o) => { puts.push({ k, v, o }); store.set(k, v); return Promise.resolve(); },
    get: (k) => Promise.resolve(store.has(k) ? store.get(k) : null),
    list: () => Promise.resolve({ keys: [], list_complete: true }) };
}

// script: one entry per model call, in order. 'ok' | { status, error }
function run(script, effort) {
  let vnow = 1765600000000;
  const timers = [], calls = [], logs = [];
  class VDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(vnow); }
    static now() { return vnow; }
  }
  const box = {
    console: { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) },
    Response, Request, Headers, URL, URLSearchParams, TextEncoder, TextDecoder, Intl,
    AbortController, Promise, Date: VDate, Math, JSON, String, Number, Object, Array, RegExp, Error, Set, Map, crypto,
    setTimeout: (fn, ms) => { const t = { fn, ms, cleared: false }; timers.push(t); return t; },
    clearTimeout: (t) => { if (t) t.cleared = true; },
    caches: { default: { match: () => Promise.resolve(undefined), put: () => Promise.resolve() } },
  };
  box.fetch = (url, o) => {
    const payload = o && o.body ? JSON.parse(o.body) : null;
    const step = script[calls.length] || 'ok';
    calls.push({ model: payload && payload.model, payload });
    const reply = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
    if (step && step.status) { vnow += 120; return Promise.resolve(reply(step.status, { error: step.error })); }
    vnow += 4000;
    return Promise.resolve(reply(200, { choices: [{ message: { content: GOOD }, finish_reason: 'stop' }], usage: USAGE }));
  };
  box.globalThis = box; box.self = box;
  vm.createContext(box);
  vm.runInContext(src.replace(/^export default\s*\{/m, 'globalThis.__WORKER = {'), box);
  const kv = makeKV(), waits = [];
  const ctx = { waitUntil: (p) => { waits.push(p); if (p && p.catch) p.catch(() => {}); }, passThroughOnException: () => {} };
  const env = { LEADPRO_LICENSES: kv, OPENAI_API_KEY: 'sk-test', REQUIRE_LICENSE: 'false' };
  const req = new Request('https://p.test/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYS }] },
      contents: [{ role: 'user', parts: [{ text: USER }] }],
      generationConfig: Object.assign({ temperature: 0.5, maxOutputTokens: 2500, topP: 0.9, responseMimeType: 'application/json' }, effort ? { reasoningEffort: effort } : {}),
    }) });
  return box.__WORKER.fetch(req, env, ctx).then(async (res) => {
    await Promise.all(waits.map(p => Promise.resolve(p).catch(() => {})));
    const out = await res.json();
    const c = out && out.candidates && out.candidates[0];
    return { calls, logs, kv, tier: res.headers.get('X-Tier'), fallback: !!(c && c._fallback) };
  });
}
const models = r => r.calls.map(c => c.model);
const perfRow = r => { const p = r.kv.puts.find(x => /^perf:/.test(x.k)); return p ? JSON.parse(p.v) : null; };
const sys0 = p => p.messages[0].content;

function loadClassifier(handler) {
  const bodies = [];
  const box = { console: { log() {}, warn() {}, error() {} }, Response, Request, Headers, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, AbortController, Promise, Date, Math, JSON,
    String, Number, Object, Array, RegExp, Error, Set, Map, crypto, setTimeout, clearTimeout, caches: { default: { match: () => Promise.resolve(undefined), put: () => Promise.resolve() } } };
  box.fetch = (url, o) => { const p = o && o.body ? JSON.parse(o.body) : {}; bodies.push(p); return Promise.resolve(handler(p)); };
  box.globalThis = box; vm.createContext(box);
  vm.runInContext(src.replace(/^export default\s*\{/m, 'globalThis.__WORKER = {'), box);
  return { box, bodies };
}
const answer = (text) => new Response(JSON.stringify({ choices: [{ message: { content: text }, finish_reason: 'stop' }] }), { status: 200 });
// The account after 1/14/2027: gpt-4.1-mini answers 404, gpt-5.4-mini answers.
const after114 = (text) => (p) => p.model === 'gpt-4.1-mini'
  ? new Response(JSON.stringify({ error: { message: 'The model `gpt-4.1-mini` does not exist', code: 'model_not_found' } }), { status: 404 })
  : answer(text);

(async function () {
  console.log('\n' + path.relative(process.cwd(), PROXY) + ' — proxy v7.94');

  console.log('\n1. the emergency tier (primary 429, fallback 500, emergency answers):');
  {
    const r = await run([{ status: 429, error: { message: 'Rate limit reached for requests' } }, FAST500, 'ok']);
    check('[new] the tiers are gpt-6-luna -> gpt-5.6-luna -> gpt-5.4-mini', models(r), ['gpt-6-luna', 'gpt-5.6-luna', 'gpt-5.4-mini']);
    const p = (r.calls[2] || {}).payload || {};
    check('[new] gpt-5.4-mini is sent reasoning "none", verbosity low, no temperature, 3500 tokens',
      [p.reasoning_effort || null, p.verbosity || null, ('temperature' in p) ? p.temperature : '(absent)', p.max_completion_tokens], ['none', 'low', '(absent)', 3500]);
    check('[control] ...as JSON, with prompt_cache_retention, no prompt_cache_options, and a plain system string with the sentinel stripped',
      [p.response_format && p.response_format.type, p.prompt_cache_retention || null, 'prompt_cache_options' in p,
       typeof (p.messages && sys0(p)), JSON.stringify(p.messages || '').indexOf('LP_CACHE_BREAKPOINT') > -1],
      ['json_object', '24h', false, 'string', false]);
    check('[control] its draft is served, not the safe fallback', [r.tier, r.fallback], ['emergency', false]);
    const row = perfRow(r);
    check('[new] the perf: row is the emergency tier\'s, on gpt-5.4-mini at effort "none"', row && [row.tier, row.model, row.effort], ['emergency', 'gpt-5.4-mini', 'none']);
    check('[new] the worker log says the effort was pinned by the tier', r.logs.some(l => /\[EFFORT\] emergency gpt-5\.4-mini: requested ".*" → "none" \(tier fixedEffort, v7\.94\)/.test(l)), true);
  }

  console.log('\n2. "none" whatever the caller asked for:');
  for (const eff of ['high', 'medium', 'low', 'none']) {
    const r = await run([FAST500, FAST500, 'ok'], eff);
    const p = (r.calls[2] || {}).payload || {};
    check('[new] reasoningEffort "' + eff + '" -> the emergency tier is sent "none"', [p.model, p.reasoning_effort || null], ['gpt-5.4-mini', 'none']);
  }
  {
    const r = await run([FAST500, FAST500, 'ok'], 'high');
    check('[control] a regen\'s "high" still reaches the primary only; the fallback stays at "low" (v7.63)',
      r.calls.slice(0, 2).map(c => c.payload.reasoning_effort || null), ['high', 'low']);
  }

  console.log('\n3. the primary and the fallback are unchanged:');
  {
    const r = await run([FAST500, FAST500, 'ok']);
    const a = r.calls[0].payload, b = r.calls[1].payload;
    check('[control] a full draft with no effort: primary gpt-6-luna "none" (draftEffort), fallback gpt-5.6-luna "low"',
      [[a.model, a.reasoning_effort], [b.model, b.reasoning_effort]], [['gpt-6-luna', 'none'], ['gpt-5.6-luna', 'low']]);
    check('[control] both keep their cache breakpoint and prompt_cache_options, and no temperature',
      [a, b].map(p => [Array.isArray(sys0(p)) && sys0(p).some(x => x.prompt_cache_breakpoint), !!p.prompt_cache_options, 'temperature' in p]),
      [[true, true, false], [true, true, false]]);
    const r1 = await run(['ok']);
    check('[control] a request the primary answers makes one call', [models(r1), r1.tier], [['gpt-6-luna'], 'primary']);
  }

  console.log('\n4. the phone-ask classifier:');
  {
    const yes = loadClassifier(after114('YES'));
    const r = await yes.box.classifyPhoneAsk('Test, what is the best number to reach you?', 'Bearer test');
    check('[new] it asks gpt-5.4-mini and a phone ask is still a "yes" once gpt-4.1-mini answers 404', [r.state, yes.bodies[0] && yes.bodies[0].model], ['yes', 'gpt-5.4-mini']);
    const p = yes.bodies[0] || {};
    check('[new] the call shape: reasoning_effort "none", no temperature, 16 completion tokens',
      [p.reasoning_effort || null, ('temperature' in p) ? p.temperature : '(absent)', p.max_completion_tokens], ['none', '(absent)', 16]);
    check('[control] same prompt and cache fields: one user message naming the binary classifier, prompt_cache_retention, no verbosity',
      [(p.messages || []).length, /binary classifier/.test(JSON.stringify(p.messages || '')), typeof p.prompt_cache_retention, 'verbosity' in p], [1, true, 'string', false]);
    const no = loadClassifier(after114('NO'));
    check('[new] a draft that does not ask is a "no", not a failure', (await no.box.classifyPhoneAsk('Test, the Civic is here. Want to see it Saturday?', 'Bearer test')).state, 'no');
    const gone = loadClassifier(() => new Response(JSON.stringify({ error: { message: 'not found' } }), { status: 404 }));
    check('[control] a model the account cannot use is still "failed" with its status, never a quiet "no" (v7.77)',
      await gone.box.classifyPhoneAsk('Test, what is the best number to reach you?', 'Bearer test'), { state: 'failed', status: 404 });
  }

  console.log('\n5. the effort table:');
  {
    const box = { console: { log() {}, warn() {}, error() {} }, Response, Request, Headers, URL, URLSearchParams, TextEncoder, TextDecoder, Intl,
      AbortController, Promise, Date, Math, JSON, String, Number, Object, Array, RegExp, Error, Set, Map, crypto, setTimeout, clearTimeout,
      caches: { default: { match: () => Promise.resolve(undefined), put: () => Promise.resolve() } } };
    box.globalThis = box; vm.createContext(box);
    vm.runInContext(src.replace(/^export default\s*\{/m, 'globalThis.__WORKER = {'), box);
    const T = vm.runInContext('TIER_EFFORTS', box), C = vm.runInContext('MODEL_CASCADE', box);
    check('[new] gpt-5.4-mini takes "none", and only the emergency row pins an effort',
      [!!T['gpt-5.4-mini'] && T['gpt-5.4-mini'].indexOf('none') > -1, C.map(s => s.fixedEffort || null)], [true, [null, null, 'none']]);
    check('[control] gpt-4.1-mini\'s entry is kept (a one-line revert before 1/14) and still takes no effort', T['gpt-4.1-mini'], []);
  }

  console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL threw: ' + (e && e.stack || e)); process.exit(1); });
