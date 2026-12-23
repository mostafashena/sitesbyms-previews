import { products, warehouses, whIds, stockNow, docs } from './data.js';
import { cellSum, cellOf, cellGrams, gramsOf, onRoad } from './core.js';
import { search } from '../../assets/search.js';
import { ic, seg, select, kinds, kilo, num, fa, pic, bigWeight, figure, bagsOf, packsOf, empty, pager, root, esc } from './ui.js';

const PER = 25, view = { wh: '', q: '', kind: '', page: 0, sort: 'name' };
const pallets = ['small', 'mid', 'big'];

export function stockPage(main) {
  const stock = stockNow(), road = onRoad(docs());
  const sums = whIds.map(w => { const cells = products.map(p => cellOf(stock, w, p.slug)); return { w, g: cells.reduce((s, c) => s + cellGrams(c), 0), bags: cells.reduce((s, c) => s + bagsOf(c), 0), packs: cells.reduce((s, c) => s + packsOf(c), 0) }; });
  const rank = [...sums].sort((a, b) => a.g - b.g).map(x => x.w);
  main.innerHTML = `<div class="head"><div><h1>انبار</h1><p>${bigWeight(sums.reduce((s, x) => s + x.g, 0)).join(' ')} در ${fa(whIds.length)} انبار</p></div><div class="acts"><a class="btn soft" href="#/moves/new">${ic('arrow-left-right')}جابه‌جایی</a><a class="btn soft" href="#/packs/new">${ic('package-open')}بسته‌بندی</a></div></div>
    <div class="whs">${sums.map(x => `<button type="button" class="card wh" data-w="${x.w}" aria-pressed="${view.wh === x.w}"><div><h2>${warehouses[x.w]}</h2><p class="big">${figure(bigWeight(x.g))}</p><small>${num(x.bags)} کیسه، ${num(x.packs)} بسته</small></div><img src="${root === './' ? 'panel/' : ''}app/img/pallet-${pallets[rank.indexOf(x.w)]}.webp" alt=""></button>`).join('')}</div>
    ${road.length ? `<a class="road" href="#/moves">${ic('truck')}${road.map(d => `${kilo(d.lines.reduce((s, l) => s + gramsOf(l.units, l.loose), 0))} در راه ${warehouses[d.to]}`).join('، ')}${ic('chevron-left')}</a>` : ''}
    <div class="filters"><label class="searchbox">${ic('search')}<input type="search" data-q placeholder="نام کالا" aria-label="جست‌وجوی کالا" value="${esc(view.q)}"></label>${seg('kind', { '': 'همه', ...kinds }, view.kind)}
      ${select('data-sort aria-label="ترتیب"', [['name', 'ترتیب فهرست'], ['low', 'کمترین موجودی'], ['high', 'بیشترین موجودی']], view.sort)}</div>
    <div class="card list" data-list></div>`;
  const draw = () => {
    const whs = view.wh ? [view.wh] : whIds;
    let rows = search(products.filter(p => !view.kind || p.kind === view.kind), view.q).map(p => { const c = cellSum(stock, whs, p.slug); return { p, c, g: cellGrams(c) }; });
    const max = Math.max(1, ...rows.map(r => r.g));
    if (view.sort !== 'name') rows.sort((a, b) => view.sort === 'low' ? a.g - b.g : b.g - a.g);
    const pages = Math.ceil(rows.length / PER); view.page = Math.max(0, Math.min(view.page, pages - 1));
    main.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === view.wh));
    main.querySelector('[data-list]').innerHTML = !rows.length ? empty('کالایی پیدا نشد') : `<table class="rows stock"><thead><tr><th>کالا</th><th></th><th class="n">کیسه</th><th class="n">بسته</th><th class="n">فله</th><th class="n">وزن کل</th></tr></thead><tbody>
      ${rows.slice(view.page * PER, (view.page + 1) * PER).map(({ p, c, g }) => `<tr data-go="products/${p.slug}"><td data-k="name"><a href="#/products/${p.slug}">${pic(p.slug)}<b>${esc(p.name)}</b></a></td><td data-k="bar"><i class="meter" style="--p:${g / max}"></i></td><td class="n" data-k="bags" data-l="کیسه">${num(bagsOf(c))}</td><td class="n" data-k="packs" data-l="بسته">${num(packsOf(c))}</td><td class="n" data-k="loose" data-l="فله">${kilo(c.loose)}</td><td class="n" data-k="g"><b>${kilo(g)}</b></td></tr>`).join('')}</tbody></table>${pager(view.page, pages)}`;
  };
  draw();
  main.oninput = e => { if (e.target.matches('[data-q]')) { view.q = e.target.value; view.page = 0; draw(); } };
  main.onchange = e => { if (e.target.name === 'kind') view.kind = e.target.value; else if (e.target.matches('[data-sort]')) view.sort = e.target.value; else return; view.page = 0; draw(); };
  main.onclick = e => {
    const w = e.target.closest('[data-w]'), p = e.target.closest('[data-page]'), r = e.target.closest('[data-go]');
    if (w) { view.wh = view.wh === w.dataset.w ? '' : w.dataset.w; view.page = 0; draw(); }
    else if (p) { view.page = Number(p.dataset.page); draw(); }
    else if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}
