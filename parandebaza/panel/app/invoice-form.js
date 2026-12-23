// The entry form (purchase) and the exit form (sale). Both use the same frame; only the line body differs:
// a purchase asks for real bag weights, a sale shows which bags will be loaded.
import { bySlug, warehouses, whIds, stockNow, record, parties, lastBuyPrice } from './data.js';
import { cellOf, cellGrams, pick, unitsIn, gramsOf, cost, LOOSE, BAG_FROM } from './core.js';
import { buyPrice, sellPrice } from './seed.js';
import { ic, seg, whSelect, amount, typed, typedInt, dateField, dayStart, kilo, weight, money, num, pays, types, esc, pic, contents, packName, choose, toast, bigWeight, figure } from './ui.js';

const DAY = 86_400_000, TON = 'ton';
const drafts = {}; // kept while the panel is open, so leaving the page does not lose the entry
const fresh = type => ({ type, wh: 'main', day: dayStart(Date.now()), party: '', pay: 'card', lines: [], freight: 0, off: 0, note: '' });

export function copyToDraft(d) {
  drafts[d.type] = { ...fresh(d.type), wh: d.wh, party: d.party, pay: d.pay, freight: d.freight ?? 0, off: d.off ?? 0,
    lines: d.lines.map(l => ({ slug: l.slug, unit: l.size, qty: l.size ? l.n : (l.g ?? gramsOf(l.units, l.loose)) / 1000, price: l.perKg, own: true,
      odd: d.type === 'in' ? l.units.filter(u => u.w !== u.size).map(u => ({ n: u.n, w: u.w })) : [] })) };
}

const unitName = s => s === TON ? 'تن' : s === LOOSE ? 'کیلو (فله)' : packName(s);
const orderedGrams = l => !(l.qty > 0) ? 0 : Math.round(l.unit === TON ? l.qty * 1e6 : l.unit === LOOSE ? l.qty * 1000 : l.qty * l.unit);
const whole = l => l.unit === TON || l.unit === LOOSE || Number.isInteger(l.qty);

export function invoiceForm(main, type) {
  const f = drafts[type] ??= fresh(type), sale = type === 'out', t = types[type];
  // Money and weights of the whole form, worked out again after each change.
  const work = () => {
    const cells = {};
    const lines = f.lines.map(l => {
      const g = orderedGrams(l), size = typeof l.unit === 'number' ? l.unit : LOOSE;
      if (sale) {
        const cell = cells[l.slug] ??= structuredClone(cellOf(stockNow(), f.wh, l.slug));
        const got = pick(cell, size ? { size, n: whole(l) && l.qty > 0 ? l.qty : 0 } : { size, g });
        if (!l.own) l.price = sellPrice(bySlug[l.slug], size, sameGoods(l));
        return { size, g, ...got, total: cost(g, l.price || 0), ok: g > 0 && whole(l) && l.price > 0 && !got.short };
      }
      const units = size ? unitsIn(size, whole(l) && l.qty > 0 ? l.qty : 0, l.odd) : [], loose = size ? 0 : g;
      const real = units ? gramsOf(units, loose) : 0;
      return { size, g: real, units: units ?? [], loose, tooMany: !units, total: cost(real, l.price || 0), ok: real > 0 && whole(l) && l.price > 0 && !!units && l.odd.every(o => o.n > 0 && o.w > 0) };
    });
    const goods = lines.reduce((s, l) => s + l.total, 0);
    return { lines, goods, grams: lines.reduce((s, l) => s + l.g, 0), total: goods + (f.freight || 0) - (f.off || 0) };
  };
  // All bags and kilos of one product count together for the price step.
  const sameGoods = l => { const heavy = x => typeof x.unit !== 'number' || !x.unit || x.unit >= BAG_FROM; return heavy(l) ? f.lines.filter(x => x.slug === l.slug && heavy(x)).reduce((s, x) => s + orderedGrams(x), 0) : 0; };

  main.innerHTML = `<form class="entry ${type}" novalidate><div class="head"><div><h1><i class="tag ${type}">${ic(t.icon)}</i>${t.verb} کالا</h1><p>${t.name}</p></div></div>
    <div class="cols"><div>
      <section class="card fields">
        <label class="f wide">${t.party}<input data-party list="parties" value="${esc(f.party)}" autocomplete="off" placeholder="نام ${t.party}"><datalist id="parties">${parties(type).map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
        <label class="f">${sale ? 'خروج از' : 'ورود به'}${whSelect('data-wh', f.wh)}</label>
        <div class="f">تاریخ<div class="date" data-date></div></div>
      </section>
      <section class="card goods"><ul data-lines></ul><button type="button" class="add" data-add>${ic('plus')}افزودن کالا</button></section>
    </div>
    <aside class="card bill"><h2>جمع فاکتور</h2><dl><div><dt>وزن</dt><dd data-grams></dd></div><div><dt>کالا</dt><dd data-goods></dd></div></dl>
      <label class="f row">کرایه${amount('data-freight', f.freight, 'تومان', 'کرایه')}</label><label class="f row">تخفیف${amount('data-off', f.off, 'تومان', 'تخفیف')}</label>
      <div class="f">پرداخت${seg('pay', pays, f.pay)}</div>
      <label class="f">توضیح<textarea data-note rows="2">${esc(f.note)}</textarea></label>
      <div class="pay"><span>مبلغ نهایی</span><strong data-total></strong></div>
      <p class="msg" role="alert" data-msg></p>
      <button class="btn ${sale ? 'yellow' : 'green'} wide" type="submit">ثبت ${t.name}</button></aside></div></form>`;

  const $ = s => main.querySelector(s), ul = $('[data-lines]');
  dateField($('[data-date]'), f.day, v => { f.day = v; });

  const unitsFor = p => [...p.packs.map(k => k.g).sort((a, b) => b - a), LOOSE, TON];
  const drawLines = () => {
    ul.innerHTML = f.lines.map((l, i) => { const p = bySlug[l.slug]; return `<li data-i="${i}">${pic(l.slug)}
      <div class="what"><b>${p.name}</b><small data-have></small></div>
      <label class="f">تعداد یا وزن<span class="qty">${amount('data-qty', l.qty, '', 'تعداد یا وزن')}<span class="select"><select data-unit aria-label="واحد">${unitsFor(p).map(u => `<option value="${u}"${u === l.unit ? ' selected' : ''}>${unitName(u)}</option>`).join('')}</select>${ic('chevron-down')}</span></span></label>
      <label class="f">هر کیلو${amount('data-price', l.price, 'تومان', 'قیمت هر کیلو')}</label>
      <div class="f sum">مبلغ<output data-sum></output></div>
      <button type="button" class="icon" data-del aria-label="حذف ${p.name}">${ic('trash-2')}</button>
      <div class="plan"><p data-plan></p>${sale ? '' : `${l.odd.map((o, k) => `<div class="odd" data-k="${k}">${amount('data-on', o.n, 'کیسه', 'تعداد با وزن متفاوت').replace('کیسه', l.unit >= BAG_FROM ? 'کیسه' : 'بسته')}<span>با وزن</span>${amount('data-ow', o.w / 1000, 'کیلو', 'وزن واقعی')}<button type="button" class="icon" data-odd-del aria-label="حذف وزن متفاوت">${ic('x')}</button></div>`).join('')}${typeof l.unit === 'number' && l.unit ? `<button type="button" class="link" data-odd-add>${ic('scale')}بعضی وزن دیگری دارند</button>` : ''}`}</div></li>`; }).join('');
    ul.hidden = !f.lines.length;
    sync();
  };
  const sync = () => {
    const w = work();
    w.lines.forEach((x, i) => {
      const li = ul.children[i], l = f.lines[i], plan = li.querySelector('[data-plan]'), price = li.querySelector('[data-price]');
      const have = cellGrams(cellOf(stockNow(), f.wh, l.slug));
      li.querySelector('[data-have]').textContent = `موجودی ${kilo(have)}`;
      if (sale && !l.own && document.activeElement !== price) price.value = num(l.price);
      li.querySelector('[data-sum]').innerHTML = money(x.total);
      let text = '', bad = false;
      if (!whole(l)) { text = 'تعداد باید عدد کامل باشد.'; bad = true; }
      else if (Number.isNaN(l.qty)) { text = 'تعداد را با عدد بنویسید.'; bad = true; }
      else if (x.tooMany) { text = 'تعداد وزن‌های متفاوت از کل بیشتر است.'; bad = true; }
      else if (sale && x.short) {
        const others = whIds.filter(k => k !== f.wh).map(k => [k, cellGrams(cellOf(stockNow(), k, l.slug))]).filter(o => o[1]);
        text = `${weight(x.short)} کم است.${others.length ? ` ${others.map(([k, g]) => `${warehouses[k]}: ${kilo(g)}`).join('، ')}` : ''}`; bad = true;
      } else if (x.g && sale) text = `بار: ${contents(x.units, x.loose)}${x.opened.length ? ` (با باز کردن ${contents(x.opened)})` : ''}`;
      else if (x.g) text = `وزن واقعی: ${kilo(x.g)}`;
      plan.textContent = text; plan.classList.toggle('bad', bad);
    });
    $('[data-grams]').innerHTML = w.grams ? kilo(w.grams) : '۰';
    $('[data-goods]').innerHTML = num(w.goods);
    $('[data-total]').innerHTML = money(Math.max(0, w.total || 0));
    return w;
  };
  drawLines();

  const add = async () => {
    const slug = await choose(sale ? f.wh : null);
    if (!slug) return $('[data-add]').focus();
    const p = bySlug[slug];
    f.lines.push({ slug, unit: Math.max(...p.packs.map(k => k.g)), qty: 0, price: sale ? 0 : lastBuyPrice(slug) ?? buyPrice(p), own: !sale, odd: [] });
    $('[data-msg]').textContent = '';
    drawLines(); ul.lastElementChild.querySelector('[data-qty]').focus();
  };
  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];

  main.onclick = e => {
    if (e.target.closest('[data-add]')) return add();
    const l = lineOf(e.target); if (!l) return;
    const li = e.target.closest('[data-i]'), i = Number(li.dataset.i);
    if (e.target.closest('[data-del]')) { f.lines.splice(i, 1); drawLines(); (ul.children[Math.min(i, f.lines.length - 1)]?.querySelector('[data-qty]') ?? $('[data-add]')).focus(); }
    else if (e.target.closest('[data-odd-add]')) { l.odd.push({ n: 1, w: l.unit >= BAG_FROM ? l.unit - 1000 : l.unit }); drawLines(); [...ul.children[i].querySelectorAll('[data-on]')].at(-1).focus(); }
    else if (e.target.closest('[data-odd-del]')) { l.odd.splice(e.target.closest('[data-k]').dataset.k, 1); drawLines(); ul.children[i].querySelector('[data-odd-add]').focus(); }
  };
  main.oninput = e => {
    const el = e.target, l = lineOf(el);
    $('[data-msg]').textContent = '';
    if (el.matches('[data-party]')) f.party = el.value;
    else if (el.matches('[data-note]')) f.note = el.value;
    else if (el.matches('[data-freight]')) f.freight = typedInt(el);
    else if (el.matches('[data-off]')) f.off = typedInt(el);
    else if (l && el.matches('[data-qty]')) l.qty = typed(el);
    else if (l && el.matches('[data-price]')) { l.price = typedInt(el); l.own = l.price > 0 || !sale; }
    else if (l && el.matches('[data-on]')) l.odd[el.closest('[data-k]').dataset.k].n = typedInt(el);
    else if (l && el.matches('[data-ow]')) l.odd[el.closest('[data-k]').dataset.k].w = Math.round(typed(el) * 1000);
    else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target;
    if (el.name === 'pay') f.pay = el.value;
    if (el.matches('[data-wh]')) { f.wh = el.value; sync(); }
    if (el.matches('[data-unit]')) { const l = lineOf(el), i = f.lines.indexOf(l); l.unit = el.value === TON ? TON : Number(el.value); l.odd = []; if (sale) l.own = false; drawLines(); ul.children[i].querySelector('[data-unit]').focus(); }
  };
  // Enter moves on to the next product instead of sending a half-filled invoice.
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) { e.preventDefault(); if (e.target.closest('[data-lines]')) add(); } };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), msg = $('[data-msg]'), stop = (text, el) => { msg.textContent = text; el?.focus(); };
    if (!f.party.trim()) return stop(`نام ${t.party} را بنویسید.`, $('[data-party]'));
    if (!f.lines.length) return stop('دست‌کم یک کالا اضافه کنید.', $('[data-add]'));
    const wrong = w.lines.findIndex(x => !x.ok);
    if (wrong >= 0) { const l = f.lines[wrong]; return stop(w.lines[wrong].short ? `موجودی ${bySlug[l.slug].name} در ${warehouses[f.wh]} کافی نیست.` : `تعداد، وزن و قیمت ${bySlug[l.slug].name} را کامل کنید.`, ul.children[wrong].querySelector(l.qty > 0 && !(l.price > 0) ? '[data-price]' : '[data-qty]')); }
    if (Number.isNaN(f.freight) || Number.isNaN(f.off)) return stop('کرایه و تخفیف را با عدد بنویسید.', $(Number.isNaN(f.freight) ? '[data-freight]' : '[data-off]'));
    if (w.total < 0) return stop('تخفیف از مبلغ فاکتور بیشتر است.', $('[data-off]'));
    const doc = record({ type, wh: f.wh, party: f.party.trim(), pay: f.pay, freight: f.freight, off: f.off, note: f.note.trim(),
      at: f.day === dayStart(Date.now()) ? Date.now() : f.day + DAY / 2,
      lines: f.lines.map((l, i) => { const x = w.lines[i]; return { slug: l.slug, size: x.size, n: x.size ? l.qty : undefined, g: x.g, units: x.units, loose: x.loose, opened: x.opened, perKg: l.price, total: x.total }; }) });
    if (!doc) return stop('موجودی همین الان تغییر کرد. دوباره بررسی کنید.');
    delete drafts[type];
    toast(`${t.name} ثبت شد و موجودی به‌روز است`);
    location.hash = `#/${doc.id}`;
  };
}
