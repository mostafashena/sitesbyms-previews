// Exit of goods sold in person or by phone. Handed over now, it leaves the stock at once; sent later, it waits as an order.
import { bySlug, warehouses, whIds, freeNow, record, addOrder, personById, costsNow } from './data.js';
import { cellGrams, cost, LOOSE, BAG_FROM } from './core.js';
import { pickAll, orderedGrams } from './orders-core.js';
import { margin } from './buying-core.js';
import { sellPrice } from './seed.js';
import { choosePerson } from './people.js';
import { ic, seg, whSelect, select, amount, typed, typedInt, kilo, weight, money, num, pic, contents, packName, esc, choose, toast } from './ui.js';

const TON = -1; // unit "tonne" in the size field
const ends = { now: 'همین حالا تحویل', queue: 'ارسال بعدی', wait: 'نگه داشتن' };
const about = { now: 'کالا همین حالا از انبار خارج می‌شود.', queue: 'سفارش قطعی است و تا تأیید ارسال در موجودی ارسالی می‌ماند.', wait: 'برای مشتری کنار گذاشته می‌شود. بعد از ۲۴ ساعت پنل یادآوری می‌کند.' };
const done = { now: 'ثبت خروج', queue: 'ثبت سفارش', wait: 'نگه داشتن کالا' };
const fresh = () => ({ wh: 'main', customer: null, source: 'shop', end: 'now', lines: [], freight: 0, off: 0, note: '' });
let f = null; // kept while the panel is open, so leaving the page does not lose the entry
export const dropSale = () => { f = null; };
export function copySale(d) {
  f = { ...fresh(), wh: d.wh, customer: d.customer ?? null, source: d.source === 'shop' ? 'shop' : 'phone', freight: d.freight ?? 0, off: d.off ?? 0,
    lines: d.lines.filter(l => bySlug[l.slug]?.active).map(l => ({ slug: l.slug, unit: l.size, qty: l.size ? l.n : l.g / 1000, price: 0, own: false })) };
}

const real = l => l.unit > 0 ? { slug: l.slug, size: l.unit, n: l.qty } : { slug: l.slug, size: LOOSE, g: Math.round(l.qty * (l.unit === TON ? 1e6 : 1000)) };
const fine = l => l.qty > 0 && (l.unit <= 0 || Number.isInteger(l.qty));

export function saleForm(main) {
  f ??= fresh(); f.lines = f.lines.filter(l => bySlug[l.slug]);
  const avg = costsNow();
  main.innerHTML = `<form class="entry out" novalidate><div class="head"><div><a class="back" href="#/out">${ic('chevron-right')}خروج کالا</a><h1>فروش حضوری و تلفنی</h1></div></div>
    <div class="cols"><div>
      <section class="card fields three3"><div class="f">مشتری<button type="button" class="field-btn" data-customer></button></div><label class="f">خروج از${whSelect('data-wh', f.wh)}</label><div class="f">فروش${seg('source', { shop: 'حضوری', phone: 'تلفنی' }, f.source)}</div></section>
      <section class="card goods"><ul data-lines></ul><button type="button" class="add" data-add>${ic('plus')}افزودن کالا</button></section></div>
    <aside class="card bill"><h2>جمع فاکتور</h2><dl><div><dt>وزن</dt><dd data-grams></dd></div><div><dt>کالا</dt><dd data-goods></dd></div></dl>
      <label class="f row">کرایه${amount('data-freight', f.freight, 'تومان', 'کرایه')}</label><label class="f row">تخفیف${amount('data-off', f.off, 'تومان', 'تخفیف')}</label>
      <div class="f">تحویل${seg('end', ends, f.end)}</div><p class="hint" data-about></p><label class="f">توضیح<textarea data-note rows="2">${esc(f.note)}</textarea></label>
      <div class="pay"><span>مبلغ نهایی</span><strong data-total></strong></div><p class="msg" role="alert" data-msg></p><button class="btn yellow wide" type="submit" data-go></button></aside></div></form>`;
  const $ = s => main.querySelector(s), ul = $('[data-lines]');

  const work = () => {
    // All bags and kilos of one product count together for the price step.
    const heavy = l => l.unit <= 0 || l.unit >= BAG_FROM, sum = l => heavy(l) ? f.lines.filter(x => x.slug === l.slug && heavy(x) && fine(x)).reduce((s, x) => s + orderedGrams(real(x)), 0) : 0;
    const got = pickAll(f.lines.map(l => fine(l) ? real(l) : { slug: l.slug, size: LOOSE, g: 0 }), slug => freeNow(f.wh, slug));
    const lines = f.lines.map((l, i) => {
      if (!l.own) l.price = Math.round(sellPrice(bySlug[l.slug], Math.max(LOOSE, l.unit), sum(l)));
      const { ordered, ...x } = got[i];
      return { ...real(l), ...x, g: ordered, perKg: l.price, total: cost(ordered, l.price || 0), ok: fine(l) && !x.short && l.price > 0 };
    });
    const goods = lines.reduce((s, l) => s + l.total, 0);
    return { lines, goods, grams: lines.reduce((s, l) => s + l.g, 0), total: goods + (f.freight || 0) - (f.off || 0) };
  };
  const drawCustomer = () => { const c = personById('customers', f.customer); $('[data-customer]').innerHTML = `<span${c ? '' : ' class="ph"'}>${c ? esc(c.name) : 'انتخاب'}</span>${ic('chevron-down')}`; };
  const drawLines = () => {
    ul.innerHTML = f.lines.map((l, i) => { const p = bySlug[l.slug], sizes = [...p.packs].filter(k => k.on || k.g === l.unit).sort((a, b) => b.g - a.g).map(k => [k.g, packName(k.g)]); return `<li data-i="${i}">${pic(l.slug)}<div class="what"><b>${esc(p.name)}</b><small data-have></small></div>
      <div class="f">تعداد یا وزن<span class="qty">${amount('data-qty', l.qty, '', 'تعداد یا وزن')}${select('data-unit aria-label="واحد"', [...sizes, [LOOSE, 'کیلو (فله)'], [TON, 'تن']], l.unit)}</span></div>
      <div class="f">هر کیلو${amount('data-price', l.price, 'تومان', 'قیمت هر کیلو')}</div><div class="f sum">مبلغ<output data-sum></output></div>
      <button type="button" class="icon" data-del aria-label="حذف ${esc(p.name)}">${ic('trash-2')}</button><div class="plan"><p data-plan></p><p class="warn" data-warn></p></div></li>`; }).join('');
    ul.hidden = !f.lines.length; sync();
  };
  const sync = () => {
    const w = work();
    w.lines.forEach((x, i) => {
      const li = ul.children[i], l = f.lines[i], price = li.querySelector('[data-price]'), plan = li.querySelector('[data-plan]'), c = avg[l.slug]?.perKg, m = margin(l.price, c);
      li.querySelector('[data-have]').textContent = `در دسترس ${kilo(cellGrams(freeNow(f.wh, l.slug)))}`;
      if (!l.own && document.activeElement !== price) price.value = l.price ? num(l.price) : '';
      li.querySelector('[data-sum]').textContent = num(x.total);
      let text = '', bad = true;
      if (Number.isNaN(l.qty) || (l.qty > 0 && !fine(l))) text = l.unit > 0 ? 'تعداد باید عدد کامل باشد.' : 'وزن را با عدد بنویسید.';
      else if (x.short) { const others = whIds.filter(k => k !== f.wh).map(k => [k, cellGrams(freeNow(k, l.slug))]).filter(o => o[1]); text = `${weight(x.short)} کم است.${others.length ? ` ${others.map(([k, g]) => `${warehouses[k]}: ${kilo(g)}`).join('، ')}` : ''}`; }
      else { bad = false; if (x.g) text = `بار: ${contents(x.units, x.loose)}${x.opened.length ? ` (با باز کردن ${contents(x.opened)})` : ''}`; }
      plan.textContent = text; plan.classList.toggle('bad', bad);
      li.querySelector('[data-warn]').textContent = m !== null && m < 0 ? `زیر قیمت تمام‌شده است: هر کیلو ${num(Math.round(c))} تومان` : '';
    });
    $('[data-grams]').textContent = w.grams ? kilo(w.grams) : '۰'; $('[data-goods]').textContent = num(w.goods); $('[data-total]').innerHTML = money(Math.max(0, w.total || 0));
    $('[data-about]').textContent = about[f.end]; $('[data-go]').textContent = done[f.end];
    return w;
  };
  drawCustomer(); drawLines();

  const add = async () => {
    const slug = await choose(f.wh); if (!slug) return $('[data-add]').focus();
    f.lines.push({ slug, unit: Math.max(LOOSE, ...bySlug[slug].packs.filter(k => k.on).map(k => k.g)), qty: 0, price: 0, own: false });
    $('[data-msg]').textContent = ''; drawLines(); ul.lastElementChild.querySelector('[data-qty]').focus();
  };
  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  main.onclick = async e => {
    if (e.target.closest('[data-add]')) return add();
    if (e.target.closest('[data-customer]')) { const c = await choosePerson('customers'); if (c) { f.customer = c.id; $('[data-msg]').textContent = ''; drawCustomer(); } return $('[data-customer]').focus(); }
    if (e.target.closest('[data-del]')) { f.lines.splice(f.lines.indexOf(lineOf(e.target)), 1); drawLines(); $('[data-add]').focus(); }
  };
  main.oninput = e => {
    const el = e.target, l = lineOf(el); $('[data-msg]').textContent = '';
    if (el.matches('[data-note]')) f.note = el.value;
    else if (el.matches('[data-freight]')) f.freight = typedInt(el);
    else if (el.matches('[data-off]')) f.off = typedInt(el);
    else if (l && el.matches('[data-qty]')) l.qty = typed(el);
    else if (l && el.matches('[data-price]')) { l.price = typedInt(el); l.own = el.value.trim() !== ''; }
    else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target;
    if (el.name === 'source') { f.source = el.value; if (f.source === 'phone' && f.end === 'now') { f.end = 'queue'; main.querySelector('[name=end][value=queue]').checked = true; } }
    if (el.name === 'end') f.end = el.value;
    if (el.matches('[data-wh]')) f.wh = el.value;
    if (el.matches('[data-unit]')) { const l = lineOf(el), i = f.lines.indexOf(l); l.unit = Number(el.value); l.own = false; drawLines(); ul.children[i].querySelector('[data-unit]').focus(); return; }
    sync();
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) { e.preventDefault(); if (e.target.closest('[data-lines]')) add(); } };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), stop = (text, el) => { $('[data-msg]').textContent = text; el?.focus(); };
    if (!f.customer) return stop('مشتری را انتخاب کنید.', $('[data-customer]'));
    if (!f.lines.length) return stop('دست‌کم یک کالا اضافه کنید.', $('[data-add]'));
    const bad = w.lines.findIndex(x => !x.ok);
    if (bad >= 0) { const l = f.lines[bad], name = bySlug[l.slug].name; return stop(w.lines[bad].short ? `موجودی ${name} در ${warehouses[f.wh]} کافی نیست.` : `تعداد، وزن و قیمت ${name} را کامل کنید.`, ul.children[bad].querySelector(l.qty > 0 && !(l.price > 0) ? '[data-price]' : '[data-qty]')); }
    if (Number.isNaN(f.freight) || Number.isNaN(f.off)) return stop('کرایه و تخفیف را با عدد بنویسید.', $(Number.isNaN(f.freight) ? '[data-freight]' : '[data-off]'));
    if (f.off > w.goods) return stop('تخفیف از مبلغ کالا بیشتر است.', $('[data-off]'));
    const c = personById('customers', f.customer);
    const doc = { wh: f.wh, customer: c.id, party: c.name, phone: c.phone, address: c.address, source: f.source, freight: f.freight, off: f.off, note: f.note.trim(), at: Date.now(), lines: w.lines.map(({ ok, short, ...l }) => l) };
    const saved = f.end === 'now' ? record({ type: 'out', ...doc }) : addOrder({ ...doc, status: f.end });
    if (!saved) return stop('موجودی همین الان تغییر کرد. دوباره بررسی کنید.');
    toast({ now: 'خروج ثبت شد و موجودی به‌روز است', queue: 'سفارش در صف آماده‌سازی است', wait: 'کالا برای مشتری نگه داشته شد' }[f.end]);
    f = null; location.hash = `#/${saved.id}`;
  };
}
