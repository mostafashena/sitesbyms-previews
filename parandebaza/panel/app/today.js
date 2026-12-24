// Today's prices: one main price per product, typed straight down the list. The other prices of the product follow in step.
import { products, kinds, birds, costsNow, setPrices, can } from './data.js';
import { changedPrice, margin } from './buying-core.js';
import { searchProducts, ofBrand } from './products-core.js';
import { brandFilter, kindFilter } from './products.js';
import { priceRows, shownPrice } from './prices.js';
import { offerUndo } from './bulk.js';
import { startPriceList } from './price-list.js';
import { ic, chips, select, amount, typed, num, fa, ago, weight, pic, esc, ask, pager, section, formPage, toast } from './ui.js';

const fresh = () => ({ typed: new Map(), follow: true, q: '', kind: '', brand: '', page: 0 });
let f = fresh();
export const dropToday = () => { f = fresh(); };
const short = key => key === 'loose' ? 'فله' : key === 'wholesale' ? 'عمده' : weight(Number(key));
/** The price that leads: per kilo in the largest pack, or the price of that pack when the product has no bags. */
const lead = p => priceRows(p).filter(([key]) => Number(key)).at(-1);

export function todayPrices(main) {
  const cost = can('cost') ? costsNow() : {}, brand = brandFilter()[0], kind = kindFilter(), PER = 30;
  main.innerHTML = formPage({ back: ['products', 'محصولات'], title: 'قیمت امروز', sub: 'قیمت تازه را جلوی هر محصول بنویسید. هر کدام را خالی بگذارید، عوض نمی‌شود.',
    cards: section('قیمت‌ها', `${chips('kind', kind[1], kind[2], f.kind)}<div class="filters"><label class="searchbox">${ic('search')}<input type="search" data-q placeholder="نام، برند یا کد" aria-label="جست‌وجو" value="${esc(f.q)}"></label>${brand ? select('data-brand aria-label="برند"', brand[2], f.brand) : ''}</div><div data-list></div>`)
      + '<div class="manybar savebar" data-bar hidden><b></b><span><button type="submit" class="btn yellow">ذخیره قیمت‌ها</button></span></div>',
    sum: [['قیمت تازه', 'data-n'], ...(can('cost') ? [['زیر قیمت تمام‌شده', 'data-loss']] : [])],
    extra: `<label class="switch"><span>بقیه بسته‌ها، فله و عمده هم به همان نسبت عوض شود</span><input type="checkbox" role="switch" data-follow${f.follow ? ' checked' : ''}></label>`, save: 'ذخیره قیمت‌های امروز' });
  const $ = s => main.querySelector(s);

  /** What the typed price does to a product: every price that changes, or null when nothing was typed or it is the same. */
  const work = p => {
    const n = f.typed.get(p.slug), [key, , g, was] = lead(p), old = shownPrice(g, was);
    if (!n || n === old) return null;
    const rows = priceRows(p).filter(r => r[0] === key || (f.follow && old && r[3] > 0)).map(([k, name, grams, before]) => {
      const now = k === key ? n : changedPrice(shownPrice(grams, before), { g: grams, by: (n / old - 1) * 100, unit: 'pct', round: 100 });
      return { key: k, name, now, was: before, perKg: grams ? now / grams * 1000 : now };
    });
    return { p, rows, pct: old ? Math.round((n / old - 1) * 1000) / 10 : null, wrong: rows.some(r => !(r.now > 0)), loss: rows.some(r => (margin(r.perKg, cost[p.slug]?.perKg) ?? 0) < 0) };
  };
  const note = p => {
    const w = work(p), key = lead(p)[0];
    if (!w) return p.pricedAt ? `آخرین تغییر: ${ago(p.pricedAt)}` : '';
    if (w.wrong) return '<span class="bad">قیمت را با عدد درست بنویسید.</span>';
    const rest = w.rows.filter(r => r.key !== key).map(r => `<span>${short(r.key)} <b>${num(r.now)}</b></span>`).join('');
    return `${w.pct === null ? '' : `<b class="${w.pct < 0 ? 'down' : 'up'}">${fa(Math.abs(w.pct)).replace('.', '٫')}٪ ${w.pct < 0 ? 'کمتر' : 'بیشتر'}</b> `}${rest}${w.loss ? ' <span class="bad">زیر قیمت تمام‌شده</span>' : ''}`;
  };
  const changed = () => products.map(work).filter(Boolean);
  const sum = () => { const w = changed(); $('[data-bar]').hidden = !w.length; $('[data-bar] b').textContent = `${num(w.length)} قیمت تازه`; $('[data-n]').textContent = `${num(w.length)} محصول`; if ($('[data-loss]')) $('[data-loss]').textContent = num(w.filter(x => x.loss).length); };
  const draw = () => {
    const pool = products.filter(p => p.active && lead(p) && (!f.kind || p.kind === f.kind) && ofBrand(p, f.brand)), all = searchProducts(pool, f.q, kinds, birds).map(x => x.p), pages = Math.ceil(all.length / PER);
    f.page = Math.max(0, Math.min(f.page, pages - 1));
    $('[data-list]').innerHTML = (all.length ? `<ul class="today">${all.slice(f.page * PER, (f.page + 1) * PER).map(p => {
      const [, name, g, was] = lead(p), old = shownPrice(g, was);
      return `<li data-slug="${p.slug}">${pic(p.slug)}<span class="what"><b>${esc(p.name)}</b><small>${name}، ${old ? `اکنون ${num(old)}` : 'بدون قیمت'}</small></span>${amount('data-now enterkeyhint="next"', f.typed.get(p.slug) || 0, g ? 'هر بسته' : 'هر کیلو', `قیمت تازه ${esc(p.name)}`)}<small data-note>${note(p)}</small></li>`;
    }).join('')}</ul>` : '<p class="hint">محصولی با این مشخصات نیست.</p>') + pager(f.page, pages);
    main.querySelectorAll('[data-now]').forEach(i => { i.placeholder = 'قیمت تازه'; });
    sum();
  };
  draw();
  main.oninput = e => {
    const el = e.target, row = el.closest('[data-slug]');
    if (el.matches('[data-q]')) { f.q = el.value; f.page = 0; draw(); }
    if (!row) return;
    const p = products.find(x => x.slug === row.dataset.slug), n = typed(el);
    if (el.value.trim()) f.typed.set(p.slug, n > 0 ? n : NaN); else f.typed.delete(p.slug);
    el.closest('.amount').classList.toggle('wrong', !!el.value.trim() && !(n > 0));
    row.querySelector('[data-note]').innerHTML = Number.isNaN(f.typed.get(p.slug)) ? '<span class="bad">قیمت را با عدد درست بنویسید.</span>' : note(p);
    $('[data-msg]').textContent = ''; sum();
  };
  main.onchange = e => {
    const el = e.target;
    if (el.name === 'kind') f.kind = el.value; else if (el.matches('[data-brand]')) f.brand = el.value; else if (el.matches('[data-follow]')) f.follow = el.checked; else return;
    if (!el.matches('[data-follow]')) f.page = 0;
    draw();
  };
  // Enter goes down the list, so a whole list can be typed without touching the mouse.
  main.onkeydown = e => {
    if (e.key !== 'Enter' || !e.target.matches('[data-now], [data-q]')) return;
    e.preventDefault();
    const all = [...main.querySelectorAll('[data-now]')], next = all[all.indexOf(e.target) + 1];
    if (next) { next.focus(); next.select(); } else e.target.blur();
  };
  main.onclick = e => { const b = e.target.closest('[data-page]'); if (b) { f.page = Number(b.dataset.page); draw(); $('.today').scrollIntoView({ block: 'start' }); } };
  main.onsubmit = async e => {
    e.preventDefault();
    const stop = text => { $('[data-msg]').textContent = text; };
    const bad = [...f.typed].find(([, n]) => Number.isNaN(n)), w = changed(), loss = w.filter(x => x.loss).length;
    if (bad) return stop(`قیمت «${products.find(p => p.slug === bad[0]).name}» درست نیست.`);
    if (w.some(x => x.wrong)) return stop('یکی از قیمت‌ها صفر می‌شود. قیمت را بررسی کنید.');
    if (!w.length) return stop('هنوز قیمت تازه‌ای نوشته نشده است.');
    // A digit too many or too few is the usual slip, so big jumps are named before saving.
    const jumps = w.filter(x => Math.abs(x.pct ?? 0) >= 30).map(x => x.p.name);
    if (!await ask(`قیمت ${num(w.length)} محصول عوض شود؟`, [jumps.length ? `تغییر این محصول‌ها بیشتر از ۳۰٪ است: ${jumps.slice(0, 4).join('، ')}${jumps.length > 4 ? ` و ${num(jumps.length - 4)} محصول دیگر` : ''}.` : '', loss && can('cost') ? `${num(loss)} محصول زیر قیمت تمام‌شده می‌شود.` : '', 'بعد از ذخیره هم می‌توانید برگردانید.'].filter(Boolean).join(' '), 'ذخیره قیمت‌ها')) return;
    const take = k => Object.fromEntries(w.map(x => [x.p.slug, Object.fromEntries(x.rows.map(r => [r.key, r[k]]))])), before = take('was');
    setPrices(take('perKg')); offerUndo(w.length, before); f = fresh();
    toast(`قیمت ${num(w.length)} محصول عوض شد`); startPriceList(products.filter(p => p.active).map(p => p.slug)); location.hash = '#/products/price-list';
  };
}
