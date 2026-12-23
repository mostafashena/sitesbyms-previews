import { products, bySlug, birds, kinds, sizes, delivery, BAG } from './catalog.js';
import { quoteCart, addLine, cleanLines, lineKey, isWeightPriced, tierOf, stockAfter, sellable, shipCost } from './engine.js';
import { num, toman, weight, packName, packCount, readAmount, latin, loadText, words, when, clock } from './format.js';
import { href, productRoute } from './routes.js';
import { search, plain } from './search.js';
import { makeHolds, HOLD_MS } from './holds.js';
import { contact, isOpen } from './contact.js';
import { ic, shot, orderBox, step } from './views.js';

const html = document.documentElement;
const ctx = { root: html.dataset.root, preview: 'preview' in html.dataset };
const link = (name, sub) => href(name, { ...ctx, sub });
const visit = (name, sub) => { location.href = link(name, sub); };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lineShot = l => shot(ctx, l.slug, isWeightPriced(l) ? 'sack' : 'pouch', true);
const pic = l => `<img src="${lineShot(l)}" width="150" height="200" alt="">`;
const UNIT = { kg: 1000, t: 1e6 };

/* ---------- saved state ---------- */
const memory = {};
const box = kind => ({
  get(k) { try { const v = window[kind].getItem(k); return v === null ? memory[k] : JSON.parse(v); } catch { return memory[k]; } },
  set(k, v) { memory[k] = v; try { window[kind].setItem(k, JSON.stringify(v)); } catch { /* storage is off: keep it for this page */ } },
});
const local = box('localStorage'), session = box('sessionStorage');
const CART = 'pb.cart.v1', DRAFT = 'pb.checkout.v1', ORDERS = 'pb.orders.v1', TRY = 'pb.try.v1', FIND = 'pb.find.v1', ME = 'pb.me.v1';
if (!session.get(ME)) session.set(ME, Math.random().toString(36).slice(2));
const holds = makeHolds(local, session.get(ME));

let lines = cleanLines(local.get(CART), bySlug);
const quote = (l = lines) => quoteCart(l, bySlug, holds.taken());
function setLines(next) {
  lines = next; local.set(CART, lines);
  if (holds.mine()) { if (lines.length && quote().ok) holds.take(lines); else holds.release(); }
  badge();
}
function badge() { for (const b of $$('[data-cart-count]')) { b.textContent = num(lines.length); b.hidden = !lines.length; } }

let toastTimer;
function toast(text, withCart = true) {
  const t = $('[data-toast]');
  t.innerHTML = `${ic(withCart ? 'check' : 'circle-alert')}<span>${esc(text)}</span>${withCart ? `<a href="${link('cart')}">دیدن سبد</a>` : ''}`;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 5000);
}
const describe = l => l.kind === 'weight' ? weight(l.g) : packCount(l.pack, l.n);
/** What the parcel is made of, unless that would only repeat the order. */
const mix = (l, tag) => { const t = loadText(l.load); return l.load.short || t === describe(l.line) ? '' : `<${tag} class="mix">${t}</${tag}>`; };

/** The first line of `next` that stock cannot cover, in words, or ''. */
function shortage(next, slug) {
  const l = quote(next).lines.find(x => x.load.short && (!slug || x.line.slug === slug));
  if (!l) return '';
  const stock = stockAfter(l.product, holds.taken()), held = holds.taken().some(t => t.slug === l.line.slug);
  const left = isWeightPriced(l.line) ? weight(sellable(stock)) : packCount(l.line.pack, stock.packs[l.line.pack] ?? 0);
  return `موجودی ${left} است${lines.some(x => x.slug === l.line.slug) ? ' و بخشی از آن در سبد شماست' : ''}.${held ? ' قسمتی از موجودی فعلا برای خریدار دیگری نگه داشته شده.' : ''}`;
}

/* ---------- ordering several packs at once ---------- */
function order(form, onAdd) {
  const slug = form.dataset.orderBox, product = bySlug[slug];
  const msg = $('[data-msg]', form), big = $('[data-weight]', form), button = $('[type=submit]', form);
  const read = () => {
    const out = [];
    for (const i of $$('[data-n]', form)) {
      const n = i.value.trim() === '' ? 0 : readAmount(i.value);
      if (!Number.isInteger(n) || n > 99_999) return { problem: 'تعداد را با عدد کامل بنویسید.', at: i };
      if (n) out.push({ slug, kind: 'pack', pack: +i.dataset.n, n });
    }
    if (big?.value.trim()) {
      const n = readAmount(big.value), g = Math.round(n * UNIT[form.unit.value] / 10) * 10;
      if (Number.isNaN(n)) return { problem: 'وزن را با عدد بنویسید، مثلا ۷۵ یا ۲٫۵.', at: big };
      if (g && g < BAG) return { problem: `سفارش وزنی از ${weight(BAG)} شروع می‌شود. برای کمتر از آن، بسته کوچک انتخاب کنید.`, at: big, offer: [BAG] };
      if (g > 1e9) return { problem: 'این وزن بیشتر از حد سفارش آنلاین است.', at: big };
      if (g % BAG) return { problem: 'سفارش وزنی با کیسه کامل ۵۰ کیلویی ارسال می‌شود.', at: big, offer: [Math.floor(g / BAG) * BAG, Math.ceil(g / BAG) * BAG] };
      if (g) out.push({ slug, kind: 'weight', g });
    }
    return { out };
  };
  const draw = () => {
    const { out, problem, at, offer = [] } = read();
    for (const i of $$('input:not([type=radio])', form)) i.setAttribute('aria-invalid', i === at);
    for (const li of $$('[data-pack]', form)) li.classList.toggle('on', !!out?.some(l => l.pack === +li.dataset.pack));
    big?.closest('li').classList.toggle('on', !!out?.some(l => l.kind === 'weight'));
    const q = out?.length ? quote(out) : null;
    const short = q && shortage(out.reduce(addLine, lines), slug);
    $('[data-total]', form).textContent = q ? toman(q.total) : 'انتخاب بسته و تعداد';
    $('[data-sum]', form).textContent = q ? `مجموع ${weight(q.grams)}` : '';
    button.disabled = !q || !!short;
    const g = q?.lines.filter(l => isWeightPriced(l.line)).reduce((s, l) => s + l.grams, 0) ?? 0;
    for (const t of $$('[data-tier]', form.closest('[data-product]') ?? form)) t.classList.toggle('on', g > 0 && t.dataset.tier === tierOf(g));
    msg.className = 'msg'; msg.textContent = '';
    if (problem || short) { msg.classList.add('bad'); msg.innerHTML = `<span>${problem ?? short}</span>${offer.map(o => ` <button type="button" data-set="${o}">${weight(o)}</button>`).join('')}`; }
    else if (out.length === 1 && out[0].kind === 'weight') {
      if (loadText(q.lines[0].load) !== describe(out[0])) { msg.classList.add('info'); msg.textContent = `بار شما: ${loadText(q.lines[0].load)}`; }
    }
    return !problem && !short && out.length ? out : null;
  };
  form.addEventListener('input', draw);
  form.addEventListener('focusin', e => { if (e.target.matches('[data-n]')) e.target.select(); });
  form.addEventListener('focusout', e => { if (e.target.matches('[data-n]') && !e.target.value.trim()) e.target.value = num(0); });
  form.addEventListener('click', e => {
    const s = e.target.closest('[data-step]'), set = e.target.closest('[data-set]');
    if (s) { const i = $('input', s.parentElement); i.value = num(Math.max(0, (Math.floor(readAmount(i.value)) || 0) + +s.dataset.step)); draw(); }
    if (set) { big.value = num(+set.dataset.set / 1000); form.unit.value = 'kg'; draw(); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const out = draw();
    if (!out) return;
    setLines(out.reduce(addLine, lines));
    toast(out.length === 1 ? `${describe(out[0])} ${product.name} به سبد اضافه شد.` : `${num(out.length)} نوع بسته ${product.name} به سبد اضافه شد.`);
    for (const i of $$('[data-n]', form)) i.value = num(0);
    if (big) big.value = '';
    draw(); onAdd?.();
  });
  draw();
}

function openSheet(slug) {
  const d = $('[data-sheetbox]'), p = bySlug[slug];
  d.innerHTML = `<div class="shead ${p.tone}"><img src="${shot(ctx, slug, 'sack')}" alt=""><div><h2 id="sheet-t" tabindex="-1">${p.name}</h2><p>${p.use}</p><a href="${link(productRoute(slug))}">عکس‌ها و جزئیات</a></div><button class="tool" type="button" data-close aria-label="بستن">${ic('x')}</button></div>${orderBox(ctx, p)}`;
  order($('form', d), () => d.close());
  d.showModal();
  $('h2', d).focus();
}

/* ---------- product search ---------- */
function finder(el, onPick) {
  const input = $('input', el), listbox = $('ul', el);
  let found = [], at = -1;
  const close = () => { listbox.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); at = -1; };
  const mark = i => {
    const all = $$('[role=option]', listbox);
    at = (i + all.length) % all.length;
    all.forEach((o, k) => o.setAttribute('aria-selected', k === at));
    all[at].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', all[at].id);
  };
  const all = () => { session.set(FIND, input.value.trim()); close(); $('[data-findbox]').close(); if (html.dataset.page === 'products') { ctx.preview ? dispatchEvent(new Event('hashchange')) : location.assign(link('products')); if (!ctx.preview) location.reload(); } else visit('products'); };
  const draw = () => {
    found = search(products, input.value); const shown = found.slice(0, 5), more = input.value.trim() && found.length > 5;
    listbox.innerHTML = shown.map((p, i) => `<li role="option" id="${input.id}-${i}" aria-selected="false" data-slug="${p.slug}"><img src="${shot(ctx, p.slug, 'sack', true)}" width="150" height="200" alt=""><span><b>${p.name}</b><small>${p.use}</small></span><em>هر کیلو ${toman(p.perKg.bag)}</em></li>`).join('')
      + (more ? `<li role="option" class="all" id="${input.id}-all" aria-selected="false" data-all>دیدن هر ${num(found.length)} نتیجه ${ic('arrow-left')}</li>` : '')
      + (shown.length ? '' : '<li class="no">محصولی با این نام پیدا نشد. نام پرنده را امتحان کنید.</li>');
    listbox.hidden = false; at = -1; input.setAttribute('aria-expanded', 'true');
  };
  const pick = o => { if (o.dataset.slug) { close(); input.value = ''; onPick(o.dataset.slug); } else all(); };
  input.addEventListener('input', draw);
  input.addEventListener('focus', draw);
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !listbox.hidden) { e.preventDefault(); e.stopPropagation(); close(); return; }
    const options = $$('[role=option]', listbox);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (listbox.hidden) draw(); else if (options.length) mark(at < 0 && e.key === 'ArrowUp' ? -1 : at + (e.key === 'ArrowDown' ? 1 : -1)); }
    if (e.key === 'Enter') { e.preventDefault(); if (at >= 0) pick(options[at]); else if (found.length === 1) pick(options[0]); else if (input.value.trim() && found.length) all(); }
  });
  listbox.addEventListener('pointerdown', e => e.preventDefault());
  listbox.addEventListener('click', e => { const o = e.target.closest('[role=option]'); if (o) pick(o); });
  // In the search panel the list stays when the phone keyboard is put away.
  input.addEventListener('blur', () => { if (!input.closest('dialog')) close(); });
  return { draw };
}

/* ---------- pages ---------- */
function home(root) {
  const el = $('[data-finder]', root);
  finder(el, openSheet);
}

const PAGE = 12;
function plp(root, sub) {
  const grid = $('[data-grid]', root), form = $('[data-facets]', root), find = $('#find', root), sort = $('#sort', root), more = $('[data-more]', root);
  const cards = new Map($$('.card', grid).map(c => [c.dataset.slug, c]));
  const labels = Object.fromEntries([...Object.entries(birds).map(([k, b]) => [k, b.name]), ...Object.entries(kinds), ...Object.entries(sizes).map(([k, s]) => [k, s[0]])]);
  let shown = PAGE;
  find.value = session.get(FIND) ?? ''; session.set(FIND, '');
  const first = sub && $(`[value="${CSS.escape(sub)}"]`, form);
  if (first) first.checked = true;
  const draw = () => {
    const on = name => $$(`[name=${name}]:checked`, form).map(i => i.value), b = on('bird'), k = on('kind'), z = on('size');
    let hits = search(products, find.value).filter(p => (!b.length || b.some(x => p.birds.includes(x))) && (!k.length || k.includes(p.kind)) && (!z.length || p.packs.some(x => z.some(s => sizes[s][1](x.g)))));
    if (sort.value) hits = [...hits].sort((x, y) => (sort.value === 'up' ? 1 : -1) * (x.perKg.bag - y.perKg.bag));
    const view = hits.slice(0, shown);
    for (const c of cards.values()) c.hidden = true;
    for (const p of view) cards.get(p.slug).hidden = false;
    grid.append(...view.map(p => cards.get(p.slug)));
    const all = [...b, ...k, ...z];
    $('[data-count]', root).textContent = hits.length ? `${num(hits.length)} محصول` : '';
    $('[data-active]', root).innerHTML = all.map(v => `<button type="button" data-off="${v}" aria-label="حذف فیلتر ${labels[v]}">${labels[v]}${ic('x')}</button>`).join('');
    const n = $('[data-filter-count]', root); n.textContent = num(all.length); n.hidden = !all.length;
    more.hidden = hits.length <= shown;
    $('[data-none]', root).hidden = hits.length > 0; grid.hidden = !hits.length;
  };
  const fresh = () => { shown = PAGE; draw(); };
  const drawer = open => { form.classList.toggle('open', open); document.body.classList.toggle('locked', open); };
  root.addEventListener('click', e => {
    const off = e.target.closest('[data-off]');
    if (off) { $(`[value="${off.dataset.off}"]`, form).checked = false; fresh(); }
    if (e.target.closest('[data-reset]')) { form.reset(); find.value = ''; fresh(); }
    if (e.target.closest('[data-filters]')) drawer(!form.classList.contains('open'));
    if (e.target.closest('[data-more]')) { shown += PAGE; draw(); }
  });
  form.addEventListener('change', fresh); form.addEventListener('submit', e => e.preventDefault());
  find.addEventListener('input', fresh); sort.addEventListener('change', draw);
  draw();
}

function gallery(el) {
  const rail = $('[data-rail]', el), pics = $$('figure', rail), thumbs = $$('[data-thumb]', el);
  const at = () => Math.round(Math.abs(rail.scrollLeft) / rail.clientWidth);
  const go = i => rail.scrollTo({ left: -((i + pics.length) % pics.length) * rail.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' });
  const sync = () => thumbs.forEach((t, k) => t.toggleAttribute('aria-current', k === at()));
  rail.addEventListener('scroll', sync, { passive: true });
  rail.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); go(at() + d); } });
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-thumb]'), a = e.target.closest('[data-go]');
    if (t) go(+t.dataset.thumb);
    if (a) go(at() + +a.dataset.go);
  });
}

const shipWay = () => { const w = session.get(DRAFT)?.ship; return Object.hasOwn(delivery, w ?? '') ? w : 'freight'; };
/** The amount to pay: goods and delivery together. */
const payable = (q, way = shipWay()) => q.total + shipCost(way, q.grams);
const shipLabel = cost => cost === null ? 'متغیر' : cost ? toman(cost) : 'رایگان';
const shipText = (way, grams) => shipLabel(shipCost(way, grams));
const finalName = way => delivery[way].varies ? 'قابل پرداخت' : 'مبلغ نهایی';
const freightNote = 'کرایه باربری متغیر است و در این مبلغ نیست.';
const totals = (q, way = shipWay()) => `<dl class="tot"><div><dt>کالا، ${weight(q.grams)}</dt><dd>${toman(q.total)}</dd></div><div><dt>${delivery[way].name}</dt><dd>${shipText(way, q.grams)}</dd></div><div class="big"><dt>${finalName(way)}</dt><dd>${toman(payable(q, way))}</dd></div></dl>${delivery[way].varies ? `<p class="freight">${ic('truck')}${freightNote}</p>` : ''}`;
const emptyCart = `<div class="empty"><h2>سبد شما خالی است</h2><p>محصول را با نام خودش یا نام پرنده پیدا کنید.</p><a class="btn y" href="${link('products')}">دیدن محصولات</a></div>`;

function cartPage(root) {
  const el = $('[data-cart]', root);
  const draw = () => {
    if (!lines.length) { el.innerHTML = emptyCart; return; }
    const q = quote();
    el.innerHTML = `<div class="cols"><ul class="lines">${q.lines.map(l => `<li data-key="${l.key}">
      <a class="pic ${l.product.tone}" href="${link(productRoute(l.product.slug))}" tabindex="-1" aria-hidden="true">${pic(l.line)}</a>
      <div class="what"><h2><a href="${link(productRoute(l.product.slug))}">${l.product.name}</a></h2><p>${l.line.kind === 'weight' ? 'سفارش به وزن' : packName(l.line.pack)}، هر کیلو ${toman(l.perKg)}</p>${mix(l, 'p')}
        ${l.load.short ? `<p class="msg bad">موجودی کافی نیست. ${isWeightPriced(l.line) ? weight(l.load.short) : packCount(l.line.pack, l.load.short / l.line.pack)} کم کنید.</p>` : ''}</div>
      ${l.line.kind === 'weight' ? `<div class="step"><button type="button" data-step="1" aria-label="بیشتر">${ic('plus')}</button><output>${weight(l.line.g)}</output><button type="button" data-step="-1" aria-label="کمتر">${ic('minus')}</button></div>` : step('data-count', l.line.n, `تعداد ${l.product.name}`)}
      <strong>${toman(l.total)}</strong>
      <button class="del" type="button" data-del aria-label="حذف ${l.product.name}">${ic('trash-2')}</button></li>`).join('')}</ul>
      <aside class="sum"><h2>خلاصه سفارش</h2>${totals(q)}${q.ok ? `<a class="btn y wide" href="${link('checkout')}">ادامه خرید ${ic('arrow-left')}</a><p class="fine">${ic('lock-keyhole')}با ادامه خرید، موجودی ۱۵ دقیقه برای شما نگه داشته می‌شود.</p>` : '<p class="msg bad">برای ادامه، مقدارهای ناموجود را کم کنید.</p>'}<a class="more" href="${link('products')}">افزودن محصول دیگر</a></aside></div>${q.ok ? `<div class="paybar"><div><span>${finalName(shipWay())}</span><strong>${toman(payable(q))}</strong></div><a class="btn y" href="${link('checkout')}">ادامه خرید ${ic('arrow-left')}</a></div>` : ''}`;
  };
  // One press on a weight line moves it by a step that suits its size.
  const stepOf = g => g >= 1e6 ? 100_000 : BAG;
  const change = (li, make, focus) => {
    const key = li.dataset.key, line = lines.find(l => lineKey(l) === key), next = make(line);
    const list = next ? lines.map(l => l === line ? next : l) : lines.filter(l => l !== line);
    const more = next && (next.g ?? next.n) > (line.g ?? line.n), short = more && shortage(list, line.slug);
    if (short) toast(short, false); else setLines(list);
    draw();
    ($(`[data-key="${key}"] ${focus}`, el) ?? $('a.btn', el))?.focus({ preventScroll: true });
  };
  el.addEventListener('click', e => {
    const li = e.target.closest('[data-key]'), d = +(e.target.closest('[data-step]')?.dataset.step ?? 0);
    if (li && e.target.closest('[data-del]')) change(li, () => null, '.none');
    else if (li && d) change(li, l => l.kind === 'weight' ? { ...l, g: Math.max(BAG, l.g + d * stepOf(d < 0 ? l.g - 1 : l.g)) } : { ...l, n: Math.max(1, l.n + d) }, `[data-step="${d}"]`);
  });
  el.addEventListener('change', e => {
    if (!e.target.matches('[data-count]')) return;
    const n = readAmount(e.target.value);
    change(e.target.closest('[data-key]'), l => Number.isInteger(n) && n > 0 && n < 1e5 ? { ...l, n } : l, '[data-count]');
  });
  draw();
}

/* ---------- the 15-minute hold ---------- */
let ticking;
function countdown(root, onEnd) {
  clearInterval(ticking);
  const tick = () => {
    if (!root.isConnected) return clearInterval(ticking);
    const h = holds.mine(), left = h ? h.until - Date.now() : 0;
    for (const t of $$('[data-clock]', root)) t.textContent = clock(left);
    for (const b of $$('[data-hold-bar]', root)) b.style.width = `${left / HOLD_MS * 100}%`;
    for (const x of $$('[data-hold]', root)) { x.hidden = !h; x.classList.toggle('soon', left < 120_000); }
    if (!h) { clearInterval(ticking); onEnd(); }
  };
  ticking = setInterval(tick, 1000); tick();
}
const expired = title => `<div class="empty late">${ic('clock')}<h2>${title}</h2><p>موجودی آزاد شد. سبد شما سر جایش است و می‌توانید دوباره آن را نگه دارید.</p><div class="acts"><button class="btn y" type="button" data-again>رزرو دوباره</button><a class="btn g" href="${link('cart')}">دیدن سبد</a></div></div>`;
function again(el) {
  $('[data-again]', el).onclick = () => { if (quote().ok) { holds.take(lines); if (html.dataset.page === 'checkout') location.reload(); else visit('checkout'); } else visit('cart'); };
}

const rules = {
  name: v => v.trim().length >= 3 || 'نام و نام خانوادگی را بنویسید.',
  mobile: v => /^(?:\+98|0098|0)?9\d{9}$/.test(latin(v).replace(/[\s-]/g, '')) || 'شماره موبایل را کامل بنویسید، مثل ۰۹۱۲۱۲۳۴۵۶۷.',
  province: v => !!v || 'استان را انتخاب کنید.',
  city: v => v.trim().length >= 2 || 'نام شهر را بنویسید.',
  address: v => v.trim().length >= 8 || 'نشانی را کامل‌تر بنویسید.',
  postal: v => !v.trim() || /^\d{10}$/.test(latin(v).replace(/[\s-]/g, '')) || 'کد پستی ۱۰ رقم است.',
};

/** A searchable list in a dialog. `button` shows the choice and `field` keeps it for the form. */
function picker(box, button, field, onPick) {
  const input = $('input', box), items = $$('[data-province]', box), none = $('.none', box);
  const show = () => { if (field.value) button.textContent = field.value; button.classList.toggle('has', !!field.value); for (const b of items) b.setAttribute('aria-pressed', b.dataset.province === field.value); };
  const hits = () => items.filter(b => !b.parentElement.hidden);
  const filter = () => { const t = plain(input.value); for (const b of items) b.parentElement.hidden = !plain(b.dataset.province).includes(t); none.hidden = hits().length > 0; };
  const pick = b => { field.value = b.dataset.province; show(); box.close(); onPick(); };
  button.addEventListener('click', () => { input.value = ''; filter(); box.showModal(); if (matchMedia('(hover:hover)').matches) input.focus(); else $('h2', box).focus(); $('[aria-pressed=true]', box)?.scrollIntoView({ block: 'nearest' }); });
  input.addEventListener('input', filter);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim() && hits()[0]) pick(hits()[0]); } });
  box.addEventListener('click', e => { const b = e.target.closest('[data-province]'); if (b) pick(b); });
  show();
}

function checkoutPage(root) {
  const el = $('[data-checkout]', root), form = $('[data-order]', root), gate = $('[data-gate]', root);
  if (!lines.length) { el.innerHTML = `<h1>تکمیل خرید</h1>${emptyCart}`; return; }
  const q = quote();
  if (!q.ok) { el.innerHTML = `<h1>تکمیل خرید</h1><div class="empty"><h2>موجودی کافی نیست</h2><p>${shortage(lines)}</p><a class="btn y" href="${link('cart')}">ویرایش سبد</a></div>`; return; }
  const late = session.get('pb.late.v1');
  const timeUp = () => { if (gate.open) gate.close('late'); session.set('pb.late.v1', true); el.innerHTML = `<h1>تکمیل خرید</h1>${expired('۱۵ دقیقه تمام شد')}`; again(el); scrollTo(0, 0); };
  if (late && !holds.mine()) { timeUp(); session.set('pb.late.v1', false); return; }
  holds.take(lines); session.set('pb.late.v1', false);
  countdown(root, timeUp);

  $('[data-summary]', root).innerHTML = `<h2>سفارش شما</h2><ul>${q.lines.map(l => `<li>${pic(l.line)}<div><b>${l.product.name}</b><span>${describe(l.line)}</span>${mix(l, 'span')}</div><strong>${toman(l.total)}</strong></li>`).join('')}</ul><div data-totals></div><a class="more" href="${link('cart')}">ویرایش سبد</a>`;
  for (const e of $$('[data-ship-price]', form)) e.textContent = shipText(e.dataset.shipPrice, q.grams);
  const total = () => payable(q, form.ship.value);

  const draft = session.get(DRAFT) ?? {};
  for (const [k, v] of Object.entries(draft)) if (form.elements[k] && typeof v === 'string') form.elements[k].value = v;
  const ship = () => {
    $('[data-address]', form).hidden = form.ship.value === 'pickup';
    $('[data-totals]', root).innerHTML = totals(q, form.ship.value); $('[data-pay]', root).textContent = toman(total());
  };
  const active = () => Object.keys(rules).filter(k => form.ship.value !== 'pickup' || k === 'name' || k === 'mobile');
  const save = () => session.set(DRAFT, Object.fromEntries(new FormData(form)));
  const control = k => k === 'province' ? $('#province-b', form) : form.elements[k];
  const check = k => {
    const r = rules[k](form.elements[k].value), bad = r !== true;
    control(k).setAttribute('aria-invalid', bad); $(`#${k}-e`, form).textContent = bad ? r : '';
    return !bad;
  };
  ship();
  picker($('[data-pick]', root), control('province'), form.elements.province, () => { save(); check('province'); });
  form.addEventListener('input', e => {
    save();
    if (e.target.name === 'ship') ship();
    if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name);
  });
  form.addEventListener('focusout', e => { if (rules[e.target.name] && e.target.value) check(e.target.name); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = active().filter(k => !check(k));
    $('[data-form-msg]', form).textContent = bad.length ? 'چند مورد کامل نیست.' : '';
    if (bad.length) { control(bad[0]).focus(); return; }
    $('[data-gate-total]', gate).textContent = toman(total());
    gate.showModal();
  });

  const code = () => session.get(TRY)?.code ?? `PB-${String(Date.now()).slice(-6)}`;
  $('[data-cancel]', gate).onclick = () => gate.close();
  gate.addEventListener('close', () => { if (!gate.returnValue) $('[data-form-msg]', form).textContent = 'پرداخت انجام نشد. موجودی هنوز برای شما نگه داشته شده است.'; });
  $('[data-pay-late]', gate).onclick = () => { holds.expire(); countdown(root, timeUp); };
  $('[data-pay-fail]', gate).onclick = () => { session.set(TRY, { code: code(), at: Date.now(), total: total() }); gate.close('fail'); visit('failed'); };
  $('[data-pay-ok]', gate).onclick = () => {
    if (!holds.mine()) return timeUp();
    const id = code(), v = k => form.elements[k].value.trim(), pickup = form.ship.value === 'pickup';
    const saved = { code: id, at: Date.now(), name: v('name'), mobile: latin(v('mobile')).replace(/[\s-]/g, '').replace(/^(?:\+98|0098|0)?/, '0'), ship: form.ship.value, address: pickup ? '' : [v('province'), v('city'), v('address')].join('، '), postal: pickup ? '' : latin(v('postal')), lines, rows: q.lines.map(l => ({ slug: l.product.slug, view: isWeightPriced(l.line) ? 'sack' : 'pouch', name: l.product.name, what: describe(l.line), mix: loadText(l.load), grams: l.grams, perKg: l.perKg, total: l.total })), grams: q.grams, goods: q.total, shipping: shipCost(form.ship.value, q.grams), total: total() };
    local.set(ORDERS, [saved, ...(local.get(ORDERS) ?? [])].slice(0, 20));
    holds.sell(lines); clearInterval(ticking);
    lines = []; local.set(CART, []); session.set(DRAFT, {}); session.set(TRY, null); badge();
    gate.close('ok'); visit('invoice', id);
  };
}

function failedPage(root) {
  const el = $('[data-failed]', root), t = session.get(TRY), out = $('.box', el);
  if (!t || !lines.length) { out.innerHTML = `<h1>پرداخت ناموفقی ثبت نشده است</h1><a class="btn y" href="${link('products')}">دیدن محصولات</a>`; return; }
  out.innerHTML = `<div class="sign bad">${ic('x')}</div><h1>پرداخت انجام نشد</h1><p>بانک پرداخت را تایید نکرد. سفارش ثبت نشده و سبد شما سر جایش است.</p>
    <dl class="tot"><div><dt>شماره پیگیری</dt><dd dir="ltr">${t.code}</dd></div><div><dt>زمان</dt><dd>${when(t.at)}</dd></div><div class="big"><dt>مبلغ</dt><dd>${toman(t.total)}</dd></div></dl>
    <p class="fine">اگر مبلغی از حساب شما کم شده، بانک معمولا تا ۷۲ ساعت آن را به همان کارت برمی‌گرداند.</p>
    <div class="acts"><a class="btn y" href="${link('checkout')}">پرداخت دوباره</a><a class="btn g" href="${link('cart')}">ویرایش سبد</a></div>`;
  countdown(root, () => { out.innerHTML = expired('پرداخت انجام نشد و زمان رزرو تمام شد'); again(out); });
}

function invoicePage(root, sub) {
  const el = $('[data-invoice]', root), all = local.get(ORDERS) ?? [], o = sub ? all.find(x => x.code === sub) : all[0];
  if (!o) { el.innerHTML = `<div class="box"><h1>فاکتوری پیدا نشد</h1><p>فاکتور فقط در همان مرورگری دیده می‌شود که خرید در آن انجام شده است.</p><a class="btn y" href="${link('products')}">دیدن محصولات</a></div>`; return; }
  const shipping = o.shipping ?? (delivery[o.ship].varies ? null : 0);
  const printRows = o.rows.reduce((n, x) => n + (x.mix !== x.what ? 1.8 : 1), 0); // a second line counts as part of a row
  const digits = t => esc(t).replace(/\d/g, d => num(+d));
  el.innerHTML = `<div class="paid"><div class="sign">${ic('check')}</div><div><h1>سفارش شما ثبت شد</h1><p>${esc(o.name)} عزیز، پرداخت آزمایشی انجام شد.</p></div>${ctx.preview ? '' : `<button class="btn w" type="button" data-print>${ic('printer')}چاپ یا ذخیره PDF</button>`}</div>
  <article class="invoice" style="--n:${printRows}"><header><img src="${ctx.root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="200" height="72"><h2>فاکتور فروش</h2>
      <div class="sumup"><span>${ic('check')}پرداخت شد</span><strong>${toman(o.total)}</strong><p>${words(o.total)} تومان</p></div>
      <dl><div><dt>شماره فاکتور</dt><dd dir="ltr">${esc(o.code)}</dd></div><div><dt>تاریخ</dt><dd>${when(o.at)}</dd></div></dl></header>
    <dl class="who"><div>${ic('user')}<dt>خریدار</dt><dd>${esc(o.name)}</dd><dd dir="ltr">${digits(o.mobile)}</dd></div><div>${ic(o.ship === 'pickup' ? 'store' : 'map-pin')}<dt>${delivery[o.ship].name}</dt><dd>${o.address ? esc(o.address) : 'تحویل حضوری'}</dd>${o.postal ? `<dd>کد پستی ${digits(o.postal)}</dd>` : ''}</div></dl>
    <table><thead><tr><th scope="col">کالا</th><th scope="col">وزن</th><th scope="col">هر کیلو</th><th scope="col">مبلغ</th></tr></thead><tbody>${o.rows.map(r => `<tr><td>${bySlug[r.slug] ? `<i class="${bySlug[r.slug].tone}"><img src="${shot(ctx, r.slug, r.view, true)}" alt=""></i>` : ''}<div><b>${r.name}</b><span>${r.what}</span>${r.mix !== r.what ? `<small>${r.mix}</small>` : ''}</div></td><td data-l="وزن">${weight(r.grams)}</td><td data-l="هر کیلو">${num(r.perKg)}</td><td data-l="مبلغ">${num(r.total)}</td></tr>`).join('')}</tbody></table>
    <dl class="tot"><div><dt>جمع کالا، ${weight(o.grams)}</dt><dd>${toman(o.goods ?? o.total)}</dd></div><div><dt>${delivery[o.ship].name}</dt><dd>${shipLabel(shipping)}</dd></div><div class="big"><dt>${shipping === null ? 'مبلغ پرداخت‌شده' : 'مبلغ نهایی'}</dt><dd>${toman(o.total)}</dd></div></dl>
    <p class="fine">${shipping === null ? `${freightNote} ` : ''}این فاکتور آزمایشی است و ارزش مالی ندارد. مشخصات رسمی فروشنده پیش از راه‌اندازی اضافه می‌شود.</p></article>
  <div class="acts after"><a class="btn y" href="${link('home')}">بازگشت به فروشگاه</a><button class="btn plain" type="button" data-reset-test>پاک کردن داده‌های آزمایشی</button></div>`;
  const print = $('[data-print]', el);
  if (print) print.onclick = () => window.print();
  $('[data-reset-test]', el).onclick = () => { holds.reset(); local.set(ORDERS, []); visit('home'); toast('سفارش‌ها و رزروهای آزمایشی پاک شد.', false); };
}

/* ---------- start ---------- */
function mount(name, sub) {
  $('[data-toast]').classList.remove('on');
  const main = $('main');
  // Only the tab row moves: scrollIntoView would cancel the browser's own scroll to a #section.
  const tab = $('.helpnav [aria-current]');
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
  if (name === 'home') home(main);
  else if (name === 'products') plp(main, sub);
  else if (name === 'cart') cartPage(main);
  else if (name === 'checkout') checkoutPage(main);
  else if (name === 'failed') failedPage(main);
  else if (name === 'invoice') invoicePage(main, sub);
  else if (name === 'contact') {
    const o = $('[data-open]', main), open = isOpen(new Date());
    o.textContent = open ? 'الان باز است' : 'الان بسته است؛ پیام بگذارید'; o.classList.toggle('on', open); o.hidden = false;
  } else if (name.startsWith('p-')) { gallery($('[data-gallery]', main)); order($('[data-order-box]', main)); }
}

/* iOS does not shrink the page for the keyboard: it slides everything up, fixed panels included. So panels follow the part of
   the screen that is really visible: --vt from the top, --vb from the bottom, --vh high. */
const eye = window.visualViewport, probe = document.body.appendChild(document.createElement('div'));
probe.className = 'probe';
function fit() {
  const set = (k, v) => v === null ? html.style.removeProperty(k) : html.style.setProperty(k, `${Math.round(v)}px`);
  const free = probe.offsetHeight - eye.height, moved = eye.scale < 1.02 && (free > 1 || eye.offsetTop > 1);
  set('--vt', moved ? eye.offsetTop : null); set('--vh', moved ? eye.height : null);
  set('--vb', moved ? Math.max(0, free - eye.offsetTop) : null);
}
if (eye) { eye.addEventListener('resize', fit); eye.addEventListener('scroll', fit); }

finder($('[data-findbox] [data-finder]'), slug => { $('[data-findbox]').close(); visit(productRoute(slug)); });
document.addEventListener('click', e => {
  const menu = $('.menu'), sheet = e.target.closest('[data-sheet]'), d = e.target.closest('dialog');
  if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
  if (sheet) openSheet(sheet.dataset.sheet);
  if (e.target.closest('[data-find]')) { $('[data-findbox]').showModal(); $('#find-all').focus({ preventScroll: true }); }
  if (d && (e.target.closest('[data-close]') || e.target.closest('a') || (e.target === d && !d.matches('.gate')))) d.close();
  const talk = $('[data-talk]'), chan = e.target.closest('[data-chan]');
  if (chan && contact.sample) { e.preventDefault(); toast('این اطلاعات تماس نمونه است و هنوز به جایی وصل نیست.', false); }
  if (talk.open && (!talk.contains(e.target) || chan)) talk.open = false;
  if (e.target.closest('.toast a')) $('[data-toast]').classList.remove('on');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('.menu').open = false; $('[data-talk]').open = false; } });
addEventListener('storage', e => { if (e.key === CART) { lines = cleanLines(local.get(CART), bySlug); badge(); if (html.dataset.page === 'cart') location.reload(); } });
// Coming back with the browser's Back button can show a page kept from before the cart changed.
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

if (ctx.preview) {
  const views = Object.fromEntries($$('template[data-view]').map(t => [t.dataset.view, t]));
  const names = Object.keys(views).sort((a, b) => b.length - a.length);
  let first = true;
  const show = () => {
    const h = location.hash.slice(1);
    if (h === 'main') return;
    const name = names.find(v => h === v || h.startsWith(`${v}-`)) ?? 'home', sub = h.slice(name.length + 1);
    if (!first || name !== 'home') {
      const old = $('main'), now = old.cloneNode(false);
      now.append(views[name].content.cloneNode(true)); old.replaceWith(now);
      for (const a of $$('.nav a, .menu a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${name}`);
    }
    document.body.classList.remove('locked');
    html.dataset.page = name; mount(name, sub);
    const spot = sub && !name.startsWith('p-') && document.getElementById(sub);
    if (spot) spot.scrollIntoView(); else if (!first) scrollTo({ top: 0, behavior: 'instant' });
    first = false;
  };
  addEventListener('hashchange', show); show();
} else {
  mount(html.dataset.page, location.hash.slice(1));
  // Links such as products/#layer or invoice/#PB-1 used while already on that page.
  addEventListener('hashchange', () => { if (/^(products|invoice)$/.test(html.dataset.page)) location.reload(); });
}
badge();
