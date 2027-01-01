/**
 * Lead Pro — VinSolutions visit log → GROUP BDC sheet  v1.9.2 (one lead report per store, several per email, with or without a Dealer column); v1.9.1 (no access to the Master is reported, not a crash); v1.9 (the Lead Source ROI report fills Total Leads on the Master month tab); v1.8 (SALES filled from the report's Sales Rep); v1.7 (locks read up front, one flush); v1.6 (locked column caught at its own cell); v1.5 (a locked column is reported, not a crash); v1.4 (fills a missing Appt Made with the day before the visit, and NEW/USED as store letter + N/U); v1.3 (dryRun remembers non-visit emails; a car already on one row is never written to another; only allowed senders' emails are opened)
 *
 * Runs inside the Gmail account that receives the scheduled VinSolutions visit report (Google
 * Apps Script, free, on a 30-minute timer). For each new report email it opens the attachment,
 * matches every visit to an appointment on the month's tab of the GROUP BDC sheet (DEC26, JAN27,
 * ...) and fills in what the visit says:
 *
 *   Unsold visit                    -> SHOW checked
 *   Sold Delivered / Sold Pending   -> SHOW, SOLD, Sold Count, Sale Date, Year, Make, Model, Stock #
 *   Sold Order                      -> the same, with "ON ORDER" as the Sale Date
 *   Deleted / no result             -> nothing
 *
 * Setup: tools/visit-log-feed/README.md.
 *
 * Rules, the same ones used by hand on 12/14:
 *   - Only rows with APPT checked are matched. A customer matches by any phone number on the
 *     visit (Daytime, Evening, Cell) or by first and last name (either order).
 *   - A visit belongs to the latest appointment made on or before the visit's date. A visit
 *     dated before an appointment was made is not that appointment's visit.
 *   - Missing appointment details are filled too (v1.4): a blank Appt Made gets the day before
 *     the visit, and a blank NEW/USED gets the store letter (L Lafayette, H Honda, A Audi,
 *     T Toyota, K Kia) + N or U from the report; "Unknown" is new.
 *   - Only BLANK cells are filled. Nothing already on the sheet is ever overwritten, so the
 *     on-order carry-overs at the top of a month (already SOLD / ON ORDER) keep their values,
 *     and reading the same report twice changes nothing the second time.
 *   - What it should not decide on its own is emailed to you and NOT written: one visit that
 *     fits two appointments made the same day (one sale entered under two agents), and a sheet
 *     whose Stock #, Make or Sale Date disagrees with the log. A sheet row marked SOLD whose
 *     only visit says Unsold is reported too. Sales matched by name only (no phone in common)
 *     are written and listed in the summary so you can check them.
 *   - A sale whose Stock # is already on another row of the tab is left where it is (moved by
 *     hand), and two rows with the same Stock # are reported: the sale may be counted twice.
 *   - Each problem is emailed once, not every day the month-to-date report repeats it.
 *
 * Script properties (Project Settings -> Script properties), all optional:
 *   SHEET_ID         the GROUP BDC sheet. Default: the one below.
 *   ALLOWED_SENDERS  comma list of addresses or domains. Default: vinsolutions.com,
 *                    reportscheduler@motosnap.com, motosnap.com.
 *   ALERT_EMAIL      where the summary and problems go. Default: this account.
 *   SUMMARY          "off" to email only problems, not the list of updates.
 *   MASTER_ID        (v1.9) the Master Group sheet whose Total Leads the lead report fills.
 *
 * (v1.9, 12/31) The VinSolutions "Lead Source ROI" report (Dealer / Lead Type / Inventory Type /
 * Good Leads), emailed to the same account, fills Total Leads in the store grid at the top of
 * the Master's month tab (DEC26, JAN27, ...): each store's New, Used and Phone rows.
 *   Phone  = every Phone lead.          Used = Used + Certified (internet and other types).
 *   New    = New, plus Unknown inventory. Honda Lafayette's Unknown is split half New, half Used
 *            (an odd one goes to New). The report is month to date, so the newest one wins.
 */

var VL_VERSION = '1.9.2';
var DEFAULT_MASTER_ID = '1luv7UR5I0KPo7fJmvT6lpRiSv0moBF2BP1UI2QN4fgQ';
var DEFAULT_SHEET_ID = '1GhjZcnf70OvPbW0hswmewReFec0jyiom53nqPSyyxf0';
var VL_DEFAULT_SENDERS = 'vinsolutions.com,reportscheduler@motosnap.com,motosnap.com';
var VL_LABEL = 'LP visit log';
var VL_FOLDER = 'Lead Pro visit log feed';

/* ======================= report → visits ======================= */

// The visit report is known by its columns, not its file name.
var VL_REQUIRED = ['customer', 'visit result', 'visit created date'];
var VL_PHONES = ['daytime phone', 'evening phone', 'cell phone'];

function _vlKey(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
function _vlStr(v) { if (v == null) return ''; return String(v).trim(); }

/** Finds the header row (first 15 rows) and returns { row, col: {name: index} } or null. */
function vlHeader(values) {
  for (var i = 0; i < Math.min(values.length, 15); i++) {
    var col = {};
    (values[i] || []).forEach(function (c, j) { var k = _vlKey(c); if (k && !(k in col)) col[k] = j; });
    if (VL_REQUIRED.every(function (k) { return k in col; })) return { row: i, col: col };
  }
  return null;
}
function isVisitLog(values) { return !!(values && values.length && vlHeader(values)); }

/** Phone → last 10 digits, or '' when it is not a phone number. */
function vlPhone(s) { var d = String(s == null ? '' : s).replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; }
/** Name → lowercase words, punctuation as a break ("Sandy/Scott" → sandy, scott). */
function vlWords(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean); }

var _VL_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/**
 * A date as {y, m, d}. Accepts a Date (read with ymdOf, so the sheet's time zone decides the day),
 * "12/14/2026 10:07 AM", "2026-12-14", "Dec 14, 2026", or "12/14" (year from defaultYear).
 */
function vlDate(v, ymdOf, defaultYear) {
  if (v == null || v === '') return null;
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? null : (ymdOf ? ymdOf(v) : { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() });
  var s = String(v).trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return { y: +m[1], m: +m[2], d: +m[3] };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) return { y: m[3].length === 2 ? 2000 + +m[3] : +m[3], m: +m[1], d: +m[2] };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})(?!\/)/))) return defaultYear ? { y: defaultYear, m: +m[1], d: +m[2] } : null;
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/)) && _VL_MON[m[1].toLowerCase()]) return { y: +m[3], m: _VL_MON[m[1].toLowerCase()], d: +m[2] };
  return null;
}
function vlDayNum(x) { return x ? x.y * 10000 + x.m * 100 + x.d : 0; }
function vlMD(x) { return x ? x.m + '/' + x.d : ''; }

/** "Sold Delivered" → 3, "Sold Pending" → 3, "Sold Order" → 2, "Unsold" → 1, anything else → 0. */
function vlRank(result) {
  var r = _vlKey(result);
  if (!r) return 0;
  if (/^unsold/.test(r)) return 1;
  if (/^sold/.test(r)) return /order/.test(r) ? 2 : 3;
  return 0;
}

/**
 * (v1.4, 12/14) The store letter Gil's NEW/USED column starts with, from the report's Dealer:
 * L Lafayette (Honda Lafayette), H Honda, A Audi, T Toyota, K Kia. '' when it is none of them.
 */
function vlStoreLetter(dealer) {
  var d = _vlKey(dealer);
  if (/audi/.test(d)) return 'A';
  if (/honda/.test(d)) return /lafayette/.test(d) ? 'L' : 'H';
  if (/toyota/.test(d)) return 'T';
  if (/kia/.test(d)) return 'K';
  return '';
}
// The report's new/used column, by any of the names VinSolutions uses for it.
var VL_NU_COLS = ['new/used', 'new / used', 'new used', 'newused', 'vehicle type', 'stock type', 'inventory type', 'vehicle condition', 'condition', 'new/used/cpo'];
/** "Used", "Certified"/"CPO" → U; "New", "Unknown" or blank → N (Gil, 12/14: unknown is new). */
function vlNewUsed(v) {
  var k = _vlKey(v);
  if (/^(u|used|pre[- ]?owned|cpo|certified)\b/.test(k)) return 'U';   // "unknown" is not "u"
  return 'N';
}
/** The day before {y,m,d}. */
function vlDayBefore(x) {
  var d = new Date(Date.UTC(x.y, x.m - 1, x.d) - 864e5);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

// ---- (v1.9) Lead Source ROI report -> Total Leads in the Master store grid ----
var VL_GRID_LABEL = { T: 'Toyota', H: 'Honda', K: 'Kia', L: 'Honda Lafayette', A: 'Audi Lafayette' };
function _vlLeadHeader(values) {
  for (var i = 0; i < Math.min(values.length, 15); i++) {
    var c = {};
    (values[i] || []).forEach(function (h, j) { var k = _vlKey(h); if (k && !(k in c)) c[k] = j; });
    // (v1.9.2) Dealer is optional: a report run for one store may leave it out.
    if ('lead type' in c && 'inventory type' in c && 'good leads' in c) return { row: i, col: c };
  }
  return null;
}
function isLeadReport(values) { return !!(values && values.length && _vlLeadHeader(values)); }
/** {T: {new, used, phone}, ...} from the report's detail rows (subtotal rows are skipped). */
// (v1.9.2) Without a Dealer column, the store comes from the lines above the header (the report's
// title or filters), else from `hint` (the file name and email subject).
function parseLeadReport(values, hint) {
  var h = _vlLeadHeader(values), c = h.col, acc = {}, fixed = '';
  if (!('dealer' in c)) {
    for (var t = 0; t < h.row && !fixed; t++) fixed = vlStoreLetter((values[t] || []).join(' '));
    if (!fixed) fixed = vlStoreLetter(hint || '');
    if (!fixed) return acc;
  }
  for (var i = h.row + 1; i < values.length; i++) {
    var r = values[i] || [], letter = fixed || vlStoreLetter(r[c.dealer]);
    var type = _vlKey(r[c['lead type']]), inv = _vlKey(r[c['inventory type']]), n = Number(r[c['good leads']]) || 0;
    if (!letter || !type || !inv) continue;   // TOTAL, a store's subtotal, a lead type's subtotal
    var a = acc[letter] || (acc[letter] = { new: 0, used: 0, phone: 0, unknown: 0 });
    if (type === 'phone') a.phone += n;
    else if (/^(used|certified|cpo|pre[- ]?owned)/.test(inv)) a.used += n;
    else if (inv === 'new') a.new += n;
    else a.unknown += n;
  }
  Object.keys(acc).forEach(function (L) {
    var a = acc[L];
    if (L === 'L') { var half = Math.floor(a.unknown / 2); a.used += half; a.new += a.unknown - half; }
    else a.new += a.unknown;
    delete a.unknown;
  });
  return acc;
}
/** Writes into column AA (Total Leads) under each store's row in column Z. */
function applyLeads(ss, tab, leads, dry) {
  var out = { log: [], problems: [] }, sh = ss.getSheetByName(tab);
  if (!sh) { out.problems.push('No ' + tab + ' tab on the Master sheet yet: Total Leads not filled.'); return out; }
  var z = sh.getRange(1, 26, 40, 2).getValues(), labels = z.map(function (r) { return _vlKey(r[0]); }), wrote = [];
  var locks = dry ? [] : _vlLocks(sh);
  Object.keys(VL_GRID_LABEL).forEach(function (L) {
    if (!leads[L]) return;
    var r = labels.indexOf(_vlKey(VL_GRID_LABEL[L]));
    if (r < 0 || !/new/.test(labels[r + 1]) || !/used/.test(labels[r + 2]) || !/phone/.test(labels[r + 3])) {
      out.problems.push(tab + ': could not find the ' + VL_GRID_LABEL[L] + ' / New / Used / Phone rows in column Z.'); return;
    }
    [leads[L].new, leads[L].used, leads[L].phone].forEach(function (v, k) {
      var row = r + 2 + k;   // 1-based sheet row of New, Used, Phone
      if (Number(z[row - 1][1]) === v && z[row - 1][1] !== '') return;
      if (locks.some(function (x) { return row >= x.r1 && row <= x.r2 && 27 >= x.c1 && 27 <= x.c2; })) { out.problems.push(tab + ' AA' + row + ' is locked for ' + _vlWho() + '.'); return; }
      if (!dry) sh.getRange(row, 27).setValue(v);
      wrote.push('AA' + row + '=' + v);
    });
    out.log.push('  ' + VL_GRID_LABEL[L] + ': New ' + leads[L].new + ', Used ' + leads[L].used + ', Phone ' + leads[L].phone);
  });
  out.log.unshift(tab + ' Total Leads: ' + (wrote.length ? wrote.length + ' cells ' + (dry ? 'to write' : 'written') : 'already up to date'));
  return out;
}

/** The report's rows as visits. Rows without a customer or a date are dropped. */
function parseVisits(values, ymdOf) {
  var h = vlHeader(values);
  if (!h) throw new Error('Not a visit log: no Customer / Visit Result / Visit Created Date header in the first 15 rows.');
  var c = h.col, out = [];
  function cell(r, k) { return (k in c) ? r[c[k]] : ''; }
  var nuCol = VL_NU_COLS.filter(function (k) { return k in c; })[0];
  for (var i = h.row + 1; i < values.length; i++) {
    var r = values[i] || [];
    var customer = _vlStr(cell(r, 'customer')), date = vlDate(cell(r, 'visit created date'), ymdOf);
    if (!customer || !date) continue;
    var phones = [];
    VL_PHONES.forEach(function (k) { var p = vlPhone(cell(r, k)); if (p && phones.indexOf(p) < 0) phones.push(p); });
    var result = _vlStr(cell(r, 'visit result'));
    out.push({
      customer: customer, words: vlWords(customer), phones: phones, date: date,
      result: result, rank: vlRank(result),
      dealer: _vlStr(cell(r, 'dealer')), rep: _vlStr(cell(r, 'sales rep')), stock: _vlStr(cell(r, 'stock number')),
      year: _vlStr(cell(r, 'year')), make: _vlStr(cell(r, 'make')), model: _vlStr(cell(r, 'model')),
      // null when the report has no new/used column at all (then nothing is guessed).
      nu: nuCol === undefined ? null : vlNewUsed(cell(r, nuCol)),
    });
  }
  return out;
}

/* ======================= visits → sheet changes ======================= */

// Sheet columns, found by header text (so an inserted column does not break anything).
var VL_COLS = {
  agent: ['agent'], first: ['first name', 'first'], last: ['last name', 'last'], contact: ['cell or email'],
  made: ['appt made'], appt: ['appt'], show: ['show'], sold: ['sold'], count: ['sold count'],
  saleDate: ['sale date'], year: ['year'], make: ['make'], model: ['model'], stock: ['stock #'],
};
function vlSheetCols(head) {
  var idx = {}, out = {}, missing = [];
  (head || []).forEach(function (c, j) { var k = _vlKey(c); if (k && !(k in idx)) idx[k] = j; });
  Object.keys(VL_COLS).forEach(function (f) {
    var hit = VL_COLS[f].filter(function (k) { return k in idx; })[0];
    if (hit === undefined) missing.push(VL_COLS[f][0].toUpperCase()); else out[f] = idx[hit];
  });
  if (missing.length) throw new Error('The tab is missing column(s): ' + missing.join(', '));
  if ('vehicle' in idx) out.vehicle = idx.vehicle;   // optional: only used to settle a tie
  if ('new/used' in idx) out.newUsed = idx['new/used'];   // optional: TN, KU, LN ...
  if ('appt date' in idx) out.apptDate = idx['appt date'];
  if ('sales' in idx) out.sales = idx.sales;   // optional: the salesperson, from the report's Sales Rep
  return out;
}

function _vlTrue(v) { return v === true || _vlKey(v) === 'true'; }
function _vlBlank(v) { return v == null || (typeof v === 'string' && v.trim() === ''); }
function _vlNorm(v) { return _vlKey(v).replace(/^#/, '').replace(/[^a-z0-9]/g, ''); }
var VL_MAKE_ALIAS = { chevy: 'chevrolet', vw: 'volkswagen', mercedes: 'mercedesbenz', benz: 'mercedesbenz', landrover: 'landrover', range: 'landrover' };
function _vlMakeNorm(v) { var n = _vlNorm(v); return VL_MAKE_ALIAS[n] || n; }

/**
 * Plans the changes for one month tab. Pure: reads `values` (the whole tab, header first) and
 * returns what to write and what to report. Writes nothing.
 *
 * opts.year     the tab's year (for "12/5" written as text)
 * opts.ymdOf    Date → {y,m,d} in the sheet's time zone
 * opts.tab      the tab's name, for messages
 *
 * Returns { writes: [{row, col, field, value}], problems: [{key, text}], notes: [{key, text}],
 *           updated: [text], stats }
 * A write's value is true, a string, a number, or {date: {y,m,d}}. Rows and columns are 1-based.
 */
// The report's Sales Rep as the Sales dropdown spells it; any name when the tab has no list.
function vlSalesName(rep, list) {
  rep = _vlStr(rep);
  if (!rep) return '';
  if (!list || !list.length) return rep;
  var k = _vlKey(rep);
  return list.filter(function (x) { return _vlKey(x) === k; })[0] || '';
}
// The names in the SALES column's dropdown (a list, or a range such as Sources!B2:B), or null.
function _vlSalesList(sh, col) {
  try {
    var dv = sh.getRange(2, col).getDataValidation();
    if (!dv) return null;
    var a = dv.getCriteriaValues()[0], vals = a && typeof a.getValues === 'function' ? a.getValues().map(function (r) { return r[0]; }) : a;
    return (vals || []).map(_vlStr).filter(function (x) { return x; });
  } catch (e) { return null; }
}
function planVisits(values, visits, opts) {
  opts = opts || {};
  var C = vlSheetCols(values[0]), tab = opts.tab || 'tab';
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var r = values[i] || [];
    if (_vlBlank(r[C.agent]) || !_vlTrue(r[C.appt])) continue;
    var first = vlWords(r[C.first]), last = vlWords(r[C.last]);
    rows.push({
      n: i + 1, r: r, phone: vlPhone(r[C.contact]),
      ends: first.length && last.length ? [first[0], last[last.length - 1]] : null,
      made: vlDayNum(vlDate(r[C.made], opts.ymdOf, opts.year)),
      label: _vlStr(r[C.agent]) + ' ' + _vlStr(r[C.first]) + ' ' + _vlStr(r[C.last]),
      vehicle: C.vehicle === undefined ? '' : _vlStr(r[C.vehicle]),
    });
  }

  function byName(row, v) {
    if (!row.ends || v.words.length < 2) return false;
    var a = [row.ends[0], row.ends[1]].sort().join('|'), b = [v.words[0], v.words[v.words.length - 1]].sort().join('|');
    return a === b;
  }

  var problems = [], notes = [], best = {}, stats = { visits: visits.length, matched: 0, ambiguous: 0 };

  // (v1.2, 12/14) Where each Stock # already is on the tab (every row, APPT or not). A sale already
  // recorded on one row is never written to another: Gil moved Salcedo's Civic to his 12/5 row by
  // hand, and the 12/12 row must not get it back (the sale would count twice).
  var stockAt = {};
  for (var s = 1; s < values.length; s++) {
    var sk = _vlNorm((values[s] || [])[C.stock]);
    if (sk.length > 1) (stockAt[sk] = stockAt[sk] || []).push(s + 1);
  }
  var soldStocks = {};
  visits.forEach(function (v) { if (v.rank >= 2 && _vlNorm(v.stock).length > 1) soldStocks[_vlNorm(v.stock)] = true; });
  Object.keys(stockAt).forEach(function (k) {
    if (stockAt[k].length > 1) problems.push({ key: 'dup|' + tab + '|' + k + '|' + stockAt[k].join(','), text: tab + ' rows ' + stockAt[k].join(' and ') + ' both have Stock #' + k.toUpperCase() + ': the sale may be counted twice.' });
  });
  visits.forEach(function (v) {
    if (!v.rank) return;   // Deleted / no result: nothing to write
    var vd = vlDayNum(v.date), cands = [];
    rows.forEach(function (row) {
      var p = !!(row.phone && v.phones.indexOf(row.phone) >= 0), n = byName(row, v);
      if (!p && !n) return;
      if (row.made && row.made > vd) return;   // appointment made after this visit
      cands.push({ row: row, byPhone: p });
    });
    if (!cands.length) return;
    stats.matched++;
    var top = Math.max.apply(null, cands.map(function (x) { return x.row.made; }));
    var at = cands.filter(function (x) { return x.row.made === top; });
    // Two appointments made the same day for one phone (12/7: Kisha and Lakisha Celestain, one
    // phone, two sales). The row whose name fits wins; else the row whose Vehicle names the model.
    if (at.length > 1) {
      var named = at.filter(function (x) { return byName(x.row, v); });
      if (named.length === 1) at = named;
    }
    if (at.length > 1 && v.model) {
      // Spelling-blind: "CR-V", "Cr-v" and "crv" are the same car, so two rows that both say CR-V
      // stay a tie (12/11: Himel under Veronica and Tania) instead of the hyphen deciding.
      var key = _vlNorm(String(v.model).replace(/\b(sedan|hatchback|coupe|hybrid|[24a-z]wd)\b/gi, ''));
      var byCar = key.length < 2 ? [] : at.filter(function (x) { return _vlNorm(x.row.vehicle).indexOf(key) >= 0; });
      if (byCar.length === 1) at = byCar;
    }
    // A tie already settled by hand: the car is on one of the tied rows.
    if (at.length > 1 && v.rank >= 2 && stockAt[_vlNorm(v.stock)]) {
      var settled = at.filter(function (x) { return stockAt[_vlNorm(v.stock)].indexOf(x.row.n) >= 0; });
      // On both rows: the "same Stock # on two rows" message already covers it.
      if (settled.length >= 1) at = [settled[0]];
    }
    if (at.length > 1) {
      stats.ambiguous++;
      problems.push({
        key: 'two|' + tab + '|' + at.map(function (x) { return x.row.n; }).join(',') + '|' + vd + '|' + v.stock,
        text: tab + ' rows ' + at.map(function (x) { return x.row.n + ' (' + x.row.label.trim() + ')'; }).join(' and ') +
          ': one visit fits both appointments: ' + v.customer + ', ' + vlMD(v.date) + ', ' + (v.result || 'no result') +
          (v.stock ? ', ' + [v.year, v.make, v.model].filter(Boolean).join(' ') + ' #' + v.stock : '') +
          '. Nothing written; mark the right row by hand.',
      });
      return;
    }
    var pick = at[0], cur = best[pick.row.n];
    if (!cur || v.rank > cur.v.rank || (v.rank === cur.v.rank && vd > vlDayNum(cur.v.date))) best[pick.row.n] = { v: v, byPhone: pick.byPhone, row: pick.row };
  });

  var writes = [], updated = [];
  Object.keys(best).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
    var b = best[n], v = b.v, r = b.row.r, ch = [];
    function fill(field, value) {
      var cur = r[C[field]];
      if (field === 'show' || field === 'count') { if (_vlBlank(cur) || _vlKey(cur) === 'false') { writes.push({ row: n, col: C[field] + 1, field: field, value: true }); ch.push(field === 'show' ? 'Show' : 'Sold Count'); } return; }
      if (field === 'made') { if (_vlBlank(cur)) { writes.push({ row: n, col: C.made + 1, field: 'made', value: value }); ch.push('Appt Made ' + vlMD(value.date)); } return; }
      if (field === 'newUsed') {
        // Blank, or only the store letter typed ("T"): completed. Anything else is kept.
        var k = _vlStr(cur).toUpperCase();
        if (!k || (k.length === 1 && k === value.charAt(0))) { writes.push({ row: n, col: C.newUsed + 1, field: 'newUsed', value: value }); ch.push('New/Used ' + value); }
        return;
      }
      if (value === '' || value == null) return;
      if (_vlBlank(cur)) { writes.push({ row: n, col: C[field] + 1, field: field, value: value }); ch.push(field === 'saleDate' ? 'Sale Date ' + (value.date ? vlMD(value.date) : value) : (field === 'sold' ? 'SOLD' : String(value))); return; }
      // Filled already: kept. Report only differences that matter (stock, make, sale date);
      // model spellings (CRV / CR-V, ACCORD / ACCORD SEDAN) are not worth an email.
      var have = field === 'saleDate' ? (vlDate(cur, opts.ymdOf, opts.year) ? vlMD(vlDate(cur, opts.ymdOf, opts.year)) : _vlStr(cur)) : _vlStr(cur);
      var want = value.date ? vlMD(value.date) : String(value);
      if ((field === 'stock' || field === 'make' || field === 'saleDate') && _vlMakeNorm(have) !== _vlMakeNorm(want)) {
        // On order on one side and a date on the other: the sale counts either way.
        if (field === 'saleDate' && (_vlKey(have) === 'on order' || want === 'ON ORDER')) return;
        problems.push({ key: 'diff|' + tab + '|' + n + '|' + field + '|' + _vlNorm(want), text: tab + ' row ' + n + ' (' + b.row.label.trim() + '): ' + ({ stock: 'Stock #', make: 'Make', saleDate: 'Sale Date' })[field] + ' on the sheet is ' + have + ', the log says ' + want + '. Sheet kept.' });
      }
    }
    fill('show');
    // (v1.8, 12/22) SALES: the report's Sales Rep, when the cell is blank or only a store
    // placeholder such as **TOYOTA**. A name not on the tab's Sales dropdown is not written.
    if (C.sales !== undefined && v.rep && (_vlBlank(r[C.sales]) || /^\*\*.*\*\*$/.test(_vlStr(r[C.sales])))) {
      var listed = vlSalesName(v.rep, opts.salesList);
      if (listed) { writes.push({ row: n, col: C.sales + 1, field: 'sales', value: listed }); ch.push('Sales ' + listed); }
      else problems.push({ key: 'rep|' + tab + '|' + _vlNorm(v.rep), text: tab + ' row ' + n + ' (' + b.row.label.trim() + '): the salesperson ' + v.rep + ' is not on the Sales dropdown list, so SALES was left as is. Add the name to the list and it will be filled on the next report.' });
    }
    // (v1.4, 12/14) Missing appointment details. Appt Made: the day before the visit. NEW/USED:
    // store letter + N or U (unknown is new); not guessed when the report has no new/used column.
    if (C.made !== undefined) fill('made', { date: vlDayBefore(v.date) });
    if (C.newUsed !== undefined) {
      var letter = vlStoreLetter(v.dealer);
      if (letter && v.nu) fill('newUsed', letter + v.nu);
      else if (letter && v.nu === null && _vlBlank(r[C.newUsed])) stats.noNewUsedColumn = true;
    }
    var onRows = v.rank >= 2 ? (stockAt[_vlNorm(v.stock)] || []) : [];
    if (onRows.length && onRows.indexOf(n) < 0) {
      stats.elsewhere = (stats.elsewhere || 0) + 1;   // this car is already on another row: leave it there
    } else if (v.rank >= 2) {
      fill('sold', 'SOLD');
      if (_vlKey(r[C.count]) !== '1') fill('count');
      fill('saleDate', v.rank === 2 ? 'ON ORDER' : { date: v.date });
      var yr = parseInt(v.year, 10);
      fill('year', isNaN(yr) ? '' : yr);
      fill('make', v.make.toUpperCase());
      fill('model', v.model.toUpperCase());
      fill('stock', v.stock ? '#' + v.stock.replace(/^#/, '') : '');
      if (!b.byPhone && ch.length) notes.push({ key: 'name|' + tab + '|' + n + '|' + v.stock, text: tab + ' row ' + n + ' (' + b.row.label.trim() + ') was matched by NAME only to ' + v.customer + ' (' + v.dealer + ', ' + vlMD(v.date) + '). Please check it.' });
    } else if (_vlKey(r[C.sold]) === 'sold' && !soldStocks[_vlNorm(r[C.stock])]) {
      // (A row whose car is sold in this report, on a later visit, is not a problem.)
      problems.push({ key: 'unsold|' + tab + '|' + n + '|' + vlDayNum(v.date), text: tab + ' row ' + n + ' (' + b.row.label.trim() + ') is marked SOLD, but the log has the visit as ' + v.result + ' (' + v.dealer + ', ' + vlMD(v.date) + '). Sheet kept.' });
    }
    if (ch.length) updated.push(tab + ' row ' + n + ' ' + b.row.label.trim() + ': ' + ch.join(', ') + '  (' + v.result + ', ' + vlMD(v.date) + ')');
  });
  if (stats.noNewUsedColumn) problems.push({ key: 'nonu|' + tab, text: 'The visit report has no New/Used column, so NEW/USED was left blank where it was missing. Add a New/Used (or Vehicle Type) column to the scheduled report and it will be filled.' });
  stats.rowsUpdated = updated.length; stats.cells = writes.length;
  return { writes: writes, problems: problems, notes: notes, updated: updated, stats: stats };
}

/** The month tab a date belongs to: {y:2026, m:12} → "DEC26". */
function vlTabName(x) { return ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][x.m - 1] + String(x.y).slice(-2); }

/** Visits grouped by month tab. */
function vlByTab(visits) {
  var out = {};
  visits.forEach(function (v) { var t = vlTabName(v.date); (out[t] = out[t] || []).push(v); });
  return out;
}

/** Gmail search for the last 7 days' attachments from the allowed senders only. */
function vlSearchQuery(senders) {
  var from = senders.map(function (s) { return 'from:' + s.trim(); }).filter(function (s) { return s.length > 5; });
  return 'has:attachment newer_than:7d' + (from.length ? ' {' + from.join(' ') + '}' : '');
}

function vlSenderAllowed(from, allowed) {
  var m = String(from || '').match(/<([^>]+)>/), addr = (m ? m[1] : String(from || '')).trim().toLowerCase();
  var dom = addr.split('@')[1] || '';
  return allowed.some(function (a) {
    a = a.trim().toLowerCase(); if (!a) return false;
    if (a.indexOf('@') >= 0) return addr === a;
    return dom === a || dom.slice(-(a.length + 1)) === '.' + a;
  });
}

/* ======================= Apps Script entry points ======================= */

/** Run once by hand: creates the label and the 30-minute timer, and checks the sheet. */
function setup() {
  _vlGmailLabel();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(30).create();
  var ss = SpreadsheetApp.openById(_vlProp('SHEET_ID') || DEFAULT_SHEET_ID);
  Logger.log('Timer set: run() every 30 minutes. Sheet: ' + ss.getName() + ' (' + ss.getSpreadsheetTimeZone() + ').');
  Logger.log('Allowed senders: ' + _vlSenders().join(', '));
}

/** Reads the new reports and logs what it WOULD write. Writes nothing, emails nothing. */
function dryRun() { return _vlProcess(true); }

/** Forget the emails already read in the last 7 days, so the next run reads them again (safe: only blanks are filled). */
// (v1.9) Opens the non-visit emails of the last 7 days again (sold logs, lead reports), so a lead
// report that arrived before v1.9 was installed is read. Run once after installing v1.9.
function rereadOtherReports() {
  var seen = _vlSeen(), n = 0;
  Object.keys(seen).forEach(function (id) { if (seen[id] === 'other') { delete seen[id]; n++; } });
  _vlSaveSeen(seen);
  Logger.log(n + ' non-visit emails will be opened again on the next run (or by dryRun now).');
}
function rereadAll() {
  PropertiesService.getScriptProperties().setProperty('VL_SEEN', '{}');
  Logger.log('Every visit report from the last 7 days will be read again on the next run (or by dryRun now).');
}

/** The timer calls this. */
function run() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try { _vlProcess(false); } finally { lock.releaseLock(); }
}

function _vlProcess(dry) {
  var seen = _vlSeen(), senders = _vlSenders(), log = [];
  // (v1.1, 12/14) Search only the allowed senders. The first dryRun searched every attachment of
  // the week, and opening each vAuto Excel report takes Google seconds: it ran for minutes.
  var threads = GmailApp.search(vlSearchQuery(senders), 0, 50);
  var msgs = [];
  threads.forEach(function (t) { t.getMessages().forEach(function (m) { if (!seen[m.getId()]) msgs.push({ m: m, t: t }); }); });
  msgs.sort(function (a, b) { return a.m.getDate() - b.m.getDate(); });

  var ss = SpreadsheetApp.openById(_vlProp('SHEET_ID') || DEFAULT_SHEET_ID);
  var tz = ss.getSpreadsheetTimeZone();
  var ymdOf = function (d) { var s = Utilities.formatDate(d, tz, 'yyyy-M-d').split('-'); return { y: +s[0], m: +s[1], d: +s[2] }; };

  msgs.forEach(function (x) {
    var m = x.m;
    var files = m.getAttachments().filter(function (a) { return /\.(csv|xlsx?)$/i.test(a.getName()); });
    if (!files.length) return;
    var visits = null, name = '', leads = null;
    files.some(function (a) {
      try {
        var values = /\.csv$/i.test(a.getName()) ? Utilities.parseCsv(a.copyBlob().getDataAsString()) : _vlValuesFromExcel(a, tz);
        // (v1.9.2) Every lead report attached to the email is read (one per store is fine).
        if (isLeadReport(values)) {
          var one = parseLeadReport(values, a.getName() + ' ' + m.getSubject());
          if (!Object.keys(one).length) log.push('  CHECK ' + a.getName() + ': a lead report, but no store name (Toyota, Honda, Kia, Lafayette, Audi) in it, its file name or the email subject. Not read.');
          leads = leads || {}; Object.keys(one).forEach(function (L) { leads[L] = one[L]; });
          name = name ? name + ', ' + a.getName() : a.getName();
          return false;
        }
        if (leads) return false;
        if (!isVisitLog(values)) return false;
        visits = parseVisits(values, ymdOf); name = a.getName(); return true;
      } catch (e) { log.push('ERROR reading ' + a.getName() + ': ' + e.message); return false; }
    });
    // Not a visit report (vAuto, sold log, ...): left for the other scripts, and remembered so
    // its Excel file is not converted again every 30 minutes.
    // (v1.3) Remembered by dryRun too (it writes nothing to the sheet): the sold logs come from
    // the same sender, and opening each one again on every dryRun took minutes.
    if (leads) {
      // (v1.9) Month to date: the month the email was sent in (the newest report is read last).
      if (!vlSenderAllowed(m.getFrom(), senders)) { log.push('SKIPPED lead report (sender not allowed): ' + m.getFrom()); if (!dry) seen[m.getId()] = 'skipped'; return; }
      var tab = vlTabName(ymdOf(m.getDate())), master = null;
      log.push(name + ': lead report, ' + Utilities.formatDate(m.getDate(), tz, 'M/d h:mm a'));
      // (v1.9.1) The Master not shared with this account stopped the whole run, visit reports too.
      // Now it is reported once and the report is tried again on every run until it is shared.
      try { master = SpreadsheetApp.openById(_vlProp('MASTER_ID') || DEFAULT_MASTER_ID); }
      catch (eM) {
        var why = 'The Master Group sheet could not be opened by ' + _vlWho() + ' (' + eM.message + '). Share it with this account as an Editor; the lead report is read again on every run until then.';
        log.push('  CHECK ' + why);
        if (!dry) { var t0 = _vlTold(); if (!t0['lead|noaccess']) { _vlAlert('Lead report: no access to the Master sheet', why); t0['lead|noaccess'] = Date.now(); _vlSaveTold(t0); } }
        return;
      }
      var lr = applyLeads(master, tab, leads, dry);
      log = log.concat(lr.log, lr.problems.map(function (p) { return '  CHECK ' + p; }));
      if (!dry) {
        seen[m.getId()] = 'leads'; x.t.addLabel(_vlGmailLabel());
        var told = _vlTold(), fresh = lr.problems.filter(function (p) { return !told['lead|' + p]; });
        if (fresh.length) { _vlAlert('Lead report: ' + fresh.length + ' to check', fresh.join('\n\n')); fresh.forEach(function (p) { told['lead|' + p] = Date.now(); }); _vlSaveTold(told); }
      }
      return;
    }
    if (!visits) { log.push('Not a visit report, ignored: ' + m.getSubject()); seen[m.getId()] = 'other'; return; }
    if (!vlSenderAllowed(m.getFrom(), senders)) {
      log.push('SKIPPED (sender not allowed): ' + m.getFrom() + ' | ' + m.getSubject());
      if (!dry) {
        seen[m.getId()] = 'skipped';
        _vlAlert('Visit log: report from an unrecognized sender', 'A visit report arrived from:\n\n  ' + m.getFrom() + '\n  Subject: ' + m.getSubject() +
          '\n\nIt was NOT read. If this is VinSolutions, add the address (or its domain) to ALLOWED_SENDERS in the script\'s Project Settings, then run rereadAll() once.');
      }
      return;
    }
    log.push(name + ': ' + visits.length + ' visits, ' + Utilities.formatDate(m.getDate(), tz, 'M/d h:mm a'));
    var res = applyVisits(ss, visits, ymdOf, dry);
    log = log.concat(res.log);
    if (!dry) {
      // A tab that could not be written (locked columns) is tried again on every run, without a
      // new email each time, until the lock is lifted: the report is not marked done.
      if (!res.blocked) { seen[m.getId()] = 'done'; x.t.addLabel(_vlGmailLabel()); }
      _vlReport(name, res);
    }
  });
  if (dry) { var keep = _vlSeen(); Object.keys(seen).forEach(function (id) { if (seen[id] === 'other') keep[id] = 'other'; }); _vlSaveSeen(keep); }
  else _vlSaveSeen(seen);
  if (!log.length) log.push('No new visit reports.');
  log.forEach(function (l) { Logger.log(l); });
  return log;
}

/** Plans and (unless dry) writes one report's visits into each month tab they belong to. */
function applyVisits(ss, visits, ymdOf, dry) {
  var groups = vlByTab(visits), out = { log: [], updated: [], problems: [], notes: [], missingTabs: [] };
  Object.keys(groups).forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh) { out.missingTabs.push(tab + ' (' + groups[tab].length + ' visits)'); out.log.push('No tab ' + tab + ': ' + groups[tab].length + ' visits not read'); return; }
    var values = sh.getDataRange().getValues(), plan;
    var salesCol = (values[0] || []).map(_vlKey).indexOf('sales');
    try { plan = planVisits(values, groups[tab], { tab: tab, ymdOf: ymdOf, year: 2000 + +tab.slice(-2), salesList: salesCol < 0 ? null : _vlSalesList(sh, salesCol + 1) }); }
    catch (e) {   // a renamed column: say which, write nothing
      out.problems.push({ key: 'cols|' + tab + '|' + e.message, text: tab + ': ' + e.message + '. Nothing was written to ' + tab + '; rename the column back, then run rereadAll() once.' });
      out.log.push(tab + ': ' + e.message); return;
    }
    out.log.push(tab + ': ' + plan.stats.matched + ' visits matched, ' + plan.stats.rowsUpdated + ' rows / ' + plan.stats.cells + ' cells to fill, ' + plan.problems.length + ' to check');
    plan.updated.forEach(function (u) { out.log.push('  ' + u); });
    plan.problems.forEach(function (p) { out.log.push('  CHECK ' + p.text); });
    if (!dry) {
      // (v1.7, 12/22) Locks are read up front: a protected range this account cannot edit is
      // skipped and named in the email. v1.5 caught the error at setValue, but Google reports a
      // lock only when writes are sent (flush), so v1.5 still crashed; v1.6 sent every cell on
      // its own and ran past the six-minute limit. Now all writes go out in one flush again.
      var locks = _vlLocks(sh), lockedCols = {}, failed = 0;
      plan.writes.forEach(function (w) {
        if (lockedCols[w.col] || locks.some(function (L) { return w.row >= L.r1 && w.row <= L.r2 && w.col >= L.c1 && w.col <= L.c2; })) {
          lockedCols[w.col] = String(values[0][w.col - 1] || ('column ' + w.col)); failed++; return;
        }
        var cell = sh.getRange(w.row, w.col);
        if (w.value && w.value.date) {
          // Noon, so no time-zone difference can move it to the day before.
          cell.setValue(new Date(w.value.date.y, w.value.date.m - 1, w.value.date.d, 12));
          cell.setNumberFormat('m/d');
        } else cell.setValue(w.value);
      });
      try { SpreadsheetApp.flush(); }
      catch (eF) {   // a lock the check above missed: nothing named, but no crash
        if (!/protect/i.test(String(eF && eF.message))) throw eF;
        lockedCols[0] = 'a locked cell (not found in Data > Protect sheets and ranges)'; failed++;
      }
      if (failed) {
        out.blocked = true;
        var names = Object.keys(lockedCols).map(function (c) { return lockedCols[c]; });
        out.log.push(tab + ': ' + failed + ' cell(s) NOT written, locked: ' + names.join(', '));
        out.problems.push({ key: 'locked|' + tab + '|' + names.join(','), text: tab + ': ' + failed + ' cell(s) were not written because these columns are locked for ' +
          _vlWho() + ': ' + names.join(', ') + '. In the sheet: Data > Protect sheets and ranges > open each range > add this account as an editor. The report is read again on every run until it goes through.' });
      }
    }
    out.updated = out.updated.concat(plan.updated);
    out.problems = out.problems.concat(plan.problems);
    out.notes = out.notes.concat(plan.notes);
  });
  return out;
}

/** One email per report: problems not reported before, then (unless SUMMARY=off) what was filled. */
function _vlReport(name, res) {
  var told = _vlTold(), fresh = res.problems.concat(res.notes).filter(function (p) { return !told[p.key]; });
  fresh.forEach(function (p) { told[p.key] = Date.now(); });
  _vlSaveTold(told);
  // No summary while a locked column holds the report back: it would come every 30 minutes.
  var wantSummary = _vlKey(_vlProp('SUMMARY')) !== 'off' && res.updated.length && !res.blocked;
  if (!fresh.length && !res.missingTabs.length && !wantSummary) return;
  var body = [];
  if (res.missingTabs.length) body.push('NO TAB FOR: ' + res.missingTabs.join(', ') + '. Create the month\'s tab, then run rereadAll() once.\n');
  var probs = res.problems.filter(function (p) { return fresh.indexOf(p) >= 0; }), names = res.notes.filter(function (p) { return fresh.indexOf(p) >= 0; });
  if (probs.length) body.push('TO CHECK (nothing written for these):\n' + probs.map(function (p) { return '  - ' + p.text; }).join('\n') + '\n');
  if (names.length) body.push('MATCHED BY NAME ONLY (written):\n' + names.map(function (p) { return '  - ' + p.text; }).join('\n') + '\n');
  if (wantSummary) body.push('UPDATED (' + res.updated.length + ' rows; only blank cells are filled):\n' + res.updated.map(function (u) { return '  - ' + u; }).join('\n'));
  _vlAlert('Visit log: ' + res.updated.length + ' rows updated' + (probs.length ? ', ' + probs.length + ' to check' : ''), name + '\n\n' + body.join('\n'));
}

/* ======================= Google services ======================= */

// Excel → a temporary Google Sheet (Drive API advanced service) → values → deleted.
function _vlValuesFromExcel(att, tz) {
  var file = Drive.Files.create({ name: 'lp-visit-tmp-' + Date.now(), mimeType: MimeType.GOOGLE_SHEETS, parents: [_vlFolder().getId()] }, att.copyBlob());
  try {
    var tmp = SpreadsheetApp.openById(file.id);
    try { tmp.setSpreadsheetTimeZone(tz); } catch (eTz) {}
    return tmp.getSheets()[0].getDataRange().getValues();
  } finally {
    try { Drive.Files.remove(file.id); } catch (e) { DriveApp.getFileById(file.id).setTrashed(true); }
  }
}
// Ranges on this tab that this account may not edit, as row/column bounds.
function _vlLocks(sh) {
  var out = [];
  try {
    var T = SpreadsheetApp.ProtectionType;
    sh.getProtections(T.RANGE).forEach(function (p) {
      if (p.canEdit()) return;
      var r = p.getRange();
      out.push({ r1: r.getRow(), r2: r.getLastRow(), c1: r.getColumn(), c2: r.getLastColumn() });
    });
    sh.getProtections(T.SHEET).forEach(function (p) {
      if (!p.canEdit()) out.push({ r1: 1, r2: 1e7, c1: 1, c2: 1e4 });
    });
  } catch (e) { Logger.log('Could not read the locks: ' + e.message); }
  return out;
}
function _vlWho() { try { return Session.getEffectiveUser().getEmail() || 'this account'; } catch (e) { return 'this account'; } }
function _vlFolder() { var it = DriveApp.getFoldersByName(VL_FOLDER); return it.hasNext() ? it.next() : DriveApp.createFolder(VL_FOLDER); }
function _vlGmailLabel() { return GmailApp.getUserLabelByName(VL_LABEL) || GmailApp.createLabel(VL_LABEL); }
function _vlProp(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function _vlSenders() { return String(_vlProp('ALLOWED_SENDERS') || VL_DEFAULT_SENDERS).split(',').map(function (s) { return s.trim(); }).filter(Boolean); }

// Emails already read (newest 300) and problems already reported (kept 60 days, in Drive: a month
// of problems is more than a script property holds).
function _vlSeen() { try { return JSON.parse(_vlProp('VL_SEEN') || '{}'); } catch (e) { return {}; } }
function _vlSaveSeen(seen) {
  var ids = Object.keys(seen); if (ids.length > 300) ids = ids.slice(ids.length - 300);
  var out = {}; ids.forEach(function (i) { out[i] = seen[i]; });
  PropertiesService.getScriptProperties().setProperty('VL_SEEN', JSON.stringify(out));
}
function _vlTold() {
  var it = _vlFolder().getFilesByName('reported.json');
  if (!it.hasNext()) return {};
  try { return JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) { return {}; }
}
function _vlSaveTold(told) {
  var cutoff = Date.now() - 60 * 864e5, out = {};
  Object.keys(told).forEach(function (k) { if (told[k] > cutoff) out[k] = told[k]; });
  var body = JSON.stringify(out), f = _vlFolder(), it = f.getFilesByName('reported.json');
  if (it.hasNext()) it.next().setContent(body); else f.createFile('reported.json', body, MimeType.PLAIN_TEXT);
}
function _vlAlert(subject, body) {
  var to = _vlProp('ALERT_EMAIL') || Session.getEffectiveUser().getEmail();
  try { MailApp.sendEmail(to, subject, body); } catch (e) { Logger.log('Email not sent: ' + e.message); }
}

// For node tests only; Apps Script ignores this.
if (typeof module !== 'undefined') module.exports = { vlHeader: vlHeader, isVisitLog: isVisitLog, vlPhone: vlPhone, vlWords: vlWords, vlDate: vlDate, vlRank: vlRank, parseVisits: parseVisits, vlSheetCols: vlSheetCols, planVisits: planVisits, vlTabName: vlTabName, vlByTab: vlByTab, vlSenderAllowed: vlSenderAllowed, vlSearchQuery: vlSearchQuery, vlStoreLetter: vlStoreLetter, vlNewUsed: vlNewUsed, vlDayBefore: vlDayBefore, vlSalesName: vlSalesName, isLeadReport: isLeadReport, parseLeadReport: parseLeadReport, applyLeads: applyLeads, applyVisits: applyVisits };
