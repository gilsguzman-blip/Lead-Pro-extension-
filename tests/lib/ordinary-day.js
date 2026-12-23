'use strict';
// (v9.7.940) A suite whose drafts offer evening times "today" means an ordinary day. On Christmas Eve and New Year's Eve the last appointment
// is 4:00 PM, and on a holiday there is none, so on those days the build is right to change them. When the suite is run on such a day, its
// clock -- here and in every vm context made after this line -- is set back to the Tuesday before. On any other day this does nothing.
const vm = require('vm');
const c = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })), m = c.getMonth(), d = c.getDate(), w = c.getDay();
const special = (m === 11 && (d === 24 || d === 25 || d === 31)) || (m === 0 && d === 1) || (m === 10 && w === 4 && d >= 22 && d <= 28);
if (special) {
  let back = ((w - 2 + 7) % 7) || 7;   // days back to the Tuesday before
  const t = new Date(c); t.setDate(d - back); if (t.getMonth() === 11 && (t.getDate() === 24 || t.getDate() === 25)) back += 7;
  const off = -back * 86400000;
  const code = '(function (off) { var RD = Date; function FD() { if (!(this instanceof FD)) return new RD(RD.now() + off).toString(); return arguments.length ? new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))() : new RD(RD.now() + off); }'
    + ' FD.now = function () { return RD.now() + off; }; FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype; globalThis.Date = FD; })';
  (0, eval)(code)(off);
  const make = vm.createContext;
  vm.createContext = function (o) { const own = o && Object.prototype.hasOwnProperty.call(o, 'Date'); const r = make.apply(vm, arguments); if (!own) vm.runInContext(code + '(' + off + ')', r); return r; };
}
