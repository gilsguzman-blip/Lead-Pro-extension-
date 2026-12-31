/**
 * Lead Pro — vAuto Gmail inventory feed  v1.10 (sold report: new, used or certified from its "Inventory Type", and it replaces only the stores it covers; new or used from vAuto's "New/Used", never inferred; in transit from vAuto's "Tags"; engine and transmission from vAuto's "Engine" and "Transmission"; drivetrain from vAuto's "Drivetrain Type"; sheet time zone fixed; rereadAll; failed emails can be re-read; sold log by content; VinSolutions sold log and store deal logs)
 *
 * Runs inside the Gmail account that receives vAuto's scheduled inventory report (Google Apps
 * Script, free, on a 30-minute timer). For each new report email it opens the Excel attachment,
 * applies the SAME rules as the Data Tool's Inventory tab (datatool/index.html), and posts the
 * result to the proxy's existing POST /inventory. The Lot Age app and the extension read it from
 * GET /inventory as before. No worker change.
 *
 * Setup: tools/vauto-gmail-feed/README.md.
 *
 * Safety:
 *   - Only emails from ALLOWED_SENDERS are read. A report from anyone else is skipped and you get
 *     one email naming the sender, so the first vAuto email tells you exactly what to allow.
 *   - New or used is each car's own mark in vAuto (New/Used). Nothing else decides it (v1.9).
 *   - New and used are kept separately (a Drive file per pool), so a used-only report never
 *     wipes the new cars, or the other way round. A sold report replaces only the stores in it; one
 *     that leaves stores out, or has no Inventory Type, gets you one email a day (v1.10). Ages from an older pool are carried forward to
 *     the newest report's date so every unit's age is as of the same day.
 *   - A store whose count drops below half of its last count is NOT published (a broken or
 *     filtered export must not empty a store); you get an email. Set FORCE_NEXT=true to accept it.
 *   - If no report has been published for 26 hours you get one email a day saying so.
 *
 * Script properties (Project Settings -> Script properties):
 *   LICENSE_KEY      required. Any active Lead Pro license key (POST /inventory checks it).
 *   ALLOWED_SENDERS  comma list of addresses or domains. Default: vauto.com, coxautoinc.com,
 *                    coxautomotive.com, vinsolutions.com, reportscheduler@motosnap.com.
 *   ALERT_EMAIL      where alerts go. Default: this account.
 *   ENDPOINT         default https://leadpro-proxy.gilsguzman.workers.dev/inventory
 *   FORCE_NEXT       "true" to accept the next report even if a store's count dropped by half.
 */

// Same five rooftops as the Data Tool's DEALER_MAP (tests/vauto-gmail-feed.test.js checks this).
var DEALER_MAP = {"Community Toyota TX":["6189","Toyota Baytown"],"Community Kia TX":["6190","Kia Baytown"],"Community Honda TX":["6191","Honda Baytown"],"Community Honda of Lafayette":["24399","Honda Lafayette"],"Audi Lafayette":["21135","Audi Lafayette"]};
var INV_SAFE = ["stock","vin","vehicle","year","make","model","condition","certified","class","body","color","interior","drive","engine","transmission","inTransit","odometer","daysOnLot","price"];
// (v1.6, 12/3) vAuto's "Drivetrain Type" column: FWD, AWD, 4WD or RWD. Anything else is left out (null), never guessed.
function _drive(v) {
  var t = String(v === null || v === undefined ? '' : v).trim().toUpperCase().replace(/\s+/g, '');
  if (/^(AWD|4WD|FWD|RWD)$/.test(t)) return t;
  if (/^(ALLWHEEL(DRIVE)?|E-?AWD|SH-AWD)$/.test(t)) return 'AWD';
  if (/^(4X4|FOURWHEEL(DRIVE)?)$/.test(t)) return '4WD';
  if (/^FRONTWHEEL(DRIVE)?$/.test(t)) return 'FWD';
  if (/^REARWHEEL(DRIVE)?$/.test(t)) return 'RWD';
  return null;
}
// (v1.7, 12/4) vAuto's "Engine" ("3.5L V6 DOHC 24V", "1.5T I4 DOHC 16V Turbocharged VTEC", sometimes only "I4" or "V6") and
// "Transmission" ("CVT", "10-Speed Automatic", "6-Speed Manual") columns, kept as vAuto writes them: spaces collapsed, at most
// 80 characters, null when empty. Owner, 12/4: "I added engine to the reports". (The report's "Disp" column is the disposition --
// Retail or Wholesale -- not the displacement, and is not read.)
function _spec(v) { var s = _str(v); return s ? s.replace(/\s+/g, ' ').slice(0, 80) : null; }
// (v1.8, 12/22) vAuto's "Tags" column: a car tagged In-Transit ("In-Transit", "in-transit ", "in-transit,in-transit ")
// is on its way and not on the lot yet. Owner, 12/22: "some vehicles show in stock but are still technically in
// transit". Only the tag is read (never the other tags); the unit carries inTransit: true, and nothing otherwise.
function _inTransit(v) { return /\bin[\s-]?transit\b/i.test(String(v === null || v === undefined ? '' : v)); }
// (v1.9, 12/23) vAuto's "New/Used" column (N or U), car by car. Owner, 12/23: "I added New/Used to the vAuto feed report. No more
// guessing by other means." The miles, the certified rate, the model years and the word NEW in the file's name decided it before,
// for a whole report at a time. Now nothing else does: a report without the column is refused, and a car whose mark is blank or
// unreadable is left out and named in an email, never assumed.
function _newUsed(v) {
  var t = String(v === null || v === undefined ? '' : v).trim().toUpperCase();
  return (t === 'N' || t === 'NEW') ? 'new' : (t === 'U' || t === 'USED') ? 'used' : null;
}
var REQUIRED_COLUMNS = ['Dealer Name', 'VIN', 'Stock #', 'Vehicle', 'Age', 'New/Used'];
// (12/1) Gil's scheduled VinSolutions "Sold Log" report arrives from reportscheduler@motosnap.com
// (that exact address only, not the whole domain).
var DEFAULT_SENDERS = 'vauto.com,coxautoinc.com,coxautomotive.com,vinsolutions.com,reportscheduler@motosnap.com';
var DEFAULT_ENDPOINT = 'https://leadpro-proxy.gilsguzman.workers.dev/inventory';
var LABEL_DONE = 'LP processed';
var LABEL_SKIPPED = 'LP skipped';
var CACHE_FOLDER = 'Lead Pro inventory feed';
var TZ = 'America/Chicago';

/**
 * The two reports vAuto sends (Gil, 11/29): "Merch w Gap PT AT CG CC NEW" and "Merch w Gap PT AT CG CC".
 * Spaces and underscores are the same (a downloaded copy is "Merch_w_Gap_..."), case does not matter, and a
 * date or "(1)" after the name is fine. Any other attachment is ignored, even from vAuto. The name only says
 * that this is an inventory report; (v1.9) which cars are new comes from each car's New/Used mark.
 */
function isInventoryReportName(name) {
  var n = String(name || '').replace(/\.(xlsx?|csv)$/i, '').replace(/[_\s]+/g, ' ').trim().toLowerCase();
  return n.indexOf('merch w gap pt at cg cc') === 0;
}
// VinSolutions' sold log: "SoldLogExport_2026-11-30_1.csv".
function isSoldLogName(name) { return /^soldlog ?export.*\.csv$/i.test(String(name || '').replace(/_/g, ' ')); }

/* ======================= entry points ======================= */

/** Run once by hand: creates the labels, the 30-minute timer, and checks the settings. */
function setup() {
  _label(LABEL_DONE); _label(LABEL_SKIPPED); _folder();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(30).create();
  var key = _prop('LICENSE_KEY');
  Logger.log('Timer set: run() every 30 minutes. LICENSE_KEY ' + (key ? 'is set.' : 'IS MISSING: add it in Project Settings -> Script properties.'));
  Logger.log('Allowed senders: ' + _senders().join(', '));
}

/** Read the reports and log what WOULD be published. Posts nothing, labels nothing. */
function dryRun() { return _process(true).concat(_processDeals(true)); }

/** After adding a sender to ALLOWED_SENDERS: forget the skipped emails so the next run reads them. */
// (v1.4, 12/1) Also forgets emails that FAILED to read ("Drive is not defined" before the Drive
// service was added): after fixing the cause, reread() and they are read on the next run.
function reread() {
  var seen = _seen(), n = 0;
  Object.keys(seen).forEach(function (id) { if (seen[id] === 'skipped' || seen[id] === 'error') { delete seen[id]; n++; } });
  _saveSeen(seen); Logger.log(n + ' skipped or failed email(s) will be read on the next run (or by dryRun now).');
}

/**
 * (v1.5) Forget EVERY email read in the last 7 days, so the next run (or dryRun) reads them all
 * again. For when an earlier version marked emails done that it could not read (12/1: "Drive is
 * not defined" before the Drive service was added). Safe: inventory reports are re-read oldest
 * first, and sold logs merge with the history.
 */
function rereadAll() {
  var n = Object.keys(_seen()).length;
  PropertiesService.getScriptProperties().setProperty('SEEN', '{}');
  Logger.log(n + ' email(s) forgotten: everything from the last 7 days will be read again on the next run (or by dryRun now).');
}

/** The timer calls this. */
function run() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try { _process(false); _staleCheck(); _processDeals(false); }
  finally { lock.releaseLock(); }
}

/* ======================= main flow ======================= */

function _process(dry) {
  var done = _label(LABEL_DONE), skipped = _label(LABEL_SKIPPED);
  // Done is tracked PER EMAIL, not by label. vAuto sends the same subject every day, Gmail files
  // those in one conversation, and a label is per conversation: excluding labeled threads would
  // have read the first report and ignored every one after it. Labels are only for you to see.
  var seen = _seen();
  var threads = GmailApp.search('has:attachment newer_than:7d', 0, 50);
  var senders = _senders();
  var cache = _readCache();
  var changed = false, log = [];

  // Oldest first, so a newer report always wins.
  var msgs = [];
  threads.forEach(function (t) { t.getMessages().forEach(function (m) { if (!seen[m.getId()]) msgs.push({ m: m, t: t }); }); });
  msgs.sort(function (a, b) { return a.m.getDate() - b.m.getDate(); });

  msgs.forEach(function (x) {
    var m = x.m;
    // (v1.3, 12/1) Gil's scheduled VinSolutions report may not be named "SoldLogExport...csv" and
    // may come as Excel: any CSV or Excel attachment is a candidate, and the sold log is known by
    // its columns (SoldStatus, VehicleVIN), not its name. vAuto reports are still known by name.
    var sheets = m.getAttachments().filter(function (a) { return /\.(csv|xlsx?)$/i.test(a.getName()); });
    if (!sheets.length) return;
    var from = m.getFrom();
    if (!senderAllowed(from, senders)) {
      log.push('SKIPPED (sender not allowed): ' + from + ' | ' + m.getSubject());
      if (!dry) {
        x.t.addLabel(skipped); seen[m.getId()] = 'skipped';
        _alert('Lead Pro feed: report from an unrecognized sender',
          'A spreadsheet arrived from:\n\n  ' + from + '\n  Subject: ' + m.getSubject() + '\n  File: ' + sheets.map(function (a) { return a.getName(); }).join(', ') +
          '\n\nIt was NOT published. If this is vAuto, add the address (or its domain) to ALLOWED_SENDERS in the script\'s Project Settings, then run reread() once so skipped emails are read again.');
      }
      return;
    }
    var day = Utilities.formatDate(m.getDate(), TZ, 'yyyy-MM-dd');
    var failed = false;
    sheets.forEach(function (a) {
      try {
        var isCsv = /\.csv$/i.test(a.getName()), named = !isCsv && isInventoryReportName(a.getName());
        var rows = null;
        if (!named) {
          // Any other spreadsheet that is not a sold log is ignored quietly (no alert).
          try { rows = isCsv ? rowsFromValues(Utilities.parseCsv(a.copyBlob().getDataAsString())) : _rowsFromAttachment(a); } catch (eRows) { rows = null; }
          if (!isSoldLogRows(rows)) { log.push(a.getName() + ': not a vAuto report or a sold log, ignored'); return; }
          var sold = parseSoldLog(rows);
          cache.sold = mergeSold(cache.sold, sold, day);
          var notes = soldNotes(sold, cache.sold.kept);
          log.push(a.getName() + ' (' + day + '): sold log, ' + sold.length + ' cars; ' + cache.sold.units.length + ' kept with history, newest sale ' + (cache.sold.through || 'none') + (notes.length ? ' | ' + notes.join(' ') : ''));
          if (notes.length && !dry && _prop('SOLD_ALERTED') !== day) {
            PropertiesService.getScriptProperties().setProperty('SOLD_ALERTED', day);
            _alert('Lead Pro feed: the sold report is incomplete', a.getName() + '\n\n' + notes.join('\n\n') + '\n\nFix the saved report in VinSolutions; the next one will fill it in.');
          }
          changed = true;
          return;
        }
        rows = _rowsFromAttachment(a);
        var res = normalizeRows(rows, day);
        var line = a.getName() + ' (' + day + '): ' + res.stats.new + ' new and ' + res.stats.used + ' used kept of ' + res.stats.rows + ' rows, ' + Object.keys(res.stores).length + ' stores';
        var held = [];
        splitByKind(res).forEach(function (part) {
          var rejected = guardCounts(cache[part.pool], part, _prop('FORCE_NEXT') === 'true');
          Object.keys(rejected).forEach(function (did) { held.push(rejected[did]); delete part.stores[did]; });
          if (Object.keys(part.stores).length) { cache[part.pool] = mergePool(cache[part.pool], part); changed = true; }
        });
        if (held.length) {
          line += ' | HELD BACK: ' + held.join('; ');
          if (!dry) _alert('Lead Pro feed: a store\'s count dropped by half, not published', line + '\n\nThe rest of the report was published. If the drop is real, set FORCE_NEXT=true in Script properties; the next report will be accepted as is.');
        }
        if (res.unmarked.length) {
          line += ' | LEFT OUT, no New/Used mark: ' + res.unmarked.join(', ');
          if (!dry) _alert('Lead Pro feed: ' + res.unmarked.length + ' car(s) with no New/Used mark, not published', a.getName() + '\n\nThese cars have a blank or unreadable New/Used in vAuto, so they were left out rather than guessed:\n\n  ' + res.unmarked.join('\n  ') + '\n\nThe rest of the report was published. Set New/Used on them in vAuto and the next report will carry them.');
        }
        log.push(line);
      } catch (e) {
        failed = true;
        log.push('ERROR ' + a.getName() + ': ' + e.message);
        if (!dry) _alert('Lead Pro feed: could not read a vAuto report', a.getName() + '\nSubject: ' + m.getSubject() + '\n\n' + e.message + '\n\nNothing from this file was published; the last good inventory stays live.');
      }
    });
    // An email with a file that failed to read is remembered as 'error' (one alert, no repeats),
    // so reread() can bring it back once the cause is fixed.
    if (!dry) { if (!failed) x.t.addLabel(done); seen[m.getId()] = failed ? 'error' : 'done'; }
  });
  if (!dry) _saveSeen(seen);

  if (changed) {
    var payload = combinePools(cache);
    log.push('PUBLISH ' + payload.generated + ': ' + Object.keys(payload.stores).map(function (d) { return payload.stores[d].store + ' ' + payload.stores[d].count; }).join(', '));
    if (!dry) {
      _post(payload);
      _writeCache(cache);
      PropertiesService.getScriptProperties().setProperty('LAST_PUBLISHED', String(Date.now()));
      if (_prop('FORCE_NEXT') === 'true') PropertiesService.getScriptProperties().deleteProperty('FORCE_NEXT');
    }
  }
  if (!log.length) log.push('No new reports.');
  log.forEach(function (l) { Logger.log(l); });
  return log;
}

function _staleCheck() {
  var last = Number(_prop('LAST_PUBLISHED') || 0);
  if (!last || Date.now() - last < 26 * 3600 * 1000) return;
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (_prop('STALE_ALERTED') === today) return;
  PropertiesService.getScriptProperties().setProperty('STALE_ALERTED', today);
  _alert('Lead Pro feed: no vAuto report in over a day',
    'The last inventory was published ' + Utilities.formatDate(new Date(last), TZ, 'EEE MMM d, h:mm a') +
    '. The app still shows that copy with its date. Check that the vAuto schedule is still sending to this address.');
}

/* ======================= pure logic (tested in node) ======================= */

function _num(v) { if (v == null || v === '') return null; var f = Number(v); return isNaN(f) ? null : f; }
function _int(v) { var f = _num(v); return f === null ? null : Math.round(f); }
function _str(v) { if (v == null) return null; var s = String(v).trim(); return (!s || s.toLowerCase() === 'nan') ? null : s; }
function _get(row, key) {
  if (key in row) return row[key];
  var w = key.toLowerCase().replace(/\s+/g, ' ');
  for (var k in row) if (k.toLowerCase().replace(/\s+/g, ' ') === w) return row[k];
  return undefined;
}
function _parseVehicle(s) {
  var t = (s || '').split(/\s+/).filter(Boolean), y = null, mk = null, md = null, rest = t;
  if (t.length && /^\d{4}$/.test(t[0])) { y = +t[0]; rest = t.slice(1); }
  if (rest.length) { mk = rest[0]; md = rest.slice(1).join(' ') || null; }
  return [y, mk, md];
}

/** Sheet values (array of arrays) -> row objects keyed by the header row (the first row with a VIN column). */
// (11/30) Audi stock # 240057 is a number formatted as a DATE in vAuto's Excel file. SheetJS (the
// Data Tool) reads the number; Google Sheets hands back a Date (year 2557). In any column that is
// not a date, a Date goes back to the number it was.
var DATE_COLUMNS = ['deleted date', 'created', 'last $ change', 'solddate', 'leadcreateddate'];
function _undate(header, v) {
  if (!(v instanceof Date) || DATE_COLUMNS.indexOf(String(header).trim().toLowerCase()) >= 0) return v;
  var ms = Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes(), v.getSeconds()) - Date.UTC(1899, 11, 30);
  var n = ms / 86400000;
  return Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : n;
}
function rowsFromValues(values) {
  var h = -1;
  for (var i = 0; i < Math.min(values.length, 15); i++) {
    if (values[i].some(function (c) { var v = String(c).trim().toLowerCase(); return v === 'vin' || v === 'vehiclevin' || v === 'stock number'; })) { h = i; break; }
  }
  if (h < 0) throw new Error('No header row with a VIN (or Stock Number) column in the first 15 rows.');
  var head = values[h].map(function (c) { return String(c).trim(); });
  var out = [];
  for (var r = h + 1; r < values.length; r++) {
    var o = {}, any = false;
    head.forEach(function (k, j) { if (!k) return; var v = _undate(k, values[r][j]); if (v === '') v = null; if (v !== null) any = true; o[k] = v; });
    if (any) out.push(o);
  }
  return out;
}

/** The Data Tool's Inventory "Normalize" step, unit for unit. */
function normalizeRows(rows, day) {
  if (!rows.length) throw new Error('The sheet has no rows.');
  var missing = REQUIRED_COLUMNS.filter(function (c) { return _get(rows[0], c) === undefined; });
  if (missing.length) throw new Error('Missing column(s): ' + missing.join(', ') + '. The vAuto report layout changed.');
  if (!rows.some(function (r) { return _newUsed(_get(r, 'New/Used')); })) throw new Error('The New/Used column has no N or U in it.');
  var stores = {}, unmarked = [], stats = { rows: rows.length, kept: 0, other: 0, deleted: 0, new: 0, used: 0 };
  rows.forEach(function (r) {
    var dealer = _str(_get(r, 'Dealer Name'));
    if (!dealer || !(dealer in DEALER_MAP)) { stats.other++; return; }
    if (_str(_get(r, 'Deleted Date'))) { stats.deleted++; return; }
    var vin = _str(_get(r, 'VIN')), stock = _str(_get(r, 'Stock #'));
    if (!vin && !stock) return;
    var certified = String(_get(r, 'Certified') || '').trim().toLowerCase() === 'yes';
    var kind = _newUsed(_get(r, 'New/Used'));
    if (!kind) { unmarked.push(DEALER_MAP[dealer][1] + ' ' + (stock || vin)); return; }
    var condition = (kind === 'used' && certified) ? 'cpo' : kind;
    var veh = _str(_get(r, 'Vehicle')), pv = _parseVehicle(veh);
    var price = _int(_get(r, 'Price')); if (price === null) price = _int(_get(r, 'AskingPrice'));
    var unit = { stock: stock, vin: vin, vehicle: veh, year: pv[0], make: pv[1], model: pv[2], condition: condition, certified: certified,
      class: _str(_get(r, 'Class')), body: _str(_get(r, 'Body')), color: _str(_get(r, 'Color')), interior: _str(_get(r, 'Interior')),
      drive: _drive(_get(r, 'Drivetrain Type')), engine: _spec(_get(r, 'Engine')), transmission: _spec(_get(r, 'Transmission')),
      odometer: _int(_get(r, 'Odometer')), daysOnLot: _int(_get(r, 'Age')), price: price };
    if (_inTransit(_get(r, 'Tags'))) unit.inTransit = true;
    Object.keys(unit).forEach(function (k) { if (INV_SAFE.indexOf(k) < 0) throw new Error('non-safe field leaked: ' + k); });
    var dm = DEALER_MAP[dealer], did = dm[0];
    (stores[did] = stores[did] || { store: dm[1], units: {} }).units[vin || stock] = unit;
    stats.kept++; stats[kind]++;
  });
  Object.keys(stores).forEach(function (d) { var u = stores[d].units; stores[d].units = Object.keys(u).map(function (k) { return u[k]; }); });
  return { day: day, stores: stores, stats: stats, unmarked: unmarked };
}

/**
 * (v1.9) Which of the two kept lists a report replaces: the new cars, the used ones, or both when one report carries both.
 * A few cars of the other kind in a report (under a tenth) stay with it, each with its own mark: three new cars in the used
 * report must not replace the whole list of new ones.
 */
function splitByKind(res) {
  var n = res.stats.new, u = res.stats.used, all = n + u;
  if (!all) return [];
  if (Math.min(n, u) * 10 < all) return [{ pool: n >= u ? 'new' : 'used', day: res.day, stores: res.stores }];
  return ['new', 'used'].map(function (p) {
    var part = { pool: p, day: res.day, stores: {} };
    Object.keys(res.stores).forEach(function (d) {
      var units = res.stores[d].units.filter(function (x) { return (x.condition === 'new') === (p === 'new'); });
      if (units.length) part.stores[d] = { store: res.stores[d].store, units: units };
    });
    return part;
  });
}

/** Stores whose count fell below half of the last good count (last count >= 20). {did: reason} */
function guardCounts(prev, res, force) {
  var out = {};
  if (force || !prev) return out;
  Object.keys(res.stores).forEach(function (did) {
    var before = prev.stores[did] ? prev.stores[did].units.length : 0, now = res.stores[did].units.length;
    if (before >= 20 && now < before / 2) out[did] = res.stores[did].store + ' ' + res.pool + ' ' + before + ' -> ' + now;
  });
  return out;
}

/** A report replaces its pool for the stores it carries; other stores keep their last copy. */
function mergePool(prev, res) {
  var next = { stores: {} };
  if (prev) Object.keys(prev.stores).forEach(function (d) { next.stores[d] = prev.stores[d]; });
  Object.keys(res.stores).forEach(function (d) { next.stores[d] = { store: res.stores[d].store, day: res.day, units: res.stores[d].units }; });
  return next;
}

function _days(a, b) {
  var pa = String(a).split('-'), pb = String(b).split('-');
  return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
}

/**
 * New + used -> the payload POST /inventory takes (the Data Tool's shape). The blob carries one
 * date, so every unit's age is moved to the newest report's day: a used car that was 30 days old
 * in yesterday's used report is 31 in today's blob.
 */
function combinePools(cache) {
  var latest = null;
  if (!cache.new && !cache.used && cache.sold) latest = cache.sold.through ? cache.sold.through.slice(0, 10) : null;
  ['new', 'used'].forEach(function (p) { if (cache[p]) Object.keys(cache[p].stores).forEach(function (d) { var day = cache[p].stores[d].day; if (!latest || day > latest) latest = day; }); });
  var stores = {};
  ['new', 'used'].forEach(function (p) {
    if (!cache[p]) return;
    Object.keys(cache[p].stores).forEach(function (did) {
      var s = cache[p].stores[did], shift = Math.max(0, _days(s.day, latest));
      var tgt = stores[did] = stores[did] || { store: s.store, units: {} };
      s.units.forEach(function (u) {
        var c = {}; Object.keys(u).forEach(function (k) { c[k] = u[k]; });
        if (c.daysOnLot !== null && c.daysOnLot !== undefined) c.daysOnLot += shift;
        tgt.units[c.vin || c.stock] = c;
      });
    });
  });
  var out = { generated: latest, type: 'inventory', source: 'vAuto scheduled report (Gmail feed)', storeUnitCounts: {}, stores: {} };
  // The sold log rides along as its own entry (GET /inventory?dealer=soldlog). The extension only
  // ever asks for its own store id, so it never sees this.
  if (cache.sold && cache.sold.units) out.stores[SOLDLOG_ID] = { store: 'Sold log', count: cache.sold.units.length, units: cache.sold.units };
  Object.keys(stores).forEach(function (did) {
    var units = Object.keys(stores[did].units).map(function (k) { return stores[did].units[k]; });
    var cond = {}; units.forEach(function (u) { cond[u.condition] = (cond[u.condition] || 0) + 1; });
    out.stores[did] = { store: stores[did].store, count: units.length, units: units };
    out.storeUnitCounts[did] = { store: stores[did].store, units: units.length, priced: units.filter(function (u) { return u.price !== null; }).length, conditions: cond };
  });
  return out;
}

/* SOLDLOG-BEGIN — identical in datatool/index.html and tools/vauto-gmail-feed/Code.gs (tested) */
// VinSolutions sold log -> one record per car. Kept: VIN, stock, year/make/model, new/used,
// status, sold date. NOTHING about the customer (name, phone, email, address), the deal (number,
// price, gross) or the salesperson.
var SOLDLOG_ID = 'soldlog';
var SOLD_SAFE = ['vin', 'stock', 'store', 'vehicle', 'year', 'make', 'model', 'condition', 'status', 'statusText', 'soldDate'];
// (12/1) The emailed VinSolutions report (e.g. "Report-2458.xlsx") is a second layout: Dealer, Stock
// Number, Year, Make, Model, Trim, Sold Date, Lead Status, Lead Status Type, Sold Datetime. It has the
// store but no VIN. Its dealer names -> store ids; any other dealer (Holmes Honda) is dropped. (12/23)
// It now carries "Inventory Type": New, Used, Certified, or Unknown.
var SOLD_DEALERS = { 'community toyota': '6189', 'community toyota tx': '6189', 'community kia': '6190', 'community kia tx': '6190',
  'community honda': '6191', 'community honda tx': '6191', 'community honda lafayette': '24399', 'community honda of lafayette': '24399', 'audi lafayette': '21135' };
function _slFirst(row, keys) { for (var i = 0; i < keys.length; i++) { var v = _slGet(row, keys[i]); if (v !== undefined) return v; } return undefined; }
function _slFirstValue(row, keys) { for (var i = 0; i < keys.length; i++) { var v = _slGet(row, keys[i]); if (v != null && String(v).trim() !== '') return v; } return null; }
function _slHas(row, keys) { return keys.some(function (k) { return _slGet(row, k) !== undefined; }); }
var SL_STATUS = ['SoldStatus', 'Lead Status'], SL_DATE = ['SoldDate', 'Sold Datetime', 'Sold Date'], SL_VIN = ['VehicleVIN', 'VIN'],
  SL_STOCK = ['VehicleStockNumber', 'Stock Number'], SL_YEAR = ['VehicleYear', 'Year'], SL_MAKE = ['VehicleMake', 'Make'], SL_MODEL = ['VehicleModel', 'Model'],
  SL_TYPE = ['InventoryType', 'Inventory Type'];
// (12/23) New, used or certified is the log's own mark and nothing else: the stock number and the model
// year decided it before. No mark, or Unknown: null, never guessed. Owner: "No more guessing by other means."
function _slCondition(it) {
  it = String(it === null || it === undefined ? '' : it).trim().toUpperCase();
  if (it === 'N' || it === 'NEW') return 'new';
  if (it === 'U' || it === 'USED') return 'used';
  return (it === 'C' || it === 'CERTIFIED') ? 'cpo' : null;
}
var SOLD_STATUS = { 'delivered': 'sold', 'pending finance': 'pending', 'on order': 'onorder' };
var SOLD_KEEP_DAYS = 60;
function _slStr(v) { if (v == null) return null; var s = String(v).trim(); return s ? s : null; }
function _slGet(row, key) {
  if (key in row) return row[key];
  var w = key.toLowerCase();
  for (var k in row) if (String(k).trim().toLowerCase() === w) return row[k];
  return undefined;
}
// The sold date -> "2026-11-28T21:24". (11/30) The second upload of the day published 552 cars
// with NO date: that export wrote its dates in a form the first reader did not know. Read every
// form an export or Excel produces: 11/28/2026 21:24, 11/28/2026 9:24 PM, 11/28/26, 2026-11-28
// 21:24:00, 2026-11-28T21:24, Nov 28 2026 9:24 PM, an Excel date number, a Date.
var _SL_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function _slDate(v) {
  var p2 = function (x) { return ('0' + x).slice(-2); };
  if (typeof v === 'string' && /^\d{5}(\.\d+)?$/.test(v.trim())) v = Number(v.trim());
  if (typeof v === 'number' && v > 20000 && v < 80000) { var u = new Date(Math.round((v - 25569) * 86400000)); return u.getUTCFullYear() + '-' + p2(u.getUTCMonth() + 1) + '-' + p2(u.getUTCDate()) + 'T' + p2(u.getUTCHours()) + ':' + p2(u.getUTCMinutes()); }
  // A Date comes from a spreadsheet opened in Google Sheets, in the script's own time zone: its
  // local parts are the time as written in the file.
  if (v instanceof Date) return isNaN(v) ? null : v.getFullYear() + '-' + p2(v.getMonth() + 1) + '-' + p2(v.getDate()) + 'T' + p2(v.getHours()) + ':' + p2(v.getMinutes());
  var t = String(v || '').trim(), y, mo, d, rest, m;
  if ((m = t.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2}|\d{4})(?![0-9])(.*)$/))) { mo = +m[1]; d = +m[2]; y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; rest = m[4]; }
  else if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?![0-9])(.*)$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4]; }
  else if ((m = t.match(/^(?:[a-z]+,?\s+)?([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?![0-9])(.*)$/i)) && _SL_MON[m[1].toLowerCase()]) { mo = _SL_MON[m[1].toLowerCase()]; d = +m[2]; y = +m[3]; rest = m[4]; }
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  var h = 0, mi = 0, tm = String(rest || '').match(/(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([ap])?\.?m?\.?/i);
  if (tm) { h = +tm[1]; mi = +tm[2]; if (tm[3]) { var pm = tm[3].toLowerCase() === 'p'; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; } }
  if (h > 23 || mi > 59) { h = 0; mi = 0; }
  return y + '-' + p2(mo) + '-' + p2(d) + 'T' + p2(h) + ':' + p2(mi);
}
function isSoldLogRows(rows) {
  if (!rows || !rows.length) return false;
  var r = rows[0];
  return (_slGet(r, 'VehicleVIN') !== undefined && _slGet(r, 'SoldStatus') !== undefined) ||
         (_slGet(r, 'Stock Number') !== undefined && _slGet(r, 'Lead Status') !== undefined && _slHas(r, ['Sold Datetime', 'Sold Date']));
}
function _slKey(u) { return u.vin || ('#' + (u.store || '') + '#' + u.stock); }
function parseSoldLog(rows) {
  if (!rows.length) throw new Error('The sold log has no rows.');
  var r0 = rows[0], missing = [];
  if (!_slHas(r0, SL_STATUS)) missing.push('SoldStatus');
  if (!_slHas(r0, SL_DATE)) missing.push('SoldDate');
  if (!_slHas(r0, SL_VIN) && !_slHas(r0, SL_STOCK)) missing.push('VehicleVIN', 'VehicleStockNumber');
  if (!_slHas(r0, SL_VIN) && _slHas(r0, ['VehicleVIN', 'SoldStatus'])) missing.push('VehicleVIN');
  if (!_slHas(r0, SL_STOCK) && _slHas(r0, ['VehicleVIN', 'SoldStatus'])) missing.push('VehicleStockNumber');
  missing = missing.filter(function (c, i) { return missing.indexOf(c) === i; });
  if (missing.length) throw new Error('Sold log is missing column(s): ' + missing.join(', ') + '.');
  var byKey = {};
  rows.forEach(function (r) {
    var vin = _slStr(_slFirst(r, SL_VIN)), stock = _slStr(_slFirst(r, SL_STOCK));
    if (!vin && !stock) return;
    // The report also lists open leads ("Active Lead", type Active): only sales count.
    var lst = _slGet(r, 'Lead Status Type');
    if (lst !== undefined && String(lst || '').trim().toLowerCase() !== 'sold') return;
    var store = null, dealer = _slGet(r, 'Dealer');
    if (dealer !== undefined) {
      store = SOLD_DEALERS[String(dealer || '').trim().toLowerCase().replace(/\s+/g, ' ')] || null;
      if (!store) return;                                     // not one of the five Community stores
    }
    var statusText = _slStr(_slFirst(r, SL_STATUS)) || '';
    var y = parseInt(_slFirst(r, SL_YEAR), 10), year = isNaN(y) ? null : y;
    var make = _slStr(_slFirst(r, SL_MAKE)), model = _slStr(_slFirst(r, SL_MODEL)), trim = _slStr(_slGet(r, 'Trim'));
    if (model && trim) model = model + ' ' + trim;
    var soldDate = _slDate(_slFirstValue(r, SL_DATE));
    var rec = { vin: vin ? vin.toUpperCase() : null, stock: stock ? stock.toUpperCase() : null, store: store, vehicle: [year, make, model].filter(function (x) { return x; }).join(' ') || null,
      year: year, make: make, model: model, condition: _slCondition(_slFirst(r, SL_TYPE)),
      status: SOLD_STATUS[statusText.toLowerCase()] || 'other', statusText: statusText, soldDate: soldDate };
    Object.keys(rec).forEach(function (k) { if (SOLD_SAFE.indexOf(k) < 0) throw new Error('non-safe sold field: ' + k); });
    var key = _slKey(rec);
    if (!byKey[key] || String(rec.soldDate) > String(byKey[key].soldDate)) byKey[key] = rec;
  });
  var out = Object.keys(byKey).map(function (k) { return byKey[k]; });
  // A sold log whose dates cannot be read is refused, never published: without dates nobody can
  // tell how current it is, and it would replace the dated history.
  var undated = out.filter(function (r) { return !r.soldDate; });
  if (out.length && undated.length > out.length * 0.1) {
    var sample = '';
    for (var i = 0; i < rows.length && !sample; i++) { var sv = _slFirstValue(rows[i], SL_DATE); if (sv != null) sample = String(sv); }
    throw new Error('Could not read the SoldDate of ' + undated.length + ' of ' + out.length + ' cars (it reads "' + sample + '"). Nothing was published. Send this file to Lead Pro support.');
  }
  return out;
}
// The sold log is month to date, so on the 1st it holds one day. History is kept so a car
// delivered on the 28th still reads as sold on the 2nd. Inside the dates the new log covers, the
// new log is the truth: a Pending Finance deal that is gone from it fell through, and that car is
// available again. Records older than 60 days are dropped.
// (12/23) That is per store. A report that names its stores speaks only for those: one saved with a single
// dealer picked would have erased the other four stores' month and put their sold cars back on the lot. The
// stores it left out keep what was on file, and `kept` names them.
function mergeSold(prev, units, today) {
  var dates = units.map(function (u) { return u.soldDate; }).filter(Boolean).sort();
  var from = dates.length ? dates[0] : null;
  var cut = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) - SOLD_KEEP_DAYS * 86400000).toISOString().slice(0, 10);
  var byKey = {}, covers = {}, all5 = units.some(function (u) { return !u.store; }), kept = {};
  var mark = {};
  units.forEach(function (u) { covers[u.store] = true; });
  ((prev && prev.units) || []).forEach(function (u) {
    if (u.condition) mark[_slKey(u)] = u.condition;
    if (!u.soldDate || u.soldDate < cut) return;
    if (from && u.soldDate >= from) {
      if (all5 || !u.store || covers[u.store]) return;
      kept[u.store] = true;
    }
    byKey[_slKey(u)] = u;
  });
  units.forEach(function (u) {
    var k = _slKey(u);
    // A car with no mark in this report keeps the one on file.
    if (!u.condition && mark[k]) u = Object.assign({}, u, { condition: mark[k] });
    // An undated record never replaces a dated one ("null" sorts after every date as text).
    if (!byKey[k] || (u.soldDate && (!byKey[k].soldDate || u.soldDate >= byKey[k].soldDate))) byKey[k] = u;
  });
  var all = Object.keys(byKey).map(function (k) { return byKey[k]; });
  var through = all.map(function (u) { return u.soldDate; }).filter(Boolean).sort().pop() || null;
  return { through: through, units: all, kept: Object.keys(kept) };
}
// (12/23) What to tell the owner about a sold report: stores it left out, or no new/used in it at all.
function soldNotes(units, kept) {
  var out = [], label = {};
  Object.keys(DEALER_MAP).forEach(function (d) { label[DEALER_MAP[d][0]] = DEALER_MAP[d][1]; });
  if (kept && kept.length) out.push('It has no sales for ' + kept.map(function (s) { return label[s] || s; }).join(', ') + '. Sales already on file there were kept, but new ones are missing until the report covers every store.');
  if (units.length && !units.some(function (u) { return u.condition; })) out.push('It has no Inventory Type (New, Used, Certified), so its cars carry no new or used.');
  return out;
}
/* SOLDLOG-END */

/* ---- store deal logs (Google Sheets) ---- */
// (v1.2, 11/30) The Lafayette deal log, "NOVEMBER 26": tab HONDA = Honda Lafayette, AUDI = Audi
// Lafayette, one row per deal, updated live. Shared with this account. Read every run; published
// as dealer=deallog when it changed.
//
// A NEW MONTH IS USUALLY A NEW SHEET. Point the script at it with a script property DEAL_LOGS:
//   {"<sheet id from its link>": {"HONDA": "24399", "AUDI": "21135"}}
// (tab name -> store id; more sheets can be listed). Without DEAL_LOGS the November sheet is used.
var DEALLOG_ID = 'deallog';
var DEAL_SAFE = ['store', 'stock', 'vehicle', 'condition', 'status', 'dealDate'];
var DEFAULT_DEAL_LOGS = { '1EyCSTiZ0jbLqwz5DnU9y2WJtenXAkNpUZU3S0Eqtaaw': { 'HONDA': '24399', 'AUDI': '21135' } };
var FIVE_STORES = ['6189', '6190', '6191', '24399', '21135'];

function _dealLogs() {
  var p = _prop('DEAL_LOGS');
  if (p) { try { return JSON.parse(p); } catch (e) { throw new Error('DEAL_LOGS is not valid JSON: ' + e.message); } }
  return DEFAULT_DEAL_LOGS;
}

// "11/7/26" or "11/07/2026" -> "2026-11-07"
function _dealDate(v) {
  var m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/);
  if (!m) return null;
  var y = m[3].length === 2 ? '20' + m[3] : m[3];
  return y + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
}

/**
 * One tab's displayed values -> deals. The header row is the one with "Stock#" and "Unit". Kept:
 * stock, unit, new/used, date, the status cell (the column headed RECAPPED) exactly as typed.
 * Rows with no stock # (or "LOCATE" in its place) are skipped: there is no car to match.
 */
function parseDealLog(values, storeId) {
  if (FIVE_STORES.indexOf(String(storeId)) < 0) throw new Error('Deal log tab mapped to ' + storeId + ', which is not one of the five Community stores.');
  var norm = function (c) { return String(c || '').replace(/\s+/g, '').toLowerCase(); };
  var h = -1;
  for (var i = 0; i < Math.min(values.length, 40); i++) {
    var row = values[i].map(norm);
    if (row.indexOf('stock#') >= 0 && row.indexOf('unit') >= 0) { h = i; break; }
  }
  if (h < 0) throw new Error('No header row with "Stock#" and "Unit" in the first 40 rows.');
  var head = values[h].map(norm), col = function (n) { return head.indexOf(n); };
  var cStock = col('stock#'), cUnit = col('unit'), cDate = col('date'), cNew = col('new'), cUsed = col('used');
  var cStatus = col('recapped') >= 0 ? col('recapped') : 2;
  if (cDate < 0) throw new Error('No DATE column in the deal log.');
  var byStock = {};
  for (var r = h + 1; r < values.length; r++) {
    var v = values[r], stock = String(v[cStock] || '').trim().toUpperCase();
    if (!stock || stock === 'LOCATE') continue;
    var rec = { store: String(storeId), stock: stock, vehicle: String(v[cUnit] || '').trim() || null,
      condition: String(v[cNew] || '').trim() === '1' ? 'new' : String(v[cUsed] || '').trim() === '1' ? 'used' : null,
      status: String(v[cStatus] || '').trim() || null, dealDate: _dealDate(v[cDate]) };
    Object.keys(rec).forEach(function (k) { if (DEAL_SAFE.indexOf(k) < 0) throw new Error('non-safe deal field: ' + k); });
    if (!byStock[stock] || String(rec.dealDate || '') >= String(byStock[stock].dealDate || '')) byStock[stock] = rec;
  }
  return Object.keys(byStock).map(function (k) { return byStock[k]; });
}

function _processDeals(dry) {
  var log = [], units = [];
  try {
    var logs = _dealLogs();
    Object.keys(logs).forEach(function (id) {
      var ss = SpreadsheetApp.openById(id);
      Object.keys(logs[id]).forEach(function (tab) {
        var sh = ss.getSheetByName(tab);
        if (!sh) throw new Error('Deal log "' + ss.getName() + '" has no tab named ' + tab + '.');
        var deals = parseDealLog(sh.getDataRange().getDisplayValues(), logs[id][tab]);
        log.push('deal log ' + ss.getName() + ' / ' + tab + ' -> store ' + logs[id][tab] + ': ' + deals.length + ' deals with a stock #');
        units = units.concat(deals);
      });
    });
  } catch (e) {
    log.push('DEAL LOG ERROR: ' + e.message);
    var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    if (!dry && _prop('DEAL_ALERTED') !== today) {
      PropertiesService.getScriptProperties().setProperty('DEAL_ALERTED', today);
      _alert('Lead Pro feed: could not read the deal log', e.message + '\n\nCar Check keeps the last deal log it had. If a new month started, set DEAL_LOGS to the new sheet (see the README).');
    }
    log.forEach(function (l) { Logger.log(l); });
    return log;
  }
  var body = JSON.stringify(units);
  var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, body));
  if (hash === _prop('DEAL_HASH')) { log.push('deal log unchanged'); }
  else {
    log.push('PUBLISH deal log: ' + units.length + ' deals');
    if (!dry) {
      _post({ generated: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), type: 'inventory', source: 'store deal log (Google Sheets)',
        stores: (function () { var o = {}; o[DEALLOG_ID] = { store: 'Deal log', count: units.length, units: units }; return o; })() });
      PropertiesService.getScriptProperties().setProperty('DEAL_HASH', hash);
    }
  }
  log.forEach(function (l) { Logger.log(l); });
  return log;
}

function senderAllowed(from, allowed) {
  var m = String(from || '').match(/<([^>]+)>/), addr = (m ? m[1] : String(from || '')).trim().toLowerCase();
  var dom = addr.split('@')[1] || '';
  return allowed.some(function (a) {
    a = a.trim().toLowerCase(); if (!a) return false;
    if (a.indexOf('@') >= 0) return addr === a;
    return dom === a || dom.slice(-(a.length + 1)) === '.' + a;
  });
}

/* ======================= Google services ======================= */

// Processed email ids, newest 300 (about 6 KB; a script property holds 9 KB).
function _seen() { try { return JSON.parse(_prop('SEEN') || '{}'); } catch (e) { return {}; } }
function _saveSeen(seen) {
  var ids = Object.keys(seen); if (ids.length > 300) ids = ids.slice(ids.length - 300);
  var out = {}; ids.forEach(function (i) { out[i] = seen[i]; });
  PropertiesService.getScriptProperties().setProperty('SEEN', JSON.stringify(out));
}
function _prop(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function _senders() { return String(_prop('ALLOWED_SENDERS') || DEFAULT_SENDERS).split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
function _label(n) { return GmailApp.getUserLabelByName(n) || GmailApp.createLabel(n); }
function _folder() { var it = DriveApp.getFoldersByName(CACHE_FOLDER); return it.hasNext() ? it.next() : DriveApp.createFolder(CACHE_FOLDER); }

// Excel -> a temporary Google Sheet (Drive API advanced service) -> values -> deleted.
function _rowsFromAttachment(att) {
  var file = Drive.Files.create({ name: 'lp-feed-tmp-' + Date.now(), mimeType: MimeType.GOOGLE_SHEETS, parents: [_folder().getId()] }, att.copyBlob());
  try {
    var ss = SpreadsheetApp.openById(file.id);
    // (v1.5, 12/1) The converted sheet gets the Google account's time zone, which can differ from
    // the script's: a sale at 5:52 PM in the file came back as 7:52 PM. Give the sheet the script's
    // time zone, so a date reads exactly as written in the file.
    try { ss.setSpreadsheetTimeZone(Session.getScriptTimeZone()); } catch (eTz) {}
    var sh = ss.getSheets()[0];
    return rowsFromValues(sh.getDataRange().getValues());
  } finally {
    try { Drive.Files.remove(file.id); } catch (e) { DriveApp.getFileById(file.id).setTrashed(true); }
  }
}

function _readCache() {
  var out = {}, f = _folder();
  ['new', 'used', 'sold'].forEach(function (p) {
    var it = f.getFilesByName('pool-' + p + '.json');
    if (it.hasNext()) { try { out[p] = JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) {} }
  });
  return out;
}
function _writeCache(cache) {
  var f = _folder();
  ['new', 'used', 'sold'].forEach(function (p) {
    if (!cache[p]) return;
    var body = JSON.stringify(cache[p]), it = f.getFilesByName('pool-' + p + '.json');
    if (it.hasNext()) it.next().setContent(body); else f.createFile('pool-' + p + '.json', body, MimeType.PLAIN_TEXT);
  });
}

function _post(payload) {
  var key = _prop('LICENSE_KEY');
  if (!key) throw new Error('LICENSE_KEY is not set in Script properties.');
  var r = UrlFetchApp.fetch(_prop('ENDPOINT') || DEFAULT_ENDPOINT, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ licenseKey: key, inventory: payload }),
  });
  if (r.getResponseCode() !== 200) {
    _alert('Lead Pro feed: upload refused', 'HTTP ' + r.getResponseCode() + '\n' + r.getContentText().slice(0, 500));
    throw new Error('Upload failed: HTTP ' + r.getResponseCode());
  }
  Logger.log('Uploaded: ' + r.getContentText().slice(0, 300));
}

function _alert(subject, body) {
  var to = _prop('ALERT_EMAIL') || Session.getEffectiveUser().getEmail();
  try { MailApp.sendEmail(to, subject, body); } catch (e) { Logger.log('Alert not sent: ' + e.message); }
}

// For node tests only; Apps Script ignores this.
if (typeof module !== 'undefined') module.exports = { isSoldLogRows: isSoldLogRows, parseDealLog: parseDealLog, DEAL_SAFE: DEAL_SAFE, DEFAULT_DEAL_LOGS: DEFAULT_DEAL_LOGS, DEALER_MAP: DEALER_MAP, isInventoryReportName: isInventoryReportName, isSoldLogName: isSoldLogName, parseSoldLog: parseSoldLog, mergeSold: mergeSold, soldNotes: soldNotes, SOLD_SAFE: SOLD_SAFE, rowsFromValues: rowsFromValues, normalizeRows: normalizeRows, splitByKind: splitByKind, _newUsed: _newUsed, guardCounts: guardCounts, mergePool: mergePool, combinePools: combinePools, senderAllowed: senderAllowed, _drive: _drive, _spec: _spec, _inTransit: _inTransit };
