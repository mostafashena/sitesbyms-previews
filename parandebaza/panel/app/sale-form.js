// Registering an order: find the customer, find goods by name, code or weight, and watch the invoice build up beside them.
// Goods handed over now leave the stock at once; goods sent later wait as an order.
import { bySlug, docs, warehouses, whIds, myWhs, freeNow, record, addOrder, orderById, docById, personById, costsNow, can } from './data.js';
import { cellGrams, cost, pick, LOOSE, BAG_FROM } from './core.js';
import { ship, byCount, orderedGrams } from './orders-core.js';
import { weighField, weighInput, weighClick, syncWeigh, weighed } from './scale.js';
import { popular } from './products-core.js';
import { margin } from './buying-core.js';
import { sellPrice } from './seed.js';
import { personCard, personProblem, keepPerson, againNote, walkIn, WALK_IN } from './people.js';
import { goodsPicker } from './goods.js';
import { ic, seg, whSelect, amount, typed, typedInt, kilo, weight, money, num, fa, contents, packName, esc, toast, head, field } from './ui.js';

const ends = { now: 'همین حالا', queue: 'ارسال بعدی', wait: 'نگه داشتن' };
const about = { now: 'کالا همین حالا از انبار خارج می‌شود.', queue: 'تا تأیید ارسال، در موجودی ارسالی می‌ماند.', wait: 'برای مشتری کنار می‌رود و بعد از ۲۴ ساعت یادآوری می‌شود.' };
const done = { now: 'ثبت و خروج کالا', queue: 'ثبت سفارش', wait: 'نگه داشتن کالا' };
const fresh = () => ({ wh: myWhs()[0], person: null, source: 'shop', end: 'now', lines: [], freight: 0, off: 0, note: '' });
let f = null; // kept while the panel is open, so leaving the page does not lose the order
export const dropSale = () => { f = null; };
/** The goods of an old sale at today's prices. */
const linesOf = d => d.lines.filter(l => bySlug[l.slug]?.active).map(l => ({ slug: l.slug, size: l.size, qty: l.size ? l.n : l.g / 1000, parts: [0], price: 0, own: false }));
export function copySale(d) {
  f = { ...fresh(), wh: myWhs().includes(d.wh) ? d.wh : myWhs()[0], person: d.customer === WALK_IN ? walkIn(d.party, d.phone) : d.customer ? { ...personById('customers', d.customer) } : null, source: d.source === 'shop' ? 'shop' : 'phone', end: d.source === 'shop' ? 'now' : 'queue', freight: d.freight ?? 0, off: d.off ?? 0,
    lines: linesOf(d) };
}
const real = l => l.size ? { slug: l.slug, size: l.size, n: l.qty } : { slug: l.slug, size: LOOSE, g: Math.round(l.qty * 1000) };
const fine = l => l.qty > 0 && (!l.size || Number.isInteger(l.qty));
/** Bags handed over now go on the scale here. The bags of an order are weighed when it is sent. */
const scaled = l => byCount(l) && f.end === 'now';
const heavy = l => !l.size || l.size >= BAG_FROM;

export function saleForm(main) {
  f ??= fresh(); f.lines = f.lines.filter(l => bySlug[l.slug]); if (!myWhs().includes(f.wh)) f.wh = myWhs()[0];
  const avg = can('cost') ? costsNow() : {}, costOf = slug => avg[slug]?.perKg ?? 0, floor = costsNow();
  main.className = 'desk-page';
  main.innerHTML = `<form class="entry" novalidate>${head({ back: ['out', 'خروج کالا'], title: 'ثبت سفارش' })}<div class="desk">
    <section class="card who-card"><div class="cardhead"><h2>مشتری</h2></div><div data-person></div><div data-again-box></div></section>
    <section class="card pick-card"><div class="cardhead"><h2>کالا</h2><label class="inline">خروج از${whSelect('data-wh', f.wh)}</label></div><p class="hint basis">کیسه را که انتخاب کنید، وزن واقعی کیسه‌ها فاکتور می‌شود. با «وزنی» دقیقاً همان وزن سفارش تحویل می‌شود.</p><div data-find></div></section>
    <aside class="card order"><div class="cardhead"><h2>سفارش</h2><span data-count></span></div><p class="blank" data-blank>${ic('shopping-cart')}کالا را از فهرست انتخاب کنید تا اینجا اضافه شود.</p><ul data-lines></ul>
      <div class="ways">${seg('source', { shop: 'حضوری', phone: 'تلفنی' }, f.source)}${seg('end', ends, f.end)}<p class="hint" data-about></p></div>
      <div class="inputs two">${field('کرایه', amount('data-freight', f.freight, 'تومان', 'کرایه'))}${field('تخفیف', amount('data-off', f.off, 'تومان', 'تخفیف'))}${field('توضیح', `<input data-note value="${esc(f.note)}" autocomplete="off">`, 'all')}</div>
      <div class="send"><div class="pay"><span>مبلغ نهایی<small data-grams></small></span><strong data-total></strong></div><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit" data-submit></button></div></aside></div>
    <button type="button" class="dock" data-dock><span data-dock-n></span><b data-dock-m></b><span>دیدن سفارش</span></button></form>`;
  const $ = s => main.querySelector(s), ul = $('[data-lines]');

  const work = () => {
    // All bags and kilos of one product count together for the price step.
    const sum = l => heavy(l) ? f.lines.filter(x => x.slug === l.slug && heavy(x) && fine(x)).reduce((s, x) => s + orderedGrams(real(x)), 0) : 0;
    const cells = {};
    const got = f.lines.map(l => {
      const cell = cells[l.slug] ??= freeNow(f.wh, l.slug), g = weighed(l.parts), line = fine(l) ? real(l) : { slug: l.slug, size: LOOSE, g: 0 };
      if (fine(l) && scaled(l) && g) {
        const before = structuredClone(cell), { bad, g: ordered, ...x } = ship(cell, line, { g });
        if (!bad) return { ...x, ordered, short: 0 };
        return { ...pick(before, line), weigh: bad };
      }
      return { ...pick(cell, line), weigh: fine(l) && scaled(l) ? 'empty' : '' };
    });
    const lines = f.lines.map((l, i) => { if (!l.own) l.price = Math.round(sellPrice(bySlug[l.slug], l.size, sum(l))); const { ordered, ...x } = got[i]; return { ...real(l), ...x, g: ordered, perKg: l.price, total: cost(ordered, l.price || 0), ok: fine(l) && !x.short && !x.weigh && l.price > 0 }; });
    const goods = lines.reduce((s, l) => s + l.total, 0);
    return { lines, goods, grams: lines.reduce((s, l) => s + l.g, 0), total: goods + (f.freight || 0) - (f.off || 0) };
  };
  const offer = () => againNote($('[data-again-box]'), 'customers', f.person, !f.lines.length);
  const drawLines = () => {
    ul.innerHTML = f.lines.map((l, i) => { const p = bySlug[l.slug], tag = l.size ? packName(l.size) : 'وزن دقیق'; return `<li data-i="${i}"><div class="title"><b>${esc(p.name)}</b><button type="button" class="icon" data-del aria-label="حذف ${esc(p.name)}">${ic('x')}</button></div>
      <div class="line"><span class="step"><button type="button" data-by="1" aria-label="یکی بیشتر">${ic('plus')}</button>${amount('data-qty', l.qty, l.size ? '' : 'کیلو', `تعداد ${tag}`)}<button type="button" data-by="-1" aria-label="یکی کمتر">${ic('minus')}</button></span><small>${tag}</small><output data-sum></output></div>
      <div class="line"><label>هر کیلو${amount('data-price', l.price, 'تومان', 'قیمت هر کیلو')}</label><small data-each></small></div>${scaled(l) ? weighField('وزن روی باسکول', l.parts) : ''}${byCount(l) ? `<button type="button" class="link" data-exact>${ic('scale')}سفارش وزنی شود</button>` : ''}<p class="msg" data-plan></p></li>`; }).join('');
    $('[data-blank]').hidden = !!f.lines.length; ul.hidden = !f.lines.length; offer(); sync();
  };
  const sync = () => {
    const w = work();
    w.lines.forEach((x, i) => {
      const li = ul.children[i], l = f.lines[i], price = li.querySelector('[data-price]'), plan = li.querySelector('[data-plan]'), c = costOf(l.slug), m = margin(l.price, floor[l.slug]?.perKg);
      if (!l.own && document.activeElement !== price) price.value = l.price ? num(l.price) : '';
      li.querySelector('[data-sum]').textContent = num(x.total);
      li.querySelector('[data-each]').textContent = l.size && l.price > 0 ? `هر ${heavy(l) ? 'کیسه' : 'بسته'} ${num(Math.round(l.price * l.size / 1000))}` : '';
      const others = x.short ? whIds.filter(k => k !== f.wh).map(k => [k, cellGrams(freeNow(k, l.slug))]).filter(o => o[1]) : [];
      const bad = Number.isNaN(l.qty) || (l.qty > 0 && !fine(l)) ? 'تعداد باید عدد کامل باشد.' : x.short ? `${l.size ? kilo(x.short) : weight(x.short)} کم است.${others.length ? ` ${others.map(([k, g]) => `${warehouses[k]}: ${kilo(g)}`).join('، ')}` : ''}` : '';
      syncWeigh(li, l.parts);
      const off = x.weigh === 'odd' || x.weigh === 'number' ? 'وزن با تعداد کیسه‌ها جور نیست.' : '', about = bad || !x.g || !byCount(l) ? '' : x.weigh ? `وزن کنید. باید حدود ${kilo(x.g)} باشد.` : scaled(l) ? '' : `حدود ${kilo(x.g)}. مبلغ دقیق بعد از توزین موقع ارسال معلوم می‌شود.`;
      const under = !bad && m !== null && m < 0 ? `زیر قیمت تمام‌شده است${c ? `: هر کیلو ${num(Math.round(c))} تومان` : ''}` : '', mixed = !bad && !l.size && x.g ? `بار: ${contents(x.units, x.loose)}${x.opened.length ? `، با باز کردن ${contents(x.opened)}` : ''}` : '';
      plan.textContent = [bad || off || under, about || mixed].filter(Boolean).join(' '); plan.className = bad || off ? 'msg' : under ? 'msg warn' : 'msg calm';
    });
    $('[data-count]').textContent = f.lines.length ? `${fa(f.lines.length)} ردیف` : ''; $('[data-grams]').textContent = w.grams ? kilo(w.grams) : ''; $('[data-total]').innerHTML = money(Math.max(0, w.total || 0));
    $('[data-about]').textContent = about[f.end]; $('[data-submit]').textContent = done[f.end];
    $('[data-dock]').hidden = !f.lines.length; $('[data-dock-n]').textContent = `${fa(f.lines.length)} ردیف`; $('[data-dock-m]').innerHTML = money(Math.max(0, w.total || 0));
    return w;
  };
  const clear = () => { $('[data-msg]').textContent = ''; };

  const picker = goodsPicker($('[data-find]'), {
    open: true, loose: 'وزنی', wh: () => f.wh,
    note: (p, s) => { const k = sellPrice(p, s, s); return !k ? 'بی‌قیمت' : s ? num(Math.round(k * s / 1000)) : num(Math.round(k)); },
    first: () => f.person?.id && f.person.id !== WALK_IN ? [['خریدهای قبلی این مشتری', popular(docs(), { customer: f.person.id }).slice(0, 8)]] : [],
    onPick: (slug, size) => {
      let i = f.lines.findIndex(l => l.slug === slug && l.size === size);
      if (i >= 0) f.lines[i].qty = (f.lines[i].qty || 0) + 1; else i = f.lines.push({ slug, size, qty: 1, parts: [0], price: 0, own: false }) - 1;
      clear(); drawLines(); ul.children[i].classList.add('fresh');
      // With a mouse and keyboard the count comes next, and Enter there goes back to the search box.
      if (matchMedia('(min-width:1021px)').matches) ul.children[i].querySelector('[data-qty]').focus(); else toast(`${bySlug[slug].name} اضافه شد`);
    } });
  personCard($('[data-person]'), 'customers', f, { quick: [WALK_IN], onChange: () => { clear(); offer(); picker.draw(); } });
  drawLines();
  if (matchMedia('(min-width:1021px)').matches) picker.focus();

  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  main.onclick = e => {
    const l = lineOf(e.target), by = e.target.closest('[data-by]');
    const again = e.target.closest('[data-again]'); if (again) { f.lines = linesOf(orderById(again.dataset.again) ?? docById(again.dataset.again)); clear(); drawLines(); return; }
    if (e.target.closest('[data-dock]')) $('.order').scrollIntoView({ behavior: 'smooth' });
    if (l && e.target.closest('[data-del]')) { f.lines.splice(f.lines.indexOf(l), 1); clear(); drawLines(); }
    if (l && by) { l.qty = Math.max(l.size ? 1 : 0, (l.qty || 0) + Number(by.dataset.by)); by.closest('.step').querySelector('input').value = l.qty ? num(l.qty) : ''; clear(); sync(); }
    if (l && weighClick(e, l.parts)) { clear(); sync(); }
    if (l && e.target.closest('[data-exact]')) { l.qty = (l.qty || 0) * l.size / 1000; l.size = LOOSE; l.parts = [0]; clear(); drawLines(); }
  };
  main.oninput = e => {
    const el = e.target, l = lineOf(el); clear();
    if (el.matches('[data-note]')) f.note = el.value; else if (el.matches('[data-freight]')) f.freight = typedInt(el); else if (el.matches('[data-off]')) f.off = typedInt(el);
    else if (l && el.matches('[data-qty]')) l.qty = typed(el); else if (l && el.matches('[data-price]')) { l.price = typedInt(el); l.own = el.value.trim() !== ''; } else if (!l || !weighInput(e, l.parts)) return;
    sync();
  };
  main.onchange = e => {
    const el = e.target;
    if (el.name === 'source') { f.source = el.value; const end = f.source === 'phone' ? f.end === 'now' ? 'queue' : f.end : 'now'; f.end = end; main.querySelector(`[name=end][value=${end}]`).checked = true; }
    else if (el.name === 'end') f.end = el.value; else if (el.matches('[data-wh]')) { f.wh = el.value; picker.draw(); } else return;
    clear(); drawLines();
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) { e.preventDefault(); if (e.target.closest('[data-lines]')) picker.focus(); } };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), stop = (text, el) => { $('[data-msg]').textContent = text; el?.focus(); };
    if (!f.lines.length) return stop('دست‌کم یک کالا انتخاب کنید.', $('[data-search]'));
    const who = personProblem('customers', f.person); if (who) return stop(who, $('[data-person] input'));
    const bad = w.lines.findIndex(x => !x.ok);
    if (bad >= 0) { const l = f.lines[bad], name = bySlug[l.slug].name; return stop(w.lines[bad].short ? `موجودی ${name} در ${warehouses[f.wh]} کافی نیست.` : w.lines[bad].weigh ? `وزن ${name} را از روی باسکول بنویسید.` : `تعداد و قیمت ${name} را کامل کنید.`, ul.children[bad].querySelector(w.lines[bad].weigh ? '[data-weigh]' : l.qty > 0 && !(l.price > 0) ? '[data-price]' : '[data-qty]')); }
    if (Number.isNaN(f.freight) || Number.isNaN(f.off)) return stop('کرایه و تخفیف را با عدد بنویسید.', $(Number.isNaN(f.freight) ? '[data-freight]' : '[data-off]'));
    if (f.off > w.goods) return stop('تخفیف از مبلغ کالا بیشتر است.', $('[data-off]'));
    const c = keepPerson('customers', f.person);
    const doc = { wh: f.wh, customer: c.id, party: c.name, phone: c.phone, address: c.address, source: f.source, freight: f.freight, off: f.off, note: f.note.trim(), at: Date.now(), lines: w.lines.map(({ ok, short, weigh, ...l }) => l) };
    const saved = f.end === 'now' ? record({ type: 'out', ...doc }) : addOrder({ ...doc, status: f.end });
    if (!saved) return stop('موجودی همین الان تغییر کرد. دوباره بررسی کنید.');
    toast({ now: 'خروج ثبت شد و موجودی به‌روز است', queue: 'سفارش در صف آماده‌سازی است', wait: 'کالا برای مشتری نگه داشته شد' }[f.end]);
    f = null; location.hash = `#/${saved.id}`;
  };
}
