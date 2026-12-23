import { docs, orders, draftsNow, byDate, stockNow, figuresOf, warehouses, myWhs, mine, can, products, kinds, shortNow } from './data.js';
import { cellSum, cellGrams, docGrams, onRoad } from './core.js';
import { netTotal, lastBuy } from './buying-core.js';
import { late } from './orders-core.js';
import { ic, seg, DAY, dayStart, dayMonth, ago, time, bigWeight, bigMoney, figure, kilo, num, fa, sources, types, esc, head, section, table, mainCell, openRow, frame } from './ui.js';
import { stateChip } from './lists.js';
import { productCell, showKind } from './products.js';
import { startEntry } from './entry-form.js';

const ranges = { 1: 'امروز', 7: '۷ روز', 30: '۳۰ روز' };
let range = 7;

export function dashboard(main) {
  const today = dayStart(Date.now()), from = today - (range - 1) * DAY;
  const whIds = myWhs(), live = docs().filter(mine), bill = d => netTotal(docs(), d);
  const of = (type, a, b = Infinity) => live.filter(d => d.type === type && d.at >= a && d.at < b);
  const sum = (list, f) => list.reduce((s, d) => s + f(d), 0);
  const stock = stockNow(), three = products.map(p => figuresOf(p.slug, whIds).total), road = onRoad(live);
  const perWh = whIds.map(w => [w, products.reduce((s, p) => s + cellGrams(cellSum(stock, [w], p.slug)), 0)]);
  const total = sum(perWh, x => x[1]);
  // Every category with something in it: how many products and how much can be sold.
  const lows = new Set(shortNow().map(x => x.p.slug)), groups = Object.entries(kinds).map(([key, name]) => { const list = products.filter(p => p.kind === key && p.active); return { key, name, list, free: sum(list, p => three[products.indexOf(p)].free), low: list.filter(p => lows.has(p.slug)).length }; }).filter(g => g.list.length);

  const sees = type => type === 'in' ? can('cost') : can('out') || can('cost'); // amounts, not weights
  const flow = type => {
    const list = of(type, from), open = type === 'in' ? can('in') : can('out') || can('send');
    return `<a class="card flow ${type}"${open ? ` href="#/${type}"` : ''}><h2><i>${ic(types[type].icon)}</i>${types[type].verb}</h2>
      <p class="big">${figure(bigWeight(sum(list, docGrams)))}</p>
      <dl>${sees(type) ? `<div><dt>${type === 'in' ? 'خرید' : 'فروش'}</dt><dd>${figure(bigMoney(sum(list, bill)))}</dd></div>` : ''}<div><dt>فاکتور</dt><dd><b>${num(list.length)}</b></dd></div></dl></a>`;
  };

  // What the invoices of the chosen range add up to, after their returns and corrections. Sales are split by where they were made.
  const sold = of('out', from), parts = Object.keys(sources).map(k => [k, sum(sold.filter(d => d.source === k), bill)]);
  const queue = orders().filter(o => mine(o) && o.status === 'queue'), wait = orders().filter(o => mine(o) && o.status === 'wait'), old = wait.filter(o => late(o, Date.now())).length, drafts = draftsNow().filter(mine);
  const low = shortNow(), restock = low.length > 0 && can('in');
  const todo = [
    [true, 'stock/low', 'triangle-alert', 'کمبود موجودی', low.length, low.length ? 'زیر حداقل تعیین‌شده' : '', low.length],
    [can('out') || can('send'), 'out', 'package-open', 'سفارش آماده ارسال', queue.length, queue.length ? bigWeight(sum(queue, docGrams)).join(' ') : ''],
    [can('out') || can('send'), 'out', 'phone', 'منتظر جواب مشتری', wait.length, old ? `${fa(old)} مورد بیش از ۲۴ ساعت` : '', old],
    [can('stock'), 'moves', 'truck', 'بار در راه', road.length, road.length ? 'منتظر تأیید رسید' : ''],
    [can('in'), 'in', 'pencil', 'پیش‌نویس ورود', drafts.length, drafts.length ? 'هنوز تأیید نشده' : ''],
  ].filter(x => x[0]);
  const latest = byDate(['in', 'out']).filter(d => mine(d) && (d.type === 'in' ? can('in') : can('out') || can('send'))).slice(0, 7);

  main.innerHTML = `${head({ title: 'داشبورد', acts: seg('range', ranges, range) })}
    <ul class="todo" style="--n:${todo.length}">${todo.map(([, to, icon, name, n, sub, hot]) => `<li><a class="card${hot ? ' hot' : ''}" href="#/${to}">${ic(icon)}<b>${num(n)}</b><span>${name}<small>${sub}</small></span></a></li>`).join('')}</ul>
    <section class="groups" aria-label="دسته‌های محصول">${groups.map(g => `<button type="button" class="card" data-kind="${g.key}">${frame(g.list[0].gallery[0], g.list[0].tone)}<span><b>${esc(g.name)}</b><small>${num(g.list.length)} محصول</small></span><span class="amt"><b>${bigWeight(g.free).join(' ')}</b><small class="${g.low ? 'bad' : ''}">${g.low ? `${num(g.low)} کمبود` : 'در دسترس'}</small></span></button>`).join('')}</section>
    <div class="dash">
      ${flow('in')}${flow('out')}
      <a class="card total" href="#/stock"><h2><i>${ic('warehouse')}</i>موجودی الان</h2><p class="big">${figure(bigWeight(total))}</p>
        <dl>${[['free', 'در دسترس'], ['out', 'ارسالی'], ['temp', 'موقت']].map(([k, t]) => `<div><dt>${t}</dt><dd>${figure(bigWeight(sum(three, x => x[k])))}</dd></div>`).join('')}</dl></a>
      <section class="card chart"><div class="cardhead"><h2>ورود و خروج، ${fa(Math.max(range, 14))} روز گذشته</h2>
        <ul class="legend"><li><i class="dot in"></i>ورود</li><li><i class="dot out"></i>خروج</li></ul><button type="button" class="link" data-table aria-pressed="false">جدول</button></div><div data-chart></div></section>
      ${sees('out') ? `<section class="card cash"><h2>مبلغ فاکتورها، ${ranges[range]}</h2>
        <section><header><h3>فروش</h3><p>${figure(bigMoney(sum(sold, bill)))}</p></header>${sold.length ? `<div class="split" aria-hidden="true">${parts.filter(x => x[1]).map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div>` : ''}
          <ul>${parts.map(([k, v]) => `<li><i class="dot ${k}"></i>${sources[k]}<span>${v ? figure(bigMoney(v)) : '۰'}</span></li>`).join('')}</ul></section>
        ${sees('in') ? `<section><header><h3>خرید</h3><p>${figure(bigMoney(sum(of('in', from), bill)))}</p></header></section>` : ''}<p class="hint">پس از کم کردن مرجوعی و اصلاح</p></section>` : ''}
      ${low.length ? section('کمبود موجودی', table([['محصول'], ['در دسترس', 'sum'], ['حداقل', 'n'], ['آخرین تأمین‌کننده'], ...(restock ? [['ورود', 'act']] : [])], low.slice(0, 6).map(({ p, free, min }) => ({ go: `products/${p.slug}`, cells: [productCell(p), `<span class="bad">${kilo(free)}</span>`, kilo(min), esc(lastBuy(docs(), p.slug)?.d.party ?? 'ندارد'), ...(restock ? [`<button type="button" class="btn soft small" data-restock="${p.slug}">ثبت ورود</button>`] : [])] }))), low.length > 6 ? `<a class="link" href="#/stock/low">همه ${num(low.length)} محصول${ic('chevron-left')}</a>` : '', 'latest full') : ''}
      ${latest.length ? section('آخرین فاکتورها', table([['طرف حساب'], ['تاریخ'], ['وضعیت', 'state'], ['وزن', 'n'], ['مبلغ (تومان)', 'sum']], latest.map(d => ({ go: d.id, cells: [mainCell(esc(d.party), `${types[d.type].name} ${fa(d.no)}`, d.id, `<i class="tx ${d.type}">${ic(types[d.type].icon)}</i>`), `${ago(d.at)}، ${time(d.at)}`, stateChip(d), kilo(docGrams(d)), sees(d.type) ? num(bill(d)) : ''] }))), '', 'latest') : ''}
      <section class="card houses"><div class="cardhead"><h2>وزن هر انبار</h2><a class="link" href="#/stock">انبار${ic('chevron-left')}</a></div>
        <ul>${perWh.map(([w, g]) => `<li><b>${warehouses[w]}</b><span>${figure(bigWeight(g))}</span><i style="--p:${total ? g / Math.max(...perWh.map(x => x[1])) : 0}"></i></li>`).join('')}</ul>
        </section>
    </div>`;

  const n = Math.max(range, 14), rows = Array.from({ length: n }, (_, i) => {
    const a = today - (n - 1 - i) * DAY;
    return { at: a, in: sum(of('in', a, a + DAY), docGrams), out: sum(of('out', a, a + DAY), docGrams) };
  });
  const box = main.querySelector('[data-chart]');
  let asTable = false;
  const paint = () => asTable ? dayTable(box, rows) : columns(box, rows);
  paint();
  let width = box.clientWidth;
  const watch = new ResizeObserver(() => { if (!box.isConnected) return watch.disconnect(); if (box.clientWidth !== width) { width = box.clientWidth; paint(); } });
  watch.observe(box);
  main.onclick = e => { const g = e.target.closest('[data-kind]'); if (g) { showKind(g.dataset.kind); location.hash = '#/products'; return; } const r = e.target.closest('[data-restock]'); if (r) { startEntry([r.dataset.restock]); location.hash = '#/in/new'; return; } const b = e.target.closest('[data-table]'); if (b) { asTable = !asTable; b.setAttribute('aria-pressed', asTable); b.textContent = asTable ? 'نمودار' : 'جدول'; paint(); } else openRow(e); };
  main.onchange = e => { if (e.target.name === 'range') { range = Number(e.target.value); dashboard(main); main.querySelector('[name=range]:checked').focus(); } };
}

function dayTable(box, rows) {
  box.innerHTML = `<div class="scroll"><table><thead><tr><th>روز</th><th>ورود</th><th>خروج</th></tr></thead><tbody>${[...rows].reverse().map(r => `<tr><td>${dayMonth(r.at)}</td><td>${kilo(r.in)}</td><td>${kilo(r.out)}</td></tr>`).join('')}</tbody></table></div>`;
}

/** Two columns a day, in tonnes. Time runs right to left, so today is at the left edge. */
function columns(box, rows) {
  const W = Math.max(280, box.clientWidth), H = 268, top = 14, base = H - 30, right = W - 44;
  const max = Math.max(1e6, ...rows.flatMap(r => [r.in, r.out]));
  const step = [.25, .5, 1, 2, 2.5, 5, 10, 20, 50, 100].find(s => max / 1e6 / s <= 4.01) ?? 200, ceil = Math.ceil(max / 1e6 / step) * step;
  const y = g => base - g / 1e6 / ceil * (base - top), band = right / rows.length, w = Math.min(18, Math.max(2, (band - 6) / 2 - 1));
  const bar = (x, g, c) => { const t = y(g), h = base - t, r = Math.min(4, w / 2, h); return g ? `<path class="${c}" d="M${x} ${base}V${t + r}q0-${r} ${r}-${r}h${w - 2 * r}q${r} 0 ${r} ${r}V${base}z"/>` : ''; };
  const every = Math.ceil(56 / band);
  const mid = i => right - (i + .5) * band;
  box.innerHTML = `<div class="plot"><svg width="${W}" height="${H}" role="img" aria-label="وزن ورود و خروج هر روز. دکمه جدول همین عددها را نشان می‌دهد.">
    ${Array.from({ length: Math.round(ceil / step) + 1 }, (_, i) => i * step).map(v => `<line x1="0" x2="${right}" y1="${y(v * 1e6)}" y2="${y(v * 1e6)}"/><text x="${W}" y="${y(v * 1e6) + 4}" text-anchor="start">${num(v)}${v === ceil ? ' تن' : ''}</text>`).join('')}
    ${rows.map((r, i) => `<g data-i="${i}">${bar(mid(i) + 1, r.in, 'in')}${bar(mid(i) - 1 - w, r.out, 'out')}<rect x="${mid(i) - band / 2}" y="0" width="${band}" height="${base}"/></g>`).join('')}
    ${rows.map((r, i) => (rows.length - 1 - i) % every ? '' : `<text x="${Math.max(18, mid(i))}" y="${H - 6}" text-anchor="middle">${i === rows.length - 1 ? 'امروز' : dayMonth(r.at)}</text>`).join('')}</svg><div class="tip" hidden></div></div>`;
  const tip = box.querySelector('.tip'), plot = box.firstChild;
  const show = i => {
    const r = rows[i]; if (!r) return hide();
    plot.querySelectorAll('g').forEach((g, k) => g.classList.toggle('on', k === i));
    tip.innerHTML = `<b>${dayMonth(r.at)}</b><span><i class="dot in"></i>ورود<em>${kilo(r.in)}</em></span><span><i class="dot out"></i>خروج<em>${kilo(r.out)}</em></span>`;
    tip.hidden = false;
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, mid(i) - tip.offsetWidth / 2))}px`;
  };
  const hide = () => { tip.hidden = true; plot.querySelectorAll('.on').forEach(g => g.classList.remove('on')); };
  plot.onpointermove = plot.onpointerdown = e => { const x = e.clientX - plot.getBoundingClientRect().left; show(Math.floor((right - x) / band)); };
  plot.onpointerleave = hide;
}
