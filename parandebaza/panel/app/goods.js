// The one way to choose goods, in every form: a search box for name, code or pack size, the categories, two filters, and each product with its packs.
import { products, bySlug, docs, freeNow, kinds, birds, warehouses } from './data.js';
import { cellGrams, countOf, LOOSE } from './core.js';
import { searchProducts, popular, brandsOf, ofBrand } from './products-core.js';
import { ic, chips, select, kilo, num, fa, weight, pic, esc, DAY } from './ui.js';

const SHOWN = 40;
export const packsOn = p => [...p.packs.filter(k => k.on).sort((a, b) => b.g - a.g).map(k => k.g), ...(p.loose.on === false ? [] : [LOOSE])];
let shown = 0;

/**
 * o.wh() is the warehouse whose available stock is shown, o.onPick(slug, size) gets the choice.
 * o.sizes(p) are the packs on offer, o.note(p, size) the small text of a pack (its count when left out),
 * o.loose names the loose choice, o.first() are groups [title, slugs] that come before the others, o.open keeps the results on the page.
 */
export function goodsPicker(el, o) {
  const sizes = o.sizes ?? packsOn; let kind = '', bird = '', brand = '';
  const brands = brandsOf(products);
  let found = [], at = 0;
  el.className = `picker${o.open ? ' open' : ''}`;
  el.innerHTML = `<div class="pickbar"><label class="searchbox">${ic('search')}<input type="search" placeholder="نام، برند، کد یا وزن، مثل: شاهدانه ۵۰۰" aria-label="جست‌وجوی کالا با نام، کد یا وزن" autocomplete="off" data-search></label>${select('data-bird aria-label="مناسب برای"', [['', 'برای همه'], ...Object.entries(birds).map(([k, n]) => [k, esc(n)])], '')}${brands.length ? select('data-brand aria-label="برند"', [['', 'همه برندها'], ['-', 'بدون برند'], ...brands.map(b => [esc(b), esc(b)])], '') : ''}</div>${chips('goodskind', 'دسته', [['', 'همه'], ...Object.entries(kinds).map(([k, n]) => [k, esc(n)])], '')}<div class="hits"${o.open ? '' : ' hidden'}><ul></ul></div>`;
  const input = el.querySelector('[data-search]'), box = el.querySelector('.hits'), ul = box.firstChild;
  const best = popular(docs(), { from: Date.now() - 30 * DAY }).slice(0, 12);

  const draw = () => {
    const pool = products.filter(p => p.active && (!kind || p.kind === kind) && (!bird || p.birds.includes(bird)) && ofBrand(p, brand)), ok = new Set(pool.map(p => p.slug)), heads = new Map();
    if (input.value.trim()) found = searchProducts(pool, input.value, kinds, birds);
    else {
      const used = new Set(); found = [];
      for (const [title, slugs] of [...(o.first?.() ?? []), ['پرفروش‌ها', best], ['همه محصولات', pool.map(p => p.slug)]]) {
        const list = slugs.filter(s => ok.has(s) && !used.has(s)); if (!list.length) continue;
        heads.set(found.length, title); for (const s of list) { used.add(s); found.push({ p: bySlug[s], size: null }); }
      }
    }
    at = Math.max(0, Math.min(at, found.length - 1));
    const wh = o.wh();
    ul.innerHTML = found.slice(0, SHOWN).map(({ p, size }, i) => {
      const c = freeNow(wh, p.slug), g = cellGrams(c);
      return `${heads.has(i) ? `<li class="group">${heads.get(i)}</li>` : ''}<li class="hit" data-n="${i}"><button type="button" class="what" tabindex="-1" data-slug="${p.slug}">${pic(p.slug)}<span><b>${esc(p.name)}</b><small>${fa(esc(p.code))}، ${p.brand ? `${esc(p.brand)}، ` : ''}<span class="${g ? '' : 'out'}">${g ? `${kilo(g)} در ${warehouses[wh]}` : `در ${warehouses[wh]} موجود نیست`}</span></small></span></button>
        <div class="packs">${sizes(p).map(s => { const n = s ? countOf(c.units.filter(u => u.size === s)) : c.loose; return `<button type="button" tabindex="-1" data-slug="${p.slug}" data-size="${s}" class="${s === size ? 'match' : ''}${n ? '' : ' zero'}"><b>${s ? weight(s) : o.loose ?? 'فله'}</b><small>${o.note ? o.note(p, s) : s ? `${num(n)} عدد` : kilo(n)}</small></button>`; }).join('')}</div></li>`; }).join('')
      + (found.length > SHOWN ? `<li class="group">${num(found.length - SHOWN)} محصول دیگر هم هست. چند حرف بنویسید یا فیلتر کنید.</li>` : '') || `<li class="none">کالایی با این مشخصات نیست</li>`;
    mark();
  };
  const mark = () => ul.querySelectorAll('.hit').forEach(li => { const on = Number(li.dataset.n) === at; li.classList.toggle('on', on); if (on && document.activeElement === input) li.scrollIntoView({ block: 'nearest' }); });
  const show = on => { if (o.open) return; box.hidden = !on; if (on) draw(); };
  const take = (slug, size) => { input.value = ''; at = 0; if (o.open) draw(); else show(false); o.onPick(slug, size); };
  const move = by => { at = Math.max(0, Math.min(Math.min(found.length, SHOWN) - 1, at + by)); mark(); };

  if (o.open) draw();
  // Only the search box opens the results; a filter opens its own list, and the results follow once something is chosen.
  input.addEventListener('focus', () => { if (box.hidden) show(true); });
  input.addEventListener('click', () => { if (box.hidden) show(true); });
  input.addEventListener('blur', () => show(false));
  const outside = e => { if (!el.isConnected) document.removeEventListener('pointerdown', outside); else if (!el.contains(e.target)) show(false); };
  document.addEventListener('pointerdown', outside);
  el.addEventListener('focusout', e => { if (e.relatedTarget && !el.contains(e.relatedTarget)) show(false); });
  box.onmousedown = e => e.preventDefault();
  el.onclick = e => { const b = e.target.closest('[data-slug]'); if (!b) return; e.stopPropagation(); const hit = found.find(x => x.p.slug === b.dataset.slug); take(b.dataset.slug, b.dataset.size === undefined ? hit?.size ?? sizes(bySlug[b.dataset.slug])[0] : Number(b.dataset.size)); };
  el.oninput = e => { e.stopPropagation(); if (e.target === input) { at = 0; if (box.hidden) show(true); else draw(); } };
  el.onchange = e => { e.stopPropagation(); if (e.target.name === 'goodskind') kind = e.target.value; else if (e.target.matches('[data-bird]')) bird = e.target.value; else if (e.target.matches('[data-brand]')) brand = e.target.value; else return; at = 0; if (box.hidden) show(true); else draw(); };
  el.onkeydown = e => {
    if (e.target !== input) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (box.hidden) show(true); else move(e.key === 'ArrowDown' ? 1 : -1); }
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const hit = found[at]; if (hit && !box.hidden) take(hit.p.slug, hit.size ?? sizes(hit.p)[0]); }
    if (e.key === 'Escape') { if (input.value) { input.value = ''; draw(); } else show(false); e.preventDefault(); }
  };
  // Only the picker of the page that is open listens for the F2 key.
  const mineNow = ++shown;
  const key = e => { if (!el.isConnected || mineNow !== shown) return document.removeEventListener('keydown', key); if (e.key === 'F2') { e.preventDefault(); input.focus(); input.select(); } };
  document.addEventListener('keydown', key);
  return { draw: () => { if (!box.hidden) draw(); }, focus: () => input.focus() };
}
