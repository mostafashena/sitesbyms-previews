import { products, bySlug, warehouses, whIds, stockNow, docs } from './data.js';
import { cellSum, cellOf, cellGrams, gramsOf, onRoad, lineMove } from './core.js';
import { search } from '../../assets/search.js';
import { ic, seg, select, kinds, kilo, num, fa, pic, bigWeight, figure, bagsOf, packsOf, packName, empty, pager, types, root, ago, time, esc } from './ui.js';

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
      ${rows.slice(view.page * PER, (view.page + 1) * PER).map(({ p, c, g }) => `<tr data-go="stock/${p.slug}"><td data-k="name"><a href="#/stock/${p.slug}">${pic(p.slug)}<b>${p.name}</b></a></td><td data-k="bar"><i class="meter" style="--p:${g / max}"></i></td><td class="n" data-k="bags" data-l="کیسه">${num(bagsOf(c))}</td><td class="n" data-k="packs" data-l="بسته">${num(packsOf(c))}</td><td class="n" data-k="loose" data-l="فله">${kilo(c.loose)}</td><td class="n" data-k="g"><b>${kilo(g)}</b></td></tr>`).join('')}</tbody></table>${pager(view.page, pages)}`;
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

let ledger = { wh: 'main', page: 0 };
export function productPage(main, slug) {
  const p = bySlug[slug];
  if (!p) { main.innerHTML = empty('این کالا پیدا نشد'); return; }
  const stock = stockNow(), sum = cellSum(stock, whIds, slug);
  const groups = [...sum.units].sort((a, b) => b.size - a.size || b.w - a.w);
  const count = (w, u) => cellOf(stock, w, slug).units.find(x => x.size === u.size && x.w === u.w)?.n ?? 0;
  main.innerHTML = `<div class="head"><div><a class="back" href="#/stock">${ic('chevron-right')}انبار</a></div></div>
    <section class="card item"><div>${pic(slug)}<div><h1>${p.name}</h1><p class="big">${figure(bigWeight(cellGrams(sum)))}</p></div></div><dl>${whIds.map(w => `<div><dt>${warehouses[w]}</dt><dd>${kilo(cellGrams(cellOf(stock, w, slug)))}</dd></div>`).join('')}</dl></section>
    <section class="card list"><div class="cardhead"><h2>بسته‌بندی‌ها</h2></div><div class="scroll"><table><thead><tr><th>اندازه و وزن واقعی</th>${whIds.map(w => `<th class="n">${warehouses[w]}</th>`).join('')}<th class="n">تعداد</th><th class="n">وزن</th></tr></thead><tbody>
      ${groups.map(u => `<tr><td><b>${packName(u.w)}</b>${u.w !== u.size ? `<small>وزن اعلامی ${kilo(u.size)}</small>` : ''}</td>${whIds.map(w => `<td class="n">${num(count(w, u))}</td>`).join('')}<td class="n">${num(u.n)}</td><td class="n"><b>${kilo(u.n * u.w)}</b></td></tr>`).join('')}
      <tr><td><b>فله</b></td>${whIds.map(w => `<td class="n">${kilo(cellOf(stock, w, slug).loose)}</td>`).join('')}<td class="n"></td><td class="n"><b>${kilo(sum.loose)}</b></td></tr></tbody></table></div></section>
    <section class="card list"><div class="cardhead"><h2>گردش کالا</h2>${seg('lwh', warehouses, ledger.wh)}</div><div data-ledger></div></section>`;
  const draw = () => {
    let left = 0; const rows = [];
    for (const d of docs()) for (const l of d.lines) {
      if (l.slug !== slug) continue;
      const g = lineMove(d, l, ledger.wh); if (!g) continue;
      left += g; rows.push({ d, l, g, left });
    }
    rows.reverse();
    const pages = Math.ceil(rows.length / 12); ledger.page = Math.max(0, Math.min(ledger.page, pages - 1));
    main.querySelector('[data-ledger]').innerHTML = `<div class="scroll ledger"><table><thead><tr><th>تاریخ</th><th>بابت</th><th class="n">تغییر</th><th class="n">مانده</th></tr></thead><tbody>${rows.slice(ledger.page * 12, (ledger.page + 1) * 12).map(({ d, l, g, left }) => {
      const name = d.type === 'open' ? 'موجودی اول' : `${types[d.type].name} ${fa(d.no)}`;
      const sub = d.party ?? (d.type === 'move' ? (d.wh === ledger.wh ? `به ${warehouses[d.to]}` : `از ${warehouses[d.wh]}`) : d.type === 'pack' ? 'افت وزن' : '');
      return `<tr><td>${ago(d.at)}، ${time(d.at)}</td><td>${d.party ? `<a href="#/${d.id}">${name}</a>` : name}<small>${esc(sub)}</small></td><td class="n"><span class="delta ${g > 0 ? 'in' : 'out'}">${ic(g > 0 ? 'arrow-down-to-line' : 'arrow-up-from-line')}${kilo(Math.abs(g))}</span></td><td class="n"><b>${kilo(left)}</b></td></tr>`; }).join('')}</tbody></table></div>${pager(ledger.page, pages)}`;
  };
  draw();
  main.onchange = e => { if (e.target.name === 'lwh') { ledger = { wh: e.target.value, page: 0 }; draw(); } };
  main.onclick = e => { const b = e.target.closest('[data-page]'); if (b) { ledger.page = Number(b.dataset.page); draw(); } };
}
