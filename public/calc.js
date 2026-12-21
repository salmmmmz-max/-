/**
 * Offline field quantities. Lengths are in metres and each row's deduction
 * applies once to its total. Example: Q.calc({kind:"paint",
 * rows:[{l:"٥", w:"٣", n:2, subtract:2}], coats:2, coverage:5, pack:16}).
 * net = 28 m², need = 11.2 L, packs = 1. Inputs are never modified.
 * Only fmt rounds for display. Buy is shortfall before whole-package rounding.
 */
(() => {
  "use strict";
  const blank = x => x == null || (typeof x === "string" && !x.trim());
  const limit = Number.MAX_SAFE_INTEGER;
  const digits = /[٠-٩۰-۹]/g;
  function num(raw) {
    if (typeof raw === "number") return Math.abs(raw) <= limit ? raw : NaN;
    if (typeof raw !== "string" || raw.length > 80) return NaN;
    let s = raw.trim().replace(digits, d => String(d.charCodeAt(0) % 16))
      .replace(/[٫،,]/g, ".").replace(/^−/, "-");
    if (/^[+-]?\d{1,3}(?:٬\d{3})+(?:\.\d*)?$/.test(s)) s = s.replace(/٬/g, "");
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    const n = Number(s);
    return Math.abs(n) <= limit ? n : NaN;
  }
  const display = new Intl.NumberFormat("en-US", {maximumFractionDigits:2, useGrouping:false});
  function fmt(value) {
    const n = num(value);
    return Number.isFinite(n) ? display.format(n).replace(/^-0$/, "0") : "—";
  }

  // Exact fractions prevent a decimal boundary such as 0.1 + 0.2 from
  // triggering an extra carton. Only return plain numbers to the UI.
  const bad = msg => { throw new RangeError(msg); };
  class Qty {
    constructor(a, b = 1n) {
      if (b <= 0n || a > BigInt(limit)*b) bad("الكمية كبيرة جدًا، راجع الأرقام والوحدات.");
      let x = a < 0n ? -a : a, y = b;
      while (y) [x, y] = [y, x % y];
      this.a = a / x;
      this.b = b / x;
    }
    plus(q) { return new Qty(this.a*q.b + q.a*this.b, this.b*q.b); }
    minus(q) { return new Qty(this.a*q.b - q.a*this.b, this.b*q.b); }
    times(q) { return new Qty(this.a*q.a, this.b*q.b); }
    over(q) { return new Qty(this.a*q.b, this.b*q.a); }
    whole() { return new Qty((this.a + this.b - 1n) / this.b); }
    value() { return Number(this.a) / Number(this.b); }
  }
  const zero = new Qty(0n), hundred = new Qty(100n);
  function read(raw, label, fallback, {integer=false, positive=false, max=limit}={}) {
    const v = num(blank(raw) ? fallback : raw);
    if (!Number.isFinite(v) || v < 0 || (positive && v === 0) || v > max ||
        (integer && !Number.isInteger(v))) {
      const rule = (integer ? "عددًا صحيحًا" : "رقمًا") + (positive ? " أكبر من صفر" : " لا يقل عن صفر");
      bad("أدخل " + rule + " في " + label + (max < limit ? " بحد أقصى " + max : "") + ".");
    }
    const [m, exponent] = String(v).split("e");
    const [whole, fraction=""] = m.split(".");
    const scale = fraction.length - Number(exponent || 0);
    if (scale > 15) bad("راجع دقة الرقم في " + label + ".");
    return new Qty(BigInt(whole + fraction), 10n ** BigInt(scale));
  }
  const positive = {positive:true}, multiple = {integer:true, positive:true};
  const units = {paint:"لتر", tile:"م²", area:"م²", concrete:"م³", length:"م", count:"قطعة"};
  function checked(fn) {
    try { return fn(); }
    catch (e) {
      if (e instanceof RangeError) return {ok:false, error:e.message};
      throw e;
    }
  }
  function calc(item) {
    return checked(() => {
      const k = item?.kind;
      if (typeof k !== "string" || !Object.prototype.hasOwnProperty.call(units,k)) bad("اختر نوع العمل.");
      if (!Array.isArray(item.rows) || !item.rows.length) bad("أضف قياسات العمل أولًا.");
      const paint = k === "paint", count = k === "count", packed = paint || k === "tile";
      let net = zero;
      const parts = [];
      for (const [i,r] of item.rows.entries()) {
        const row = " في السطر " + (i+1);
        if (!r || typeof r !== "object" || Array.isArray(r)) bad("راجع القياسات" + row + ".");
        let part = read(r.n, "العدد" + row, 1, multiple);
        if (!count) part = part.times(read(r.l, "الطول" + row, null, positive));
        if (!count && k !== "length") part = part.times(read(r.w, "العرض" + row, null, positive));
        if (k === "concrete") part = part.times(read(r.h, "السماكة" + row, null, positive));
        part = part.minus(read(r.subtract, "الخصم" + row, 0, {integer:count}));
        if (part.a <= 0n) bad("الخصم" + row + " لازم يكون أقل من الكمية.");
        parts.push(part.value());
        net = net.plus(part);
      }
      const waste = read(item.waste,"نسبة الهدر",0,{max:100});
      const stock = read(item.stock,"المتوفر",0,{integer:count});
      const price = blank(item.price) ? null : read(item.price,"السعر");
      const pack = packed ? read(item.pack, "حجم العبوة", paint ? 16 : 1.44, positive) : null;
      const base = paint ? net.times(read(item.coats, "عدد الأوجه",2,multiple))
        .over(read(item.coverage, "تغطية اللتر",5,positive)) : net;
      const need = base.times(hundred.plus(waste).over(hundred));
      const shortfall = need.minus(stock);
      const buy = shortfall.a < 0n ? zero : shortfall;
      const packs = packed ? buy.over(pack).whole() : null;
      const billable = packs ?? (count ? buy.whole() : buy);
      const thinner = paint ? need.times(read(item.thinner,"الثينر لكل عبوة",0)).over(pack) : zero;
      return {
        ok:true, error:"", net:net.value(), base:base.value(), need:need.value(),
        buy:buy.value(), packs:packs?.value() ?? null, unit:units[k], pack:pack?.value() ?? null,
        stock:stock.value(), thinnerLiters:thinner.value(), thinnerPacks:thinner.over(new Qty(20n)).whole().value(),
        cost:price ? billable.times(price).value() : null, parts
      };
    });
  }
  // hours = divisible person-hours. Fixed waiting time is added exactly once.
  function crew(input) {
    return checked(() => {
      const hours = read(input?.hours, "ساعات العمل",null,positive);
      const workers = read(input?.workers, "عدد الفنيين",null,multiple);
      const fixed = read(input?.fixed, "الوقت الثابت",0);
      const day = read(input?.day, "ساعات اليوم",null,{positive:true,max:24});
      const total = hours.over(workers).plus(fixed);
      return {ok:true,error:"",one:hours.plus(fixed).value(),total:total.value(),days:total.over(day).whole().value()};
    });
  }
  globalThis.Q = Object.freeze({num, calc, crew, fmt});
})();
