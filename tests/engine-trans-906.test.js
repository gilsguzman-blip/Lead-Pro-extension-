#!/usr/bin/env node
'use strict';
require('./lib/fatal-guard.js')('engine-trans-906.test.js');
// (v9.7.906) THE ENGINE AND TRANSMISSION ON EACH UNIT. Owner, 12/4: "I added engine to the reports" -- vAuto's Engine and
// Transmission, published by the Gmail feed v1.7 and the Data Tool as unit.engine and unit.transmission. The inventory answer
// matches a V6 / V8 / 4-cylinder, a turbo or no turbo, a manual or no CVT the way v9.7.905 matches the drivetrain; a unit is
// turbocharged only where the record says so and is never called NOT turbocharged ("3.4L V6" is a twin-turbo Tundra); the
// powertrain rule (v9.7.845) falls back to our inventory record of the unit on the lead when VinSolutions has none.
// Executes _lpEngineSpec, _lpSpecWanted, _lpWhatWeHave, _lpUnitPower, _lpPowertrain, populateFromData and buildUserPrompt.
// Placeholder data only (engine and transmission strings as vAuto writes them).
//
// Usage: node tests/engine-trans-906.test.js <dev popup.js> <commercial popup.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const loadPopup = require('./helpers/load-popup.js');
const panelPayload = require('./helpers/panel-payload.js');
const BUILDS = process.argv.slice(2).filter(a => /popup\.js$/.test(a));
if (!BUILDS.length) { console.error('usage: engine-trans-906.test.js <popup.js> [popup.js...]'); process.exit(2); }
let pass = 0, fail = 0;
function check(name, fn, want) {
  let got; try { got = fn(); } catch (e) { got = 'THREW: ' + e.message; }
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + '\n        expected ' + w + '\n        got      ' + g); }
}
const NOW = new Date(2026, 11, 4, 11, 0).getTime();
let n = 0;
const U = (vehicle, color, engine, transmission, x) => Object.assign({ stock: 'TEST' + (++n) + 'E', vin: '', vehicle, year: +vehicle.slice(0, 4), make: vehicle.split(' ')[1],
  model: vehicle.split(' ').slice(2).join(' '), condition: 'new', certified: false, class: 'SUV', color, interior: 'Black Cloth', drive: 'FWD', odometer: 5, daysOnLot: 20,
  price: 38000, stockNum: 'TEST' + n + 'E' }, engine ? { engine } : {}, transmission ? { transmission } : {}, x || {});
const HONDA = [
  U('2027 Honda CR-V EX-L', 'Crystal Black Pearl', '1.5L I4 DOHC 16V', 'CVT'),
  U('2027 Honda CR-V EX-L', 'Platinum White Pearl', '1.5L I4 DOHC 16V', 'CVT'),
  U('2026 Honda Civic Sport', 'Crystal Black Pearl', '2.0L I4 DOHC 16V', 'CVT', { price: 28000 }),
  U('2026 Honda Civic Si Base', 'Crystal Black Pearl', '1.5L I4 DOHC 16V', '6-Speed Manual', { price: 32000 }),
  U('2026 Honda Pilot EX-L', 'Crystal Black Pearl', '3.5L V6 DOHC 24V', '10-Speed Automatic', { drive: 'AWD', price: 48000, stock: 'TEST0P1', stockNum: 'TEST0P1' }),
  U('2026 Honda Pilot EX-L', 'Platinum White Pearl', '3.5L V6 DOHC 24V', '10-Speed Automatic', { drive: 'AWD', price: 48000 }),
];
const TOYOTA = [
  U('2026 Toyota Tacoma TRD Sport', 'Ice Cap', '2.4L 4-Cylinder', '8-Speed Automatic', { drive: '4WD' }),
  U('2026 Toyota Tundra SR5', 'Ice Cap', '3.4L V6', '10-Speed Automatic', { drive: '4WD' }),
];
const AUDI = [U('2027 Audi Q5 Premium', 'Mythos Black', '2.0L 4-Cylinder TFSI', '7-Speed Automatic S tronic', { drive: 'AWD' })];
const OLD = [U('2027 Honda CR-V EX-L', 'Crystal Black Pearl', null, null), U('2027 Honda CR-V EX-L', 'Platinum White Pearl', null, null)];
const D = (x) => Object.assign({ autoLeadId: 'TEST001A', name: 'Test Buyer', firstName: 'Test', agent: 'Agent Name', salesRep: 'Rep Name', vehicle: '2027 Honda CR-V EX-L',
  condition: 'New', dealerId: '6191', store: 'Community Honda Baytown', leadSource: 'Dealer Website', convState: 'active-follow-up', leadAgeDays: 0, totalNoteCount: 3,
  phone: '(555) 010-0199', email: 'test@example.com', relationshipSignals: { unansweredQuestions: [], customerCommitments: [], agentCommitments: [] },
  history: '', conversationBrief: '', context: '', voiDrivetrain: '' }, x || {});

for (const f of BUILDS) {
  console.log('\n' + path.basename(path.dirname(f)) + '/' + path.basename(f));
  let sb, src; try { sb = loadPopup(f, { withAuth: true }); src = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('  FAIL load: ' + e.message); fail++; continue; }
  const run = (e) => vm.runInContext(e, sb);
  const fn = (nm) => { const x = run('typeof ' + nm + ' === "function" ? ' + nm + ' : null'); if (!x) throw new Error(nm + ' is not in this build'); return x; };
  const quiet = (g) => { const ol = sb.console.log, ow = sb.console.warn; sb.console.log = () => {}; sb.console.warn = () => {}; try { return g(); } finally { sb.console.log = ol; sb.console.warn = ow; } };
  run('(function(){ var RD = Date, FIX = ' + NOW + '; function FD(){ if (!(this instanceof FD)) return new RD(FIX).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(FIX); } FD.now = function(){ return FIX; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; Date = FD; })()');
  const setInv = (id, units) => { sb.__U = units; run('_lpValueFactCache["' + id + '"] = { inv: { units: globalThis.__U, generated: new Date().toISOString() }, fetchedAt: Date.now(), invSettledAt: Date.now() };'); };
  setInv('6191', HONDA); setInv('6189', TOYOTA); setInv('21135', AUDI);
  const www = (x) => { const w = quiet(() => fn('_lpWhatWeHave')(D(x))); return w ? w.text : '(no answer)'; };

  console.log(' 1. the engine and transmission as vAuto writes them:');
  const es = (e, t) => { const r = fn('_lpEngineSpec')(e, t || ''); return [r.label, r.turbo, r.trans]; };
  check('"3.5L V6 SOHC i-VTEC 24V" -> 3.5L V6, turbo unknown; "1.5T I4 ... Turbocharged" -> 1.5L 4-cylinder, turbo', () =>
    [es('3.5L V6 SOHC i-VTEC 24V'), es('1.5T I4 DOHC 16V Turbocharged VTEC')], [['3.5L V6', null, ''], ['1.5L 4-cylinder', true, '']]);
  check('"I4", "V6", "3.6L VR6", "3.0L TFSI" (turbo, no cylinder count), "Electric Motor"', () =>
    [es('I4')[0], es('V6')[0], es('3.6L VR6')[0], es('3.0L TFSI'), es('Electric Motor')[0]], ['4-cylinder', 'V6', '3.6L V6', ['3.0L', true, ''], 'electric motor']);
  check('transmissions: eCVT, "Continuously Variable (ECVT)", S tronic, "8 Speed Dual Clutch", "6-Speed Manual", "1-Speed Automatic"', () =>
    ['eCVT', 'Continuously Variable (ECVT)', '7-Speed Automatic S tronic', '8 Speed Dual Clutch', '6-Speed Manual', '1-Speed Automatic'].map(t => es('', t)[2]),
    ['CVT', 'CVT', '7-speed dual-clutch automatic', '8-speed dual-clutch automatic', '6-speed manual', 'single-speed automatic']);
  check('control: the record never says a unit is NOT turbocharged ("3.4L V6" on a twin-turbo Tundra)', () => es('3.4L V6')[1], null);

  console.log(' 2. what they asked for, in their own words:');
  const sw = (t) => fn('_lpSpecWanted')(D(), t);
  check('"I want a V6" / "no turbo please" / "I do not want a CVT" / "a manual transmission"', () =>
    [sw('Do you have one with the V6?'), sw('No turbo please.'), sw('I do not want a CVT.'), sw('Looking for a manual transmission.')],
    [{ cyls: 6 }, { turbo: 'NO' }, { trans: 'NOCVT' }, { trans: 'MANUAL' }]);
  check('control: "is it a turbo?", "I am trading my V6 Camry", "per the owner\'s manual" ask for nothing', () =>
    [sw('Is it a turbo?'), sw('I am trading my V6 Camry. Do you have one in black?'), sw("Per the owner's manual it takes regular gas.")], [null, null, null]);

  console.log(' 3. the inventory answer matches them:');
  const tc = www({ dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2026 Toyota Tacoma TRD Sport', lastInboundMsg: 'Do you have a TRD Sport in Ice Cap? I want a V6.' });
  check('a V6 Tacoma asked, only the 4-cylinder here -> NONE; it is named as NOT a V6, with its engine printed', () =>
    [/The 2026 Tacoma TRD Sport with a V6: NONE in stock today\./.test(tc), /but NOT a V6: 2026 Tacoma TRD Sport \(Ice Cap, Black Cloth interior, 4WD, 2\.4L 4-cylinder\)\. [^\n]*never call any of these a V6/.test(tc)], [true, true]);
  const tv = www({ lastInboundMsg: 'Do you have the EX-L in black? I do not want a CVT.' });
  check('"no CVT" on a CR-V EX-L (all CVT) -> NONE, the black one "with a CVT", never "not a CVT"', () =>
    [/: NONE in stock today\./.test(tv), /but with a CVT: 2027 CR-V EX-L \(Crystal Black Pearl, Black Cloth interior, FWD, CVT\)\. [^\n]*never say any of these is not a CVT/.test(tv)], [true, true]);
  const tm = www({ vehicle: '2026 Honda Civic Sport', lastInboundMsg: 'Do you have a Civic Sport in black? Looking for a manual transmission.' });
  check('a manual Civic Sport asked -> NONE, the CVT one named as NOT a manual', () =>
    [/: NONE in stock today\./.test(tm), /but NOT a manual: 2026 Civic Sport \(Crystal Black Pearl, Black Cloth interior, FWD, CVT\)/.test(tm)], [true, true]);
  const tt = www({ dealerId: '6189', store: 'Community Toyota Baytown', vehicle: '2026 Toyota Tundra SR5', lastInboundMsg: 'Do you have an SR5 in Ice Cap? No turbo please.' });
  check('"no turbo" on a Tundra whose record says only "3.4L V6" -> neither confirmed nor denied, never IN STOCK or NONE', () =>
    [/the inventory record does not show whether this one is turbocharged -- 2026 Tundra SR5 \(Ice Cap, Black Cloth interior, 4WD, 3\.4L V6\)\. NEVER say one is or is not turbocharged/.test(tt), /IN STOCK|NONE in stock/.test(tt)], [true, false]);
  const ta = www({ dealerId: '21135', store: 'Audi Lafayette', vehicle: '2027 Audi Q5 Premium', lastInboundMsg: 'Do you have a Q5 Premium in black? I do not want a turbo.' });
  check('"no turbo" on a Q5 whose record says TFSI -> NONE, named as turbocharged', () =>
    [/: NONE in stock today\./.test(ta), /but turbocharged: 2027 Q5 Premium \(Mythos Black, Black Cloth interior, AWD, 2\.0L 4-cylinder turbo\)/.test(ta)], [true, true]);
  check('the final line: state engine and transmission only as printed; never say a unit is NOT turbocharged', () =>
    /Engine and transmission: state them only as printed beside a unit\. A unit is turbocharged only where "turbo" is printed; never say a unit is NOT turbocharged/.test(tt), true);
  check('control: a V6 asked on a Pilot (every one is a V6) -> IN STOCK as before, no engine wording', () => {
    const t = www({ vehicle: '2026 Honda Pilot EX-L', lastInboundMsg: 'Do you have the Pilot EX-L in black? I want a V6.' });
    return [/The 2026 Pilot EX-L in black: IN STOCK/.test(t), /V6/.test(t)]; }, [true, false]);
  check('control: a feed published before engines (no unit has one) -> the ask is set aside, IN STOCK as before', () => {
    const t = quiet(() => { setInv('6191', OLD); try { return www({ lastInboundMsg: 'Do you have the EX-L in black? I do not want a CVT.' }); } finally { setInv('6191', HONDA); } });
    return [/black: IN STOCK/.test(t), /CVT/.test(t)]; }, [true, false]);

  console.log(' 4. electric and hybrid from the engine record:');
  check('"Electric Motor" -> ELECTRIC; "1.6L I4 DGI Hybrid Turbocharged" on a unit not named Hybrid -> HYBRID', () =>
    [fn('_lpUnitPower')({ vehicle: '2026 Kia EV6 Light', year: 2026, engine: 'Electric Motor' }, null), fn('_lpUnitPower')({ vehicle: '2026 Kia Sportage X-Line', year: 2026, engine: '1.6L I4 DGI Hybrid Turbocharged DOHC 16V' }, null)],
    ['ELECTRIC', 'HYBRID']);

  console.log(' 5. the powertrain of the unit on the lead, from our inventory record when VinSolutions has none:');
  const pt = (x) => { const r = fn('_lpPowertrain')(D(Object.assign({ vehicle: '2026 Honda Pilot EX-L' }, x))); return r && [r.engine, r.trans, r.cvt, r.turbo, r.src]; };
  check('no VinSolutions record, the unit is in the feed -> "3.5L V6", "10-speed automatic", not a CVT, turbo unknown (never "no")', () =>
    pt({ stockNum: 'TEST0P1' }), ['3.5L V6', '10-speed automatic', false, null, 'our inventory record of it']);
  check('control: VinSolutions\' record still comes first; no unit on the lead -> nothing', () =>
    [(fn('_lpPowertrain')(D({ stockNum: 'TEST0P1', voiEngine: 'Regular Gasoline V-6 3.5 L/212', voiTransmission: '10-Speed Automatic w/OD' })) || {}).src, pt({ stockNum: '' })], [undefined, null]);
  const E = (date, time, tag, title, body) => '[' + date + ' ' + time + '] [' + tag + '] ' + title + '\n  ' + body + '\n';
  const HIST = E('12/03/2026', '4:08 PM', 'NOTE', 'General Note', 'By: Rep Name\n  Test drove the Pilot. Does not want a CVT.');
  const lsd = D({ vehicle: '2026 Honda Pilot EX-L', stockNum: 'TEST0P1', dealerId: '6191', convState: 'pause', history: HIST, conversationBrief: HIST, isContacted: true, totalNoteCount: 6 });
  const p = quiet(() => { run('activeFlags = new Set(); leadContext = ""; window._lpGrabStartedAt = 0;'); sb.populateFromData(lsd);
    return String(sb.__lp.buildUserPrompt(panelPayload(src, sb, { lsd: lsd, context: run('leadContext') }))); });
  const blk = (p.match(/^.*THE POWERTRAIN OF THIS UNIT.*$/m) || ['(no block)'])[0];
  check('"does not want a CVT" -> the prompt states it from our inventory record and answers "no CVT"', () =>
    [/THE POWERTRAIN OF THIS UNIT -- our inventory record of it, so it is a fact you may state: engine: 3\.5L V6; transmission: 10-speed automatic \(not a CVT\)/.test(blk), /so no CVT/.test(blk), /no turbo/.test(blk)], [true, true, false]);
}
console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
