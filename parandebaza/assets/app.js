import { products, bySlug, BAG, MIN_WEIGHT } from './catalog.js';
import { quoteCart, addLine, cleanLines, betterStep, lineKey, isWeightPriced, tierOf } from './engine.js';
import { num, toman, weight, packName, packCount, readAmount, latin, loadText } from './format.js';
import { href, productRoute } from './routes.js';

const html = document.documentElement;
const ctx = { root: html.dataset.root, preview: 'preview' in html.dataset };
const link = (name, sub) => href(name, { ...ctx, sub });
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pic = slug => `<img src="${ctx.root}assets/img/${slug}-s.webp" width="240" height="363" alt="">`;
const UNIT = { g: 1, kg: 1000, t: 1e6 };

/* ---------- saved state ---------- */
const memory = {};
const save = (k, v, box = 'localStorage') => { memory[k] = v; try { window[box].setItem(k, JSON.stringify(v)); } catch { /* storage is off: keep it for this page */ } };
const load = (k, box = 'localStorage') => { try { return JSON.parse(window[box].getItem(k)) ?? memory[k]; } catch { return memory[k]; } };
const CART = 'pb.cart.v1', DRAFT = 'pb.checkout.v1';

let lines = cleanLines(load(CART), bySlug);
const quote = (l = lines) => quoteCart(l, bySlug);
function setLines(next) { lines = next; save(CART, lines); badge(); }
function badge() {
  for (const b of $$('[data-cart-count]')) { b.textContent = num(lines.length); b.hidden = !lines.length; }
}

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

/** Grams (or packs) of this kind that can still be added next to what is in the cart. */
function room(line) {
  const p = bySlug[line.slug], rest = quote();
  if (isWeightPriced(line)) {
    const all = p.stock.bags.reduce((s, [w, n]) => s + w * n, p.stock.loose);
    return all - rest.lines.filter(l => l.line.slug === line.slug && isWeightPriced(l.line)).reduce((s, l) => s + l.grams, 0);
  }
  const mine = lines.find(l => lineKey(l) === lineKey(line));
  return (p.stock.packs[line.pack] ?? 0) - (mine?.n ?? 0);
}
function shortage(line) {
  const left = Math.max(0, room(line));
  const inCart = lines.some(l => l.slug === line.slug);
  const what = isWeightPriced(line) ? weight(left) : packCount(line.pack, left);
  if (!left) return inCart ? 'همهٔ موجودی این کالا در سبد شماست.' : 'این کالا فعلاً موجود نیست.';
  return inCart ? `با احتساب سبد شما، ${what} دیگر موجود است.` : `موجودی فعلی ${what} است.`;
}
function add(line) {
  const next = addLine(lines, line);
  const q = quote(next);
  if (q.lines.some(l => l.line.slug === line.slug && l.load.short)) { toast(shortage(line), false); return false; }
  setLines(next);
  toast(`${describe(line)} ${bySlug[line.slug].name} به سبد اضافه شد.`);
  return true;
}

/** Reads an amount field. Returns { g } or { error }. */
function readWeight(input) {
  const unit = $(`[name="${input.id}-unit"]:checked`).value, n = readAmount(input.value);
  if (Number.isNaN(n)) return { error: 'مقدار را با عدد بنویسید، مثلاً ۵ یا ۲٫۵.' };
  const g = Math.round(n * UNIT[unit]);
  if (g < MIN_WEIGHT) return { error: `کمترین مقدار سفارش ${weight(MIN_WEIGHT)} است.` };
  return { g };
}
function writeWeight(input, g) {
  const unit = g >= 1e6 && g % 10_000 === 0 ? 't' : g >= 1000 ? 'kg' : 'g';
  input.value = num(g / UNIT[unit]);
  $(`[name="${input.id}-unit"][value="${unit}"]`).checked = true;
}

/** Message under an amount: an error, a shortage, or a cheaper next step. */
function advise(el, line, problem) {
  el.className = 'msg'; el.textContent = '';
  if (problem) { el.classList.add('bad'); el.textContent = problem; return; }
  if (line.kind !== 'weight') return;
  const b = betterStep(bySlug[line.slug], line.g);
  if (!b || b.grams > room(line)) return;
  el.classList.add('good');
  el.innerHTML = `<span>${weight(b.grams)} ${b.saves ? `${toman(b.saves)} ارزان‌تر از این مقدار است` : 'هم همین قیمت است'}.</span> <button type="button" data-set="${b.grams}">${weight(b.grams)} می‌خواهم</button>`;
}

/* ---------- pages ---------- */
function quick(root) {
  const form = $('[data-quick]', root), amount = $('#q-amount', form), msg = $('[data-q-msg]', form);
  const read = () => {
    const r = readWeight(amount), line = r.g && { slug: form.slug.value, kind: 'weight', g: r.g };
    return { line, problem: r.error ?? (r.g > room(line) ? shortage(line) : '') };
  };
  const draw = () => {
    const { line, problem } = read();
    const l = line && quote([line]).lines[0];
    $('[data-q-total]', form).textContent = l ? toman(l.total) : '';
    $('[data-q-kg]', form).textContent = l ? `هر کیلو ${toman(l.perKg)}` : '';
    amount.setAttribute('aria-invalid', !!problem);
    advise(msg, line, problem);
    return !problem && line;
  };
  form.addEventListener('input', draw);
  form.addEventListener('click', e => { const b = e.target.closest('[data-set]'); if (b) { writeWeight(amount, +b.dataset.set); draw(); amount.focus({ preventScroll: true }); } });
  form.addEventListener('submit', e => { e.preventDefault(); const line = draw(); if (line) { add(line); draw(); } else amount.focus(); });
  draw();
}

function plp(root, sub) {
  const grid = $('[data-grid]', root), cards = $$('.card', grid), find = $('#find', root), sort = $('#sort', root);
  const names = $$('[data-filter]', root).map(b => b.dataset.filter);
  let filter = names.includes(sub) ? sub : 'all';
  const plain = s => s.replace(/[\u200c\s]+/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
  const draw = () => {
    const words = plain(find.value).split(' ').filter(Boolean);
    let n = 0;
    for (const c of cards) {
      const p = bySlug[c.dataset.slug], text = plain(`${p.name} ${p.use}`);
      c.hidden = !((filter === 'all' || p.tags.includes(filter)) && words.every(w => text.includes(w)));
      n += !c.hidden;
    }
    const by = { up: 1, down: -1 }[sort.value];
    const at = c => products.findIndex(p => p.slug === c.dataset.slug);
    grid.append(...[...cards].sort((a, b) => by ? by * (bySlug[a.dataset.slug].perKg.bag - bySlug[b.dataset.slug].perKg.bag) : at(a) - at(b)), $('[data-tile]', grid));
    grid.hidden = !n;
    for (const b of $$('[data-filter]', root)) b.setAttribute('aria-pressed', b.dataset.filter === filter);
    $('[data-count]', root).textContent = n ? `${num(n)} محصول` : '';
    $('[data-none]', root).hidden = n > 0;
  };
  root.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]'), a = e.target.closest('[data-add-bag]');
    if (f) { filter = f.dataset.filter; if (!ctx.preview) history.replaceState(null, '', filter === 'all' ? location.pathname : `#${filter}`); draw(); }
    if (e.target.closest('[data-reset]')) { filter = 'all'; find.value = ''; draw(); }
    if (a) add({ slug: a.dataset.addBag, kind: 'pack', pack: BAG, n: 1 });
  });
  find.addEventListener('input', draw); sort.addEventListener('change', draw);
  draw();
}

function loadView(load, slug) {
  const units = [...load.bags.map(b => [b.w, b.n, b.w < BAG ? 'light' : '']), ...(load.packs ? [[load.packs.w, load.packs.n, 'pack']] : [])];
  const count = units.reduce((s, [, n]) => s + n, 0);
  const marks = count <= 40 ? units.map(([, n, c]) => `<i class="${c}"></i>`.repeat(n)).join('') : units.map(([, n, c]) => `<span><i class="${c}"></i>${num(n)} ×</span>`).join('');
  return `<div class="marks ${slug}" aria-hidden="true">${marks}${load.loose ? '<i class="fill"></i>' : ''}</div><p><b>بار شما:</b> ${loadText(load)}</p>`;
}

function pdp(root) {
  const slug = $('[data-product]', root).dataset.product, form = $('[data-buy]', root);
  const amount = $('#p-amount', form), count = $('#p-count', form), msg = $('[data-msg]', form);
  const read = () => {
    if (form.mode.value === 'weight') {
      const r = readWeight(amount);
      return r.error ? { problem: r.error } : { line: { slug, kind: 'weight', g: r.g } };
    }
    const n = readAmount(count.value);
    if (!Number.isInteger(n) || n < 1) return { problem: 'تعداد را با عدد کامل بنویسید.' };
    return { line: { slug, kind: 'pack', pack: +form.pack.value, n } };
  };
  const draw = () => {
    for (const m of $$('[data-mode]', form)) m.hidden = m.dataset.mode !== form.mode.value;
    let { line, problem } = read();
    if (line) {
      const asked = !isWeightPriced(line) ? line.n : line.kind === 'weight' ? line.g : line.pack * line.n;
      if (asked > room(line)) problem = shortage(line);
    }
    const l = line && quote([line]).lines[0];
    $('[data-total]', form).textContent = l ? toman(l.total) : '';
    $('[data-per]', form).textContent = l ? `${weight(l.grams)}، هر کیلو ${toman(l.perKg)}` : '';
    $('[data-load]', form).innerHTML = l && !problem && isWeightPriced(line) ? loadView(l.load, slug) : '';
    for (const t of $$('[data-tier]', root)) t.classList.toggle('on', !!l && isWeightPriced(line) && t.dataset.tier === tierOf(l.grams));
    for (const i of [amount, count]) i.setAttribute('aria-invalid', !!problem);
    advise(msg, line, problem);
    return !problem && line;
  };
  form.addEventListener('input', draw);
  form.addEventListener('click', e => {
    const s = e.target.closest('[data-step]'), g = e.target.closest('[data-g],[data-set]');
    if (s) { count.value = num(Math.max(1, (Math.floor(readAmount(count.value)) || 0) + +s.dataset.step)); draw(); }
    if (g) { writeWeight(amount, +(g.dataset.g ?? g.dataset.set)); draw(); }
  });
  form.addEventListener('submit', e => { e.preventDefault(); const line = draw(); if (line) { add(line); draw(); } else (form.mode.value === 'weight' ? amount : count).focus(); });
  draw();
}

const totals = q => `<dl class="tot"><div><dt>وزن کل</dt><dd>${weight(q.grams)}</dd></div><div><dt>هزینهٔ ارسال</dt><dd>جدا از این مبلغ</dd></div><div class="big"><dt>مبلغ کالا</dt><dd>${toman(q.total)}</dd></div></dl>`;

function cartPage(root) {
  const box = $('[data-cart]', root);
  const draw = () => {
    const q = quote();
    if (!lines.length) {
      box.innerHTML = `<div class="empty"><h2>سبد شما خالی است</h2><p>از یک بستهٔ کوچک تا یک بار کامل، از همین‌جا شروع کنید.</p><a class="btn y" href="${link('products')}">دیدن محصولات</a></div>`;
      return;
    }
    box.innerHTML = `<div class="cols"><ul class="lines">${q.lines.map(l => `<li data-key="${l.key}">
      <a class="pic ${l.product.tone}" href="${link(productRoute(l.product.slug))}" tabindex="-1" aria-hidden="true">${pic(l.product.slug)}</a>
      <div class="what"><h2><a href="${link(productRoute(l.product.slug))}">${l.product.name}</a></h2><p>${l.line.kind === 'weight' ? 'سفارش وزنی' : packName(l.line.pack)}، هر کیلو ${toman(l.perKg)}</p>
        ${mix(l, 'p')}
        ${l.load.short ? `<p class="msg bad">موجودی کافی نیست. ${isWeightPriced(l.line) ? weight(l.load.short) : packCount(l.line.pack, l.load.short / l.line.pack)} کم کنید.</p>` : ''}</div>
      <div class="step"><button type="button" data-d="1" aria-label="بیشتر">${ic('plus')}</button><output>${l.line.kind === 'weight' ? weight(l.line.g) : num(l.line.n)}</output><button type="button" data-d="-1" aria-label="کمتر">${ic('minus')}</button></div>
      <strong>${toman(l.total)}</strong>
      <button class="del" type="button" data-del aria-label="حذف ${l.product.name}">${ic('trash-2')}</button></li>`).join('')}</ul>
      <aside class="sum"><h2>خلاصهٔ سفارش</h2>${totals(q)}${q.ok ? `<a class="btn y wide" href="${link('checkout')}">ادامهٔ خرید ${ic('arrow-left')}</a>` : '<p class="msg bad">برای ادامه، مقدارهای ناموجود را کم کنید.</p>'}<a class="more" href="${link('products')}">افزودن محصول دیگر</a></aside></div>`;
  };
  // One press on a weight line moves it by a step that suits its size.
  const stepOf = g => g >= 1e6 ? 100_000 : g >= 50_000 ? 10_000 : g >= 5_000 ? 1_000 : g >= 1_000 ? 500 : 100;
  box.addEventListener('click', e => {
    const li = e.target.closest('[data-key]'), d = +(e.target.closest('[data-d]')?.dataset.d ?? 0), del = e.target.closest('[data-del]');
    if (!li || (!d && !del)) return;
    const key = li.dataset.key, line = lines.find(l => lineKey(l) === key);
    let next = null;
    if (!del) {
      if (line.kind === 'weight') { const s = stepOf(d < 0 ? line.g - 1 : line.g); next = { ...line, g: Math.max(MIN_WEIGHT, line.g + d * s) }; }
      else next = line.n + d < 1 ? line : { ...line, n: line.n + d };
      if (d > 0 && quote(lines.map(l => l === line ? next : l)).lines.some(l => l.line.slug === line.slug && l.load.short)) { toast(shortage(line), false); return; }
    }
    setLines(next ? lines.map(l => l === line ? next : l) : lines.filter(l => l !== line));
    draw();
    ($(`[data-key="${key}"] [data-d="${d}"]`, box) ?? $('a.btn', box))?.focus({ preventScroll: true });
  });
  draw();
}

const rules = {
  name: v => v.trim().length >= 3 || 'نام و نام خانوادگی را بنویسید.',
  mobile: v => /^(?:\+98|0098|0)?9\d{9}$/.test(latin(v).replace(/[\s-]/g, '')) || 'شمارهٔ موبایل را کامل بنویسید، مثل ۰۹۱۲۱۲۳۴۵۶۷.',
  province: v => !!v || 'استان را انتخاب کنید.',
  city: v => v.trim().length >= 2 || 'نام شهر را بنویسید.',
  address: v => v.trim().length >= 8 || 'نشانی را کامل‌تر بنویسید.',
  postal: v => !v.trim() || /^\d{10}$/.test(latin(v).replace(/[\s-]/g, '')) || 'کد پستی ۱۰ رقم است.',
};
const shipNames = { freight: 'باربری، کرایه در مقصد', city: 'ارسال شهری', pickup: 'تحویل از انبار' };

function checkoutPage(root) {
  const box = $('[data-checkout]', root), form = $('[data-order]', root), gate = $('[data-gate]', root);
  if (!lines.length) {
    box.innerHTML = `<h1>تکمیل خرید</h1><div class="empty"><h2>سبد شما خالی است</h2><p>اول محصولی انتخاب کنید.</p><a class="btn y" href="${link('products')}">دیدن محصولات</a></div>`;
    return;
  }
  const q = quote();
  $('[data-summary]', root).innerHTML = `<h2>سفارش شما</h2><ul>${q.lines.map(l => `<li>${pic(l.product.slug)}<div><b>${l.product.name}</b><span>${describe(l.line)}</span>${mix(l, 'span')}</div><strong>${toman(l.total)}</strong></li>`).join('')}</ul>${totals(q)}<a class="more" href="${link('cart')}">ویرایش سبد</a>`;
  $('[data-pay]', root).textContent = toman(q.total);
  if (!q.ok) { $('[data-form-msg]', root).textContent = 'موجودی بعضی کالاها کافی نیست. سبد را ویرایش کنید.'; $('[type=submit]', form).disabled = true; }

  const draft = load(DRAFT, 'sessionStorage') ?? {};
  for (const [k, v] of Object.entries(draft)) if (form.elements[k] && typeof v === 'string') form.elements[k].value = v;
  const ship = () => { $('[data-address]', form).hidden = form.ship.value === 'pickup'; };
  const active = () => Object.keys(rules).filter(k => form.ship.value !== 'pickup' || k === 'name' || k === 'mobile');
  const check = k => {
    const r = rules[k](form.elements[k].value), bad = r !== true;
    form.elements[k].setAttribute('aria-invalid', bad); $(`#${k}-e`, form).textContent = bad ? r : '';
    return !bad;
  };
  ship();
  form.addEventListener('input', e => {
    save(DRAFT, Object.fromEntries(new FormData(form)), 'sessionStorage');
    if (e.target.name === 'ship') ship();
    if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name);
  });
  form.addEventListener('focusout', e => { if (rules[e.target.name] && e.target.value) check(e.target.name); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = active().filter(k => !check(k));
    $('[data-form-msg]', form).textContent = bad.length ? 'چند مورد کامل نیست.' : '';
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    $('[data-gate-total]', gate).textContent = toman(q.total);
    gate.showModal();
  });
  $('[data-cancel]', gate).onclick = () => gate.close();
  gate.addEventListener('close', () => { if (gate.returnValue !== 'paid') $('[data-form-msg]', form).textContent = 'پرداخت انجام نشد. سبد شما سر جایش است.'; });
  $('[data-paid]', gate).onclick = () => {
    gate.close('paid');
    const code = `PB-${String(Date.now()).slice(-6)}`, pickup = form.ship.value === 'pickup';
    box.innerHTML = `<div class="done"><div class="tick">${ic('check')}</div><h1 tabindex="-1">سفارش آزمایشی ثبت شد</h1><p>شمارهٔ سفارش <b dir="ltr">${code}</b></p>
      <ul>${q.lines.map(l => `<li>${pic(l.product.slug)}<div><b>${l.product.name}، ${describe(l.line)}</b>${mix(l, 'span')}</div><strong>${toman(l.total)}</strong></li>`).join('')}</ul>
      <dl class="tot"><div><dt>گیرنده</dt><dd>${esc(form.elements.name.value.trim())}</dd></div><div><dt>تحویل</dt><dd>${shipNames[form.ship.value]}${pickup ? '' : `، ${esc(form.elements.city.value.trim())}`}</dd></div><div><dt>وزن کل</dt><dd>${weight(q.grams)}</dd></div><div class="big"><dt>پرداخت آزمایشی</dt><dd>${toman(q.total)}</dd></div></dl>
      <a class="btn y" href="${link('home')}">بازگشت به فروشگاه</a></div>`;
    setLines([]);
    save(DRAFT, {}, 'sessionStorage');
    scrollTo(0, 0); $('h1', box).focus({ preventScroll: true });
  };
}

/* ---------- start ---------- */
function mount(name, sub) {
  const main = $('main');
  if (name === 'home') quick(main);
  else if (name === 'products') plp(main, sub);
  else if (name === 'cart') cartPage(main);
  else if (name === 'checkout') checkoutPage(main);
  else pdp(main);
}

document.addEventListener('click', e => {
  const menu = $('.menu');
  if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
  if (e.target.closest('.toast a')) $('[data-toast]').classList.remove('on');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('.menu').open = false; });
addEventListener('storage', e => { if (e.key === CART) { lines = cleanLines(load(CART), bySlug); badge(); if (html.dataset.page === 'cart') location.reload(); } });
// Coming back with the browser's Back button can show a page kept from before the cart changed.
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

if (ctx.preview) {
  const views = Object.fromEntries($$('template[data-view]').map(t => [t.dataset.view, t]));
  let first = true;
  const show = () => {
    const h = location.hash.slice(1);
    if (h === 'main') return;
    const name = Object.keys(views).find(v => h === v || h.startsWith(`${v}-`)) ?? 'home', sub = h.slice(name.length + 1);
    if (!first || name !== 'home') {
      const old = $('main'), now = old.cloneNode(false);
      now.append(views[name].content.cloneNode(true)); old.replaceWith(now);
      for (const a of $$('.nav a, .menu a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${name}`);
    }
    html.dataset.page = name; mount(name, sub);
    const spot = name === 'home' && sub && document.getElementById(sub);
    if (spot) spot.scrollIntoView(); else if (!first) scrollTo(0, 0);
    first = false;
  };
  addEventListener('hashchange', show); show();
} else mount(html.dataset.page, location.hash.slice(1));
badge();
