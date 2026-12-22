/**
 * Offline field quantities. Lengths are in metres and each row's deduction
 * applies once to its total. Example: Q.calc({kind:"paint",
 * rows:[{l:"٥", w:"٣", n:2, subtract:2}], coats:2, coverage:5, pack:16}).
 * net = 28 m², need = 11.2 L, packs = 1. Inputs are never modified.
 * Only fmt rounds for display. Buy is shortfall before whole-package rounding.
 *
 * need = consumption, stock = on hand, buy = shortfall, ordered = what the shop
 * delivers after whole packs, surplus = stock + ordered - need (never negative).
 * thinner is litres per thinnerPer litres of paint. Records saved before D12 have
 * no thinnerPer: there it means "per pack", so their result is unchanged.
 * Anything valid in D11 must stay valid here, restore runs calc on every saved item.
 * Doubtful input is reported in warnings and never silently reinterpreted.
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
    // "1,500" pieces or "1,250.50": the comma is the reason, so say that and not only "enter a number".
    const group = typeof raw === "string" && /^\+?\d{1,3}(?:[،,]\d{3})+(?:[.٫]\d+)?$/.test(raw.trim().replace(digits, d => String(d.charCodeAt(0) % 16)));
    if (group && (!Number.isFinite(v) || integer && !Number.isInteger(v)))
      bad("راجع الفاصلة في " + label + ": اكتب " + raw.trim().replace(/[،,]/g, "") + " بدون فاصلة الآلاف.");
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
  // "1,250" may be 1.25 or 1250. D11 always read 1.25, so keep that value but say so.
  const grouped = /^\+?[1-9]\d{0,2}(?:[٫،,]\d{3})$/;
  function ambiguous(raw) {
    if (typeof raw !== "string") return null;
    const s = raw.trim().replace(digits, d => String(d.charCodeAt(0) % 16));
    return grouped.test(s) && !s.includes("٫") ? {raw:raw.trim(), read:num(raw), other:Number(s.replace(/[^\d]/g, ""))} : null;
  }
  function doubt(raw, label, warnings) {
    const a = ambiguous(raw);
    if (a) warnings.push({code:"separator", label, ...a});
  }
  const positive = {positive:true}, multiple = {integer:true, positive:true};
  const packLabels = {paint:"درام", tile:"كرتون"};
  const units = {paint:"لتر", tile:"م²", area:"م²", concrete:"م³", length:"م", count:"قطعة"};
  function checked(fn) {
    try { return fn(); }
    catch (e) {
      if (e instanceof RangeError) return {ok:false, error:e.message};
      throw e;
    }
  }
  // Consumption of one item as exact fractions, before any stock or purchase.
  function measure(item) {
    const k = item?.kind;
    if (typeof k !== "string" || !Object.prototype.hasOwnProperty.call(units,k)) bad("اختر نوع العمل.");
    if (!Array.isArray(item.rows) || !item.rows.length) bad("أضف قياسات العمل أولًا.");
    const paint = k === "paint", count = k === "count";
    // Rolls of membrane, pipe lengths or boxes of pieces: a pack is optional.
    const must = paint || k === "tile", size = num(item.pack);
    const packed = must || size > 0 && (!count || Number.isInteger(size));
    const warnings = [];
    // D11 ignored this field for other kinds, so a bad value is reported and never invalidates a saved record.
    if (!packed && !blank(item.pack)) warnings.push({code:"pack", label:"حجم العبوة", raw:String(item.pack).trim(), read:null, other:null});
    for (const [key,label] of [["waste","نسبة الهدر"],["stock","المتوفر"],["price","السعر"],["pack","حجم العبوة"],
      ...(paint ? [["coverage","تغطية اللتر"],["thinner","الثينر"],["thinnerPer","أساس خلط الثينر"],["thinnerStock","المتوفر من الثينر"],["thinnerPack","حجم عبوة الثينر"],["thinnerPrice","سعر عبوة الثينر"]] : [])])
      doubt(item[key], label, warnings);
    let net = zero;
    const parts = [];
    for (const [i,r] of item.rows.entries()) {
      const row = " في السطر " + (i+1);
      if (!r || typeof r !== "object" || Array.isArray(r)) bad("راجع القياسات" + row + ".");
      for (const [key,label] of [["l","الطول"],["w","العرض"],["h","السماكة"],["n","العدد"],["subtract","الخصم"]])
        doubt(r[key], label + row, warnings);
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
    const pack = packed ? read(item.pack, "حجم العبوة", paint ? 16 : 1.44, count ? multiple : positive) : null;
    const base = paint ? net.times(read(item.coats, "عدد الأوجه",2,multiple))
      .over(read(item.coverage, "تغطية اللتر",5,positive)) : net;
    const need = base.times(hundred.plus(waste).over(hundred));
    // Mixing need follows the paint consumed. Buying cans of thinner is a separate step.
    const thinner = paint ? need.times(read(item.thinner,"الثينر لكل عبوة",0))
      .over(blank(item.thinnerPer) ? pack : read(item.thinnerPer,"أساس خلط الثينر",null,positive)) : zero;
    return {k, net, base, need, pack, thinner, parts, warnings};
  }
  // One stock is deducted once, then whole packs are rounded once.
  function settle(m, from) {
    const count = m.k === "count", {need, pack} = m;
    const stock = read(from.stock,"المتوفر",0,{integer:count});
    const price = blank(from.price) ? null : read(from.price,"السعر");
    const shortfall = need.minus(stock), buy = shortfall.a < 0n ? zero : shortfall;
    const packs = pack ? buy.over(pack).whole() : null;
    const billable = packs ?? (count ? buy.whole() : buy);
    const ordered = packs ? packs.times(pack) : billable;
    const mix = m.k === "paint" ? thinnerPlan(from, m.thinner) : noThinner;
    const cost = price ? billable.times(price) : null;
    return {
      ok:true, error:"", net:m.net.value(), base:m.base.value(), need:need.value(),
      buy:buy.value(), packs:packs?.value() ?? null, unit:units[m.k], pack:pack?.value() ?? null,
      packLabel:pack ? packLabels[m.k] || "عبوة" : null,
      ordered:ordered.value(), surplus:stock.plus(ordered).minus(need).value(),
      stock:stock.value(), thinnerLiters:m.thinner.value(), thinnerPacks:mix.packs.value(),
      thinnerBuy:mix.buy.value(), thinnerPack:mix.pack.value(), thinnerOrdered:mix.packs.times(mix.pack).value(), thinnerSurplus:mix.surplus.value(),
      thinnerCost:mix.cost?.value() ?? null,
      cost:cost?.value() ?? null, parts:m.parts, warnings:m.warnings
    };
  }
  const calc = item => checked(() => settle(measure(item), item));
  // Several measurements of one product bought together. Each keeps its own coats,
  // coverage and waste. Their own stock and price are ignored, pass one shared value:
  // {stock, price, thinnerStock, thinnerPack, thinnerPrice}. parts = need per item.
  function total(items, shared = {}) {
    return checked(() => {
      if (!Array.isArray(items) || !items.length) bad("أضف قياسات العمل أولًا.");
      const list = items.map(measure), first = list[0], same = (x,y) => x === y || !!x && !!y && x.a === y.a && x.b === y.b;
      if (!list.every(m => m.k === first.k && same(m.pack,first.pack))) bad("ما ينجمع إلا نفس النوع ونفس حجم العبوة.");
      const add = key => list.reduce((q,m) => q.plus(m[key]), zero);
      return settle({k:first.k, pack:first.pack, net:add("net"), base:add("base"), need:add("need"), thinner:add("thinner"),
        parts:list.map(m => m.need.value()), warnings:list.flatMap(m => m.warnings)}, shared);
    });
  }
  // Exact signed sum of plain decimals, for stock movements.
  function sum(values) {
    return checked(() => {
      let out = zero;
      for (const raw of values) {
        const v = num(raw);
        if (!Number.isFinite(v)) bad("راجع الكميات.");
        const q = read(Math.abs(v),"الكمية");
        out = v < 0 ? out.minus(q) : out.plus(q);
      }
      return {ok:true, error:"", value:out.value()};
    });
  }
  const noThinner = {buy:zero, packs:zero, pack:new Qty(20n), surplus:zero, cost:null};
  function thinnerPlan(item, used) {
    const can = read(item.thinnerPack,"حجم عبوة الثينر",20,positive);
    const stock = read(item.thinnerStock,"المتوفر من الثينر",0);
    const price = blank(item.thinnerPrice) ? null : read(item.thinnerPrice,"سعر عبوة الثينر");
    const short = used.minus(stock), buy = short.a < 0n ? zero : short, packs = buy.over(can).whole();
    return {buy, packs, pack:can, cost:price && used.a ? packs.times(price) : null,
      surplus:used.a ? stock.plus(packs.times(can)).minus(used) : zero};
  }

  // Wall rows for one or more identical rooms. In a plain row the deduction applies once
  // to the whole row, so repeated rooms must deduct their openings once per room.
  function room(input) {
    return checked(() => {
      const warnings = [], watch = (from,list) => { for (const [key,label] of list) doubt(from?.[key], label, warnings); };
      watch(input,[["l","طول الغرفة"],["w","عرض الغرفة"],["h","ارتفاع الجدار"],["n","عدد الغرف"]]);
      const l = read(input?.l,"طول الغرفة",null,positive), w = read(input?.w,"عرض الغرفة",null,positive);
      const h = read(input?.h,"ارتفاع الجدار",null,positive), n = read(input?.n,"عدد الغرف",1,multiple);
      const openings = input?.openings ?? [];
      if (!Array.isArray(openings)) bad("راجع الفتحات.");
      let out = zero;
      for (const [i,o] of openings.entries()) {
        const at = " في الفتحة " + (i+1);
        watch(o,[["w","العرض"+at],["h","الارتفاع"+at],["area","المساحة"+at],["n","العدد"+at]]);
        const one = blank(o?.area) ? read(o?.w,"العرض"+at,null,positive).times(read(o?.h,"الارتفاع"+at,null,positive))
          : read(o.area,"المساحة"+at,null,positive);
        out = out.plus(one.times(read(o?.n,"العدد"+at,1,multiple)));
      }
      const around = l.plus(w).times(new Qty(2n)), 
        // Nine decimals is far below any site measure and always readable by calc.
        text = q => q.value().toFixed(9).replace(/\.?0+$/, "");
      if (around.times(h).minus(out).a <= 0n) bad("مساحة الفتحات أكبر من الجدران، راجع القياسات.");
      const rows = [{name:"الجدران", l:text(around), w:text(h), n:text(n), subtract:text(out.times(n))}];
      if (input.ceiling) rows.push({name:"السقف", l:text(l), w:text(w), n:text(n), subtract:"0"});
      const test = calc({kind:"area", rows});
      if (!test.ok) bad(test.error);
      return {ok:true, error:"", rows, warnings};
    });
  }

  // The same numbers calc returns, as short lines an engineer can check by hand.
  function explain(item) {
    const r = calc(item);
    if (!r.ok) return {ok:false, error:r.error, lines:[]};
    const k = item.kind, side = k === "paint" ? "م²" : r.unit, f = fmt, exact = x => String(num(x)), v = (x,d) => exact(blank(x) ? d : x);
    const lines = item.rows.map((q,i) => {
      const dims = [k !== "count" && q.l, k !== "count" && k !== "length" && q.w, k === "concrete" && q.h].filter(x => x).map(exact);
      const n = v(q.n,1), cut = num(blank(q.subtract) ? 0 : q.subtract);
      if (n !== "1" || !dims.length) dims.push(n);
      return {key:"row", text:(q.name || "جزء " + (i+1)) + ": " + dims.join(" × ") + (cut ? " − " + exact(cut) : "") + " = " + f(r.parts[i]) + " " + side};
    });
    const add = (key,text) => lines.push({key,text});
    if (item.rows.length > 1) add("net","الصافي: " + f(r.net) + " " + side);
    if (k === "paint") add("base","الصبغ: " + f(r.net) + " × " + v(item.coats,2) + " أوجه ÷ " + v(item.coverage,5) + " = " + f(r.base) + " لتر");
    if (num(blank(item.waste) ? 0 : item.waste)) add("need","مع هدر " + v(item.waste,0) + "٪: " + f(r.need) + " " + r.unit);
    if (!r.buy) add("enough","المتوفر يكفي" + (r.surplus ? "، يبقى " + f(r.surplus) + " " + r.unit : ""));
    else {
      add("buy",r.stock ? "الناقص بعد المتوفر: " + f(r.need) + " − " + f(r.stock) + " = " + f(r.buy) + " " + r.unit : "الناقص: " + f(r.buy) + " " + r.unit);
      if (r.packs !== null) add("order","الشراء: " + f(r.packs) + " " + r.packLabel + " × " + exact(r.pack) + " = " + f(r.ordered) + " " + r.unit);
      else if (r.ordered !== r.buy) add("order","الشراء: " + f(r.ordered) + " " + r.unit);
      if (r.surplus) add("surplus","الباقي بعد الشغل: " + f(r.surplus) + " " + r.unit);
    }
    if (r.thinnerLiters) {
      add("thinner","خلط الثينر: " + f(r.need) + " × " + v(item.thinner,0) + " ÷ " + exact(blank(item.thinnerPer) ? r.pack : item.thinnerPer) + " = " + f(r.thinnerLiters) + " لتر");
      add("thinnerBuy",r.thinnerBuy ? "شراء الثينر: " + f(r.thinnerPacks) + " عبوة × " + exact(r.thinnerPack) + " لتر" : "المتوفر من الثينر يكفي");
    }
    if (r.cost !== null && r.buy) add("cost","قيمة المادة: " + f(r.cost) + " ر.ق");
    return {ok:true, error:"", lines};
  }

  // hours = divisible person-hours. Fixed waiting time is added exactly once.
  function crew(input) {
    return checked(() => {
      const hours = read(input?.hours, "ساعات العمل",null,positive);
      const workers = read(input?.workers, "عدد الفنيين",null,multiple);
      const fixed = read(input?.fixed, "الوقت الثابت",0);
      const day = read(input?.day, "ساعات اليوم",null,{positive:true,max:24});
      const total = hours.over(workers).plus(fixed), warnings = [];
      for (const [key,label] of [["hours","ساعات العمل"],["workers","عدد الفنيين"],["fixed","الوقت الثابت"],["day","ساعات اليوم"]]) doubt(input?.[key], label, warnings);
      return {ok:true,error:"",...(warnings.length ? {warnings} : {}),one:hours.plus(fixed).value(),total:total.value(),days:total.over(day).whole().value()};
    });
  }
  // Calendar estimate. Work uses the shift only; drying or curing runs on the clock,
  // overnight and on days off. crew() keeps its simple "working hours" answer.
  // phases: [{hours, wait}] in order, hours = person-hours for that phase.
  // start "YYYY-MM-DDTHH:MM" is local wall time. off = weekday numbers, Friday is 5.
  // pause {from,to} blocks part of every day. outdoor:true applies Qatar's summer rule
  // (Ministerial Decision 17 of 2021): no outdoor work 10:00-15:30, 1 June to 15 September.
  // The separate 32.1 WBGT stop depends on a site reading and is not modelled.
  const DAY = 1440;
  const clock = (raw,label) => {
    const m = /^(\d{2}):(\d{2})$/.exec(String(raw ?? "")), t = m ? m[1]*60 + +m[2] : NaN;
    if (!(m && m[2] < 60 && t <= DAY)) bad("راجع الوقت في " + label + ".");
    return t;
  };
  const summer = day => { const d = new Date(day*DAY*60000), m = d.getUTCMonth()*100 + d.getUTCDate(); return m >= 501 && m <= 815; };
  const stamp = t => new Date(t*60000).toISOString().slice(0,16);
  function schedule(input) {
    return checked(() => {
      const workers = read(input?.workers,"عدد الفنيين",null,{...multiple,max:1000}).value();
      const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.start || "") ? Date.parse(input.start + "Z")/60000 : NaN;
      if (!Number.isFinite(at) || stamp(at) !== input.start) bad("راجع موعد البداية.");
      const from = clock(input.from ?? "07:00","بداية الدوام"), to = clock(input.to ?? "15:00","نهاية الدوام");
      if (to <= from) bad("نهاية الدوام لازم تكون بعد بدايته.");
      const off = input.off ?? [5];
      if (!Array.isArray(off) || !off.every(d => Number.isInteger(d) && d >= 0 && d < 7) || new Set(off).size > 6) bad("راجع أيام الإجازة.");
      const without = (list,a,b) => list.flatMap(([x,y]) => [[x,Math.min(y,a)],[Math.max(x,b),y]].filter(([p,q]) => q > p));
      let normal = [[from,to]];
      if (input.pause) {
        const a = clock(input.pause.from,"بداية التوقف"), b = clock(input.pause.to,"نهاية التوقف");
        if (b <= a) bad("راجع وقت التوقف.");
        normal = without(normal,a,b);
        if (!normal.length) bad("وقت التوقف يغطي الدوام كله.");
      }
      const hot = input.outdoor ? without(normal,600,930) : normal;
      if (!Array.isArray(input.phases) || !input.phases.length || input.phases.length > 50) bad("أضف مراحل الشغل.");
      // Two years bounds the loop, whatever the shift length or number of phases.
      const horizon = 731*DAY, tooLong = "المدة أكثر من سنتين. راجع ساعات العمل والدوام وعدد الفنيين.";
      let now = at, worked = 0;
      const days = new Set(), phases = [];
      for (const [i,p] of input.phases.entries()) {
        const row = " في المرحلة " + (i+1);
        const hours = read(p?.hours,"ساعات العمل"+row,null,{positive:true,max:20000});
        const wait = read(p?.wait,"وقت الانتظار"+row,0,{max:20000});
        let left = Math.max(1, Math.ceil(hours.times(new Qty(60n)).over(new Qty(BigInt(workers))).value() - 1e-9)), begin = null;
        worked += left;
        while (left > 0) {
          const day = Math.floor(now/DAY), t = now - day*DAY;
          if (now - at > horizon) bad(tooLong);
          const closed = off.includes(new Date(day*DAY*60000).getUTCDay()), list = summer(day) ? hot : normal;
          // Never jump silently over the whole summer: other hours are the engineer's choice.
          if (!closed && !list.length) bad("الدوام كله داخل وقت منع العمل الخارجي بالصيف (10:00 إلى 15:30) من " + stamp(day*DAY).slice(0,10) + ". غيّر ساعات الدوام.");
          const w = closed ? null : list.find(([,y]) => t < y);
          if (!w) { now = (day+1)*DAY; continue; }
          now = day*DAY + Math.max(t,w[0]);
          begin ??= now;
          const used = Math.min(left, day*DAY + w[1] - now);
          left -= used; now += used; days.add(day);
        }
        const done = now;
        now += Math.ceil(wait.times(new Qty(60n)).value() - 1e-9);
        if (now - at > horizon) bad(tooLong);
        phases.push({name:p.name || "مرحلة " + (i+1), start:stamp(begin), end:stamp(done), ready:stamp(now)});
      }
      return {ok:true, error:"", finish:stamp(now), workDays:days.size, workHours:worked/60, elapsedHours:(now-at)/60, phases};
    });
  }
  globalThis.Q = Object.freeze({num, ambiguous, calc, crew, fmt, room, explain, schedule, total, sum});
})();
