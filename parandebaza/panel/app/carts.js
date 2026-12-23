// Goods in the store's shopping carts, held for 15 minutes. Samples for now: the store is not connected yet.
import { carts, cartById, dropCart, openCart, addOrder, products, bySlug, mine, can } from './data.js';
import { cost, docGrams, goodsTotal } from './core.js';
import { sellPrice } from './seed.js';
import { ic, num, fa, kilo, esc, packCount, section, table, mainCell, toast } from './ui.js';

const left = c => { const s = Math.max(0, Math.ceil((c.until - Date.now()) / 1000)); return fa(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`); };
function sample() {
  const list = products.filter(p => p.active && p.site), wanted = [];
  for (const p of [...list].sort(() => Math.random() - .5).slice(0, 2)) { const k = p.packs.filter(x => x.on && x.site && x.perKg); if (k.length) { const size = k[Math.floor(Math.random() * k.length)].g; wanted.push({ slug: p.slug, size, n: size >= 20_000 ? 2 : 6 }); } }
  return wanted.length && openCart(wanted, (l, g) => { const perKg = sellPrice(bySlug[l.slug], l.size, g); return { perKg, total: cost(g, perKg) }; });
}
export function cartBox(box, onChange) {
  const list = carts().filter(mine), act = can('out');
  box.innerHTML = section(`${ic('shopping-cart')}در سبد خرید سایت`, `${list.length ? table([['زمان مانده'], ['کالاها', 'wide'], ['وزن', 'n'], ['مبلغ (تومان)', 'sum'], ...(act ? [['آزمایش', 'act']] : [])], list.map(c => ({ cells: [mainCell(`<span data-left="${c.id}">${left(c)}</span>`), c.lines.map(l => `${packCount(l.size, l.n)} ${esc(bySlug[l.slug]?.name)}`).join('، '), kilo(docGrams(c)), num(goodsTotal(c)), ...(act ? [`<span class="pairbtn"><button type="button" class="btn soft small" data-cart="${c.id}" data-do="pay">پرداخت شد</button><button type="button" class="btn soft small" data-cart="${c.id}" data-do="drop">انصراف</button></span>`] : [])] }))) : ''}<p class="hint">کالای این سبدها تا ۱۵ دقیقه «موقت» است. فروشگاه هنوز به پنل وصل نیست، پس این سبدها نمونه است و دکمه‌هایش برای آزمایش.</p>`, act ? `<button type="button" class="link" data-try>${ic('plus')}سبد نمونه</button>` : '');
  box.onclick = e => {
    const b = e.target.closest('[data-cart]');
    if (!b && !e.target.closest('[data-try]')) return;
    e.stopPropagation();
    if (!b) { if (!sample()) toast('موجودی برای سبد نمونه کافی نیست.', true); return cartBox(box, onChange); }
    const c = cartById(b.dataset.cart);
    if (!c) toast('زمان این سبد تمام شده و کالا به موجودی در دسترس برگشته است.', true);
    else {
      dropCart(c.id);
      if (b.dataset.do === 'pay') { addOrder({ status: 'queue', source: 'site', by: 'سایت', wh: c.wh, at: Date.now(), party: 'خریدار آزمایشی سایت', freight: 0, off: 0, note: '', lines: c.lines }); toast('پرداخت شد و سفارش به صف آماده‌سازی رفت'); } else toast('سبد بسته شد و کالا به موجودی در دسترس برگشت');
    }
    cartBox(box, onChange); onChange();
  };
  if (!list.length) return;
  const mark = box.firstChild, tick = setInterval(() => {
    if (!mark.isConnected) return clearInterval(tick);
    if (carts().filter(mine).length < list.length) { clearInterval(tick); return cartBox(box, onChange); }
    for (const c of list) { const el = box.querySelector(`[data-left="${c.id}"]`); if (el) el.textContent = left(c); }
  }, 1000);
}
