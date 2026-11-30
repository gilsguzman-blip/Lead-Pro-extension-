/*
 * Lead Pro Lot Age / Car Check — data loading (v1.2)
 *
 * GET /inventory?dealer=<id> for a store, or dealer=soldlog for the sold log. Keeps the last good
 * copy of each in this browser (with its version, so an unchanged blob is not downloaded again)
 * and falls back to it when the network fails. localStorage is a convenience only: every access
 * is guarded and the pages work without it.
 */
(function (root) {
  'use strict';
  const API = 'https://leadpro-proxy.gilsguzman.workers.dev';

  const local = {
    get(k) { try { const v = localStorage.getItem('lotage:' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('lotage:' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('lotage:' + k); } catch (e) {} },
  };

  // Resolves {inventory, source: 'live'|'cache'|'none', fetchedAt}. Never rejects: a failure with
  // no saved copy resolves source 'none' with error set.
  async function blob(id, force) {
    const cached = local.get('inv:' + id);
    try {
      const since = !force && cached && cached.version ? '&since=' + encodeURIComponent(cached.version) : '';
      const r = await fetch(API + '/inventory?dealer=' + encodeURIComponent(id) + since, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.unchanged && cached) { cached.fetchedAt = Date.now(); local.set('inv:' + id, cached); return { inventory: cached.inventory, source: 'live', fetchedAt: cached.fetchedAt }; }
      if (!j.inventory) return { inventory: null, source: 'live', fetchedAt: Date.now() };
      const rec = { version: j.version || null, inventory: j.inventory, fetchedAt: Date.now() };
      local.set('inv:' + id, rec);
      return { inventory: rec.inventory, source: 'live', fetchedAt: rec.fetchedAt };
    } catch (e) {
      if (cached) return { inventory: cached.inventory, source: 'cache', fetchedAt: cached.fetchedAt, error: e.message };
      return { inventory: null, source: 'none', fetchedAt: null, error: e.message };
    }
  }

  function cached(id) { const c = local.get('inv:' + id); return c ? c.inventory : null; }

  async function validate(key) {
    const r = await fetch(API + '/validate-license', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ licenseKey: key }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error === 'License not found' || !j.error ? 'That license key was not recognized.' : j.error);
    return j;
  }

  // "2026-11-28T21:24" -> "Nov 28, 9:24 PM"
  function when(iso, withTime) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
    if (!m) return '';
    const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0));
    let t = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (withTime && m[4] && !(m[4] === '00' && m[5] === '00')) t += ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return t;
  }

  root.LotData = { API, local, blob, cached, validate, when };
})(typeof self !== 'undefined' ? self : this);
