// What is in each warehouse, and what is on its way to one.
import { products, kinds, birds, warehouses, myWhs, whIds, stockNow, figuresOf, shortNow, docs, mine, can } from './data.js';
import { cellSum, cellOf, cellGrams, onRoad } from './core.js';
import { searchProducts, ofBrand } from './products-core.js';
import { stocks, threeCols, productCell, kindFilter, birdFilter, brandFilter } from './products.js';
import { docCols, docRow, confirmArrival } from './lists.js';
import { ic, kilo, num, bigWeight, figure, bagsOf, packsOf, root, listPage, section, table } from './ui.js';

const view = {}, pallets = ['small', 'mid', 'big'];
export function stockPage(main, only) {
  if (only) { view.sort = 'short'; view.wh = ''; view.kind = view.bird = view.q = ''; history.replaceState(null, '', '#/stock'); }
  const low = new Map(shortNow().map(x => [x.p.slug, x]));
  const stock = stockNow(), whs = myWhs(), road = onRoad(docs()).filter(mine);
  if (!whs.includes(view.wh)) view.wh = '';
  const sums = whIds.map(w => { const cells = products.map(p => cellOf(stock, w, p.slug)), add = f => cells.reduce((s, c) => s + f(c), 0); return { w, g: add(cellGrams), bags: add(bagsOf), packs: add(packsOf) }; });
  const rank = [...sums].sort((a, b) => a.g - b.g).map(x => x.w);
  listPage(main, {
    view, title: 'انبار', hint: 'نام، برند، کد یا وزن',
    acts: can('stock') ? `<a class="btn soft" href="#/moves/new">${ic('arrow-left-right')}جابه‌جایی</a><a class="btn soft" href="#/fixes/new">${ic('clipboard-check')}اصلاح</a><a class="btn soft" href="#/packs/new">${ic('package-open')}تبدیل کیسه به بسته</a>` : '',
    top: `<div class="stats" style="--n:${whs.length}">${sums.filter(x => whs.includes(x.w)).map(x => `<button type="button" class="card wh" data-w="${x.w}" aria-pressed="${view.wh === x.w}"><span><h3>${warehouses[x.w]}</h3><span class="big">${figure(bigWeight(x.g))}</span><small>${num(x.bags)} کیسه، ${num(x.packs)} بسته</small></span><img src="${root === './' ? 'panel/' : ''}app/img/pallet-${pallets[rank.indexOf(x.w)]}.webp" alt=""></button>`).join('')}</div>
      ${road.length ? section(`${ic('truck')}بار در راه`, `<p class="hint">این بارها از انبار مبدأ خارج شده و هنوز در هیچ انباری شمرده نمی‌شود.</p>${table(docCols('move'), road.map(d => docRow('move', d)))}`) : ''}`,
    cols: [['محصول'], ['کیسه', 'n'], ['بسته', 'n'], ['فله', 'n'], ...threeCols],
    chips: kindFilter(), selects: [...brandFilter(), birdFilter(), ['sort', 'ترتیب', [['', 'ترتیب فهرست'], ['low', 'کمترین موجودی'], ['high', 'بیشترین موجودی'], ['short', 'فقط زیر حداقل']]]],
    items: v => { const list = searchProducts(products.filter(p => (!v.kind || p.kind === v.kind) && (!v.bird || p.birds.includes(v.bird)) && ofBrand(p, v.brand)), v.q, kinds, birds).map(({ p }) => ({ p, f: figuresOf(p.slug, v.wh ? [v.wh] : whs).total })); if (v.sort === 'short') return list.filter(x => low.has(x.p.slug)); return v.sort ? list.sort((a, b) => (a.f.free - b.f.free) * (v.sort === 'low' ? 1 : -1)) : list; },
    count: all => `${num(all.length)} محصول در ${view.wh ? warehouses[view.wh] : whs.length === whIds.length ? 'همه انبارها' : whs.map(w => warehouses[w]).join('، ')}`,
    row: ({ p, f }) => { const c = cellSum(stock, view.wh ? [view.wh] : whs, p.slug); return { go: `products/${p.slug}`, cells: [productCell(p), num(bagsOf(c)), num(packsOf(c)), kilo(c.loose), ...Object.keys(stocks).map(k => kilo(f[k]) + (k === 'free' && low.has(p.slug) ? `<small class="bad">حداقل ${kilo(p.min)}</small>` : ''))] }; },
    click: (e, draw) => {
      const w = e.target.closest('[data-w]'), got = e.target.closest('[data-got]');
      if (w) { view.wh = view.wh === w.dataset.w ? '' : w.dataset.w; view.page = 0; main.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === view.wh)); draw(); }
      if (got) { confirmArrival(got.dataset.got); stockPage(main); }
      return !!(w || got);
    },
  });
}
