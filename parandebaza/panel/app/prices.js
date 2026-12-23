// Selling prices, set by hand. The panel only shows the cost price and the margin beside them.
import { bySlug, setPrices } from './data.js';
import { margin } from './buying-core.js';
import { BAG_FROM } from './core.js';
import { WHOLESALE } from './seed.js';
import { ic, num, fa, packName, weight, typed, amount, esc, dialog, toast } from './ui.js';

const small = g => g && g < BAG_FROM;
/** Every price a product has: [key, name, grams for a price per pack or 0 for a price per kilo, price per kilo]. */
export const priceRows = p => [
  ...[...p.packs].filter(k => k.on).sort((a, b) => a.g - b.g).map(k => [String(k.g), packName(k.g), small(k.g) ? k.g : 0, k.perKg]),
  ...(p.loose.on === false ? [] : [['loose', 'فله', 0, p.loose.perKg]]),
  ...(p.packs.some(k => k.on && !small(k.g)) ? [['wholesale', `عمده، از ${weight(WHOLESALE)}`, 0, p.wholesale]] : []),
];
export const shownPrice = (g, perKg) => perKg ? Math.round(g ? perKg * g / 1000 : perKg) : 0;
export function marginText(sell, cost) {
  const m = margin(sell, cost);
  return m === null ? '<span class="gain none">سود نامشخص</span>' : `<span class="gain${m < 0 ? ' loss' : ''}">${fa(Math.abs(Math.round(m * 1000) / 10)).replace('.', '٫')}٪ ${m < 0 ? 'زیان' : 'سود'}</span>`;
}

/** Price fields of one product. `set` holds changed prices per kilo and is written to as the person types. */
export function priceFields(p, set) {
  return `<ul class="prices">${priceRows(p).map(([key, name, g, was]) => `<li data-price="${key}" data-g="${g}"><b>${name}</b>${amount('data-sell', shownPrice(g, set[key] ?? was), g ? 'هر بسته' : 'هر کیلو', `قیمت فروش ${name}`)}<span data-gain></span><small data-was></small></li>`).join('')}</ul>`;
}
export function syncPrices(box, p, set, cost) {
  for (const [key, , g, was] of priceRows(p)) {
    const li = box.querySelector(`[data-price="${key}"]`), now = set[key] ?? was;
    li.querySelector('[data-gain]').innerHTML = marginText(now, cost);
    li.querySelector('[data-was]').textContent = [g && now ? `هر کیلو ${num(Math.round(now))}` : '', set[key] !== undefined && was ? `قبلاً ${num(shownPrice(g, was))}` : ''].filter(Boolean).join('، ');
  }
}
/** Reads one price field into `set`. False when it is not a price. */
export function readPrice(input, p, set) {
  const li = input.closest('[data-price]'), key = li.dataset.price, g = Number(li.dataset.g), n = typed(input), was = priceRows(p).find(r => r[0] === key)[3];
  input.closest('.amount').classList.toggle('wrong', !(n >= 0));
  if (!(n >= 0)) { set[key] = NaN; return false; }
  if (n === shownPrice(g, was)) delete set[key]; else set[key] = g ? n / g * 1000 : n;
  return true;
}
export const pricesOk = set => Object.values(set).every(v => v > 0);

export const editPrices = (slug, cost) => new Promise(done => {
  const p = bySlug[slug], set = {}; let saved = false;
  const d = dialog('pricebox', `<form novalidate><header><h2>قیمت فروش ${esc(p.name)}</h2><button type="button" class="icon" data-close aria-label="بستن">${ic('x')}</button></header><p class="hint">${cost ? `قیمت تمام‌شده هر کیلو ${num(Math.round(cost))} تومان` : 'هنوز قیمت تمام‌شده ندارد.'}</p>${priceFields(p, set)}<p class="msg" role="alert"></p><button class="btn green wide" type="submit">ذخیره قیمت‌ها</button></form>`);
  syncPrices(d, p, set, cost);
  d.oninput = e => { if (e.target.matches('[data-sell]')) { readPrice(e.target, p, set); d.querySelector('.msg').textContent = ''; syncPrices(d, p, set, cost); } };
  d.querySelector('[data-close]').onclick = () => d.close();
  d.querySelector('form').onsubmit = e => { e.preventDefault(); if (!pricesOk(set)) { d.querySelector('.msg').textContent = 'قیمت‌ها را با عدد بنویسید.'; return; } if (Object.keys(set).length) { setPrices({ [slug]: set }); saved = true; toast('قیمت‌ها ذخیره شد'); } d.close(); };
  d.addEventListener('close', () => done(saved));
});
