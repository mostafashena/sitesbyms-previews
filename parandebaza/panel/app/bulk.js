// Changing many products at once: selling prices by percent or by toman, and the minimum stock.
import { bySlug, setPrices, setMins, costsNow, can } from './data.js';
import { changedPrice, margin } from './buying-core.js';
import { BAG_FROM } from './core.js';
import { priceRows, shownPrice } from './prices.js';
import { ic, seg, select, amount, typed, num, fa, kilo, pic, esc, dialog, toast, ask, empty, pager, section, field, formPage } from './ui.js';

const which = { all: 'همه', big: 'کیسه و فله', small: 'بسته‌ها' };
const fits = (on, key) => on === 'all' || (on === 'small') === (Number(key) > 0 && Number(key) < BAG_FROM);
let f = null, undo = null;
export const startBulk = slugs => { f = { slugs: [...slugs], way: 'up', unit: 'pct', by: 0, on: 'all', round: '100', page: 0 }; };
export const dropBulk = () => { f = undo = null; };
/** The last bulk change, for the products page to offer taking it back: { count, back() }. */
export const lastBulk = () => undo;
/** Keeps the prices from before a change of `count` products, as setPrices takes them. */
export const offerUndo = (count, before) => { undo = { count, back: () => { setPrices(before); undo = null; toast('قیمت‌های قبلی برگشت'); } }; };

export function bulkPrices(main) {
  if (!f?.slugs.length) { main.innerHTML = empty('محصولی انتخاب نشده است', 'در صفحه محصولات، «انتخاب گروهی» را بزنید.'); return; }
  const cost = can('cost') ? costsNow() : {};
  main.innerHTML = formPage({ back: ['products', 'محصولات'], title: 'تغییر گروهی قیمت', sub: 'قیمت تازه هر محصول را پیش از ذخیره می‌بینید.',
    cards: section('مقدار تغییر', `<div class="inputs two"><div class="f"><span>تغییر</span>${seg('way', { up: 'افزایش', down: 'کاهش' }, f.way)}</div><div class="f"><span>بر اساس</span>${seg('unit', { pct: 'درصد', toman: 'تومان' }, f.unit)}</div>${field('مقدار', '<span data-by-box></span>')}${field('گرد کردن قیمت', select('data-round', [['1', 'گرد نشود'], ['10', 'تا ۱۰ تومان'], ['100', 'تا ۱۰۰ تومان'], ['1000', 'تا ۱٬۰۰۰ تومان']], f.round))}<div class="f all"><span>روی کدام قیمت‌ها</span>${seg('on', which, f.on)}</div></div>`)
      + section('قیمت‌ها', '<div data-list></div>'),
    sum: [['محصول', 'data-n'], ['قیمت عوض می‌شود', 'data-p'], ...(can('cost') ? [['زیر قیمت تمام‌شده', 'data-loss']] : [])], save: 'ذخیره قیمت‌های تازه' });
  const $ = s => main.querySelector(s), PER = 20;
  const work = () => f.slugs.map(slug => bySlug[slug]).filter(Boolean).map(p => ({ p, rows: priceRows(p).filter(([key, , , was]) => was > 0 && fits(f.on, key)).map(([key, name, g, was]) => {
    const old = shownPrice(g, was), now = f.by > 0 ? changedPrice(old, { g, by: f.way === 'up' ? f.by : -f.by, unit: f.unit, round: Number(f.round) }) : old, perKg = now === old ? was : g ? now / g * 1000 : now;
    return { key, name, was, old, now, perKg, loss: (margin(perKg, cost[p.slug]?.perKg) ?? 0) < 0 };
  }) }));
  const byBox = () => { $('[data-by-box]').innerHTML = amount('data-by', f.by, f.unit === 'pct' ? '٪' : 'تومان در کیلو', 'مقدار تغییر'); };
  const draw = () => {
    const w = work(), all = w.flatMap(x => x.rows), pages = Math.ceil(w.length / PER); f.page = Math.max(0, Math.min(f.page, pages - 1));
    $('[data-list]').innerHTML = `<ul class="bulk">${w.slice(f.page * PER, (f.page + 1) * PER).map(({ p, rows }) => `<li><div class="maincell">${pic(p.slug)}<span><b>${esc(p.name)}</b><small>${fa(esc(p.code))}</small></span><button type="button" class="icon" data-off="${p.slug}" aria-label="برداشتن ${esc(p.name)} از فهرست">${ic('x')}</button></div><div class="diffs">${rows.map(r => `<span class="${r.now <= 0 || r.loss ? 'bad' : ''}"><small>${r.name}</small>${r.now === r.old ? `<b>${num(r.old)}</b>` : `<s>${num(r.old)}</s><b>${num(r.now)}</b>`}${r.loss ? '<em>زیر تمام‌شده</em>' : ''}</span>`).join('') || '<small>قیمتی برای تغییر ندارد</small>'}</div></li>`).join('')}</ul>${pager(f.page, pages)}`;
    $('[data-n]').textContent = num(w.length); $('[data-p]').textContent = num(all.filter(r => r.now !== r.old).length); if ($('[data-loss]')) $('[data-loss]').textContent = num(all.filter(r => r.loss).length);
    return w;
  };
  byBox(); draw();
  main.oninput = e => { if (e.target.matches('[data-by]')) { f.by = typed(e.target); $('[data-msg]').textContent = ''; draw(); } };
  main.onchange = e => {
    const el = e.target;
    if (el.name === 'unit') { f.unit = el.value; f.by = 0; byBox(); } else if (el.name === 'way' || el.name === 'on') f[el.name] = el.value; else if (el.matches('[data-round]')) f.round = el.value; else return;
    $('[data-msg]').textContent = ''; draw();
  };
  main.onclick = e => {
    const off = e.target.closest('[data-off]'), page = e.target.closest('[data-page]');
    if (off) { f.slugs = f.slugs.filter(s => s !== off.dataset.off); if (f.slugs.length) draw(); else bulkPrices(main); }
    if (page) { f.page = Number(page.dataset.page); draw(); $('[data-list]').scrollIntoView({ block: 'start' }); }
  };
  main.onsubmit = async e => {
    e.preventDefault();
    const stop = text => { $('[data-msg]').textContent = text; $('[data-by]').focus(); };
    if (!(f.by > 0)) return stop('مقدار تغییر را با عدد بنویسید.');
    const w = work(), changed = w.map(x => ({ p: x.p, rows: x.rows.filter(r => r.now !== r.old) })).filter(x => x.rows.length);
    if (w.some(x => x.rows.some(r => r.now <= 0))) return stop('با این کاهش، قیمت بعضی کالاها صفر یا منفی می‌شود.');
    if (!changed.length) return stop('با این مقدار قیمتی عوض نمی‌شود. گرد کردن را کمتر کنید.');
    const loss = changed.flatMap(x => x.rows).filter(r => r.loss).length;
    if (!await ask(`قیمت ${num(changed.length)} محصول عوض شود؟`, loss && can('cost') ? `${num(loss)} قیمت زیر قیمت تمام‌شده می‌شود. بعد از ذخیره می‌توانید برگردانید.` : 'بعد از ذخیره هم می‌توانید برگردانید.', 'تغییر قیمت')) return;
    const take = k => Object.fromEntries(changed.map(x => [x.p.slug, Object.fromEntries(x.rows.map(r => [r.key, r[k]]))])), before = take('was');
    setPrices(take('perKg')); f = null;
    offerUndo(changed.length, before);
    toast(`قیمت ${num(changed.length)} محصول عوض شد`); location.hash = '#/products';
  };
}

/** Asks one minimum for all chosen products. Resolves to true once saved. */
export const editMins = slugs => new Promise(done => {
  let saved = false;
  const d = dialog('ask person', `<form novalidate><h2>حداقل موجودی ${num(slugs.length)} محصول</h2><p>وقتی موجودی در دسترس کمتر از این شود، در داشبورد هشدار می‌آید. خالی یعنی بدون هشدار.</p>${field('حداقل برای هر محصول', amount('data-min', slugs.length === 1 ? (bySlug[slugs[0]].min ?? 0) / 1000 : 0, 'کیلو', 'حداقل موجودی به کیلو'))}<p class="msg" role="alert"></p><div><button class="btn green" type="submit">ذخیره</button><button class="btn soft" type="button" data-close>برگشت</button></div></form>`);
  const input = d.querySelector('[data-min]'); input.focus();
  d.querySelector('[data-close]').onclick = () => d.close();
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const n = typed(input); if (!(n >= 0)) { d.querySelector('.msg').textContent = 'وزن را با عدد بنویسید.'; return; } setMins(slugs, Math.round(n * 1000)); saved = true; toast(n ? `حداقل موجودی ${kilo(n * 1000)} شد` : 'هشدار کمبود برداشته شد'); d.close(); };
  d.addEventListener('close', () => done(saved));
});
