import { docs, orders, draftsNow, byDate, stockNow, figuresOf, warehouses, whIds, products } from './data.js';
import { cellSum, cellGrams, docGrams, onRoad } from './core.js';
import { netTotal } from './buying-core.js';
import { late } from './orders-core.js';
import { ic, seg, DAY, dayStart, dayMonth, ago, time, bigWeight, bigMoney, figure, kilo, money, num, fa, sources, types, esc } from './ui.js';

const ranges = { 1: 'امروز', 7: '۷ روز', 30: '۳۰ روز' };
let range = 7;

export function dashboard(main) {
  const today = dayStart(Date.now()), from = today - (range - 1) * DAY;
  const live = docs(), bill = d => netTotal(live, d);
  const of = (type, a, b = Infinity) => live.filter(d => d.type === type && d.at >= a && d.at < b);
  const sum = (list, f) => list.reduce((s, d) => s + f(d), 0);
  const stock = stockNow(), three = products.map(p => figuresOf(p.slug).total), road = onRoad(docs());
  const perWh = whIds.map(w => [w, products.reduce((s, p) => s + cellGrams(cellSum(stock, [w], p.slug)), 0)]);
  const total = sum(perWh, x => x[1]);

  const flow = type => {
    const list = of(type, from);
    return `<a class="card flow ${type}" href="#/${type}"><h2><i>${ic(types[type].icon)}</i>${types[type].verb}</h2>
      <p class="big">${figure(bigWeight(sum(list, docGrams)))}</p>
      <dl><div><dt>${type === 'in' ? 'خرید' : 'فروش'}</dt><dd>${figure(bigMoney(sum(list, bill)))}</dd></div><div><dt>فاکتور</dt><dd><b>${num(list.length)}</b></dd></div></dl></a>`;
  };

  // What the invoices of the chosen range add up to, after their returns and corrections. Sales are split by where they were made.
  const sold = of('out', from), parts = Object.keys(sources).map(k => [k, sum(sold.filter(d => d.source === k), bill)]);
  const queue = orders().filter(o => o.status === 'queue'), wait = orders().filter(o => o.status === 'wait'), old = wait.filter(o => late(o, Date.now())).length, drafts = draftsNow();
  const todo = [
    ['out', 'package-open', 'سفارش آماده ارسال', queue.length, queue.length ? bigWeight(sum(queue, docGrams)).join(' ') : ''],
    ['out', 'phone', 'منتظر جواب مشتری', wait.length, old ? `${fa(old)} مورد بیش از ۲۴ ساعت` : ''],
    ['moves', 'truck', 'بار در راه', road.length, road.length ? 'منتظر رسید' : ''],
    ['in', 'pencil', 'پیش‌نویس ورود', drafts.length, drafts.length ? 'هنوز تأیید نشده' : ''],
  ];

  main.innerHTML = `<div class="head"><h1>داشبورد</h1>${seg('range', ranges, range)}</div>
    <ul class="todo">${todo.map(([to, icon, name, n, sub], i) => `<li><a class="card${i === 1 && old ? ' hot' : ''}" href="#/${to}">${ic(icon)}<b>${num(n)}</b><span>${name}<small>${sub}</small></span></a></li>`).join('')}</ul>
    <div class="dash">
      ${flow('in')}${flow('out')}
      <a class="card total" href="#/stock"><h2><i>${ic('warehouse')}</i>موجودی الان</h2><p class="big">${figure(bigWeight(total))}</p>
        <dl>${[['free', 'در دسترس'], ['out', 'ارسالی'], ['temp', 'موقت']].map(([k, t]) => `<div><dt>${t}</dt><dd>${figure(bigWeight(sum(three, x => x[k])))}</dd></div>`).join('')}</dl></a>
      <section class="card chart"><div class="cardhead"><h2>ورود و خروج، ${fa(Math.max(range, 14))} روز گذشته</h2>
        <ul class="legend"><li><i class="dot in"></i>ورود</li><li><i class="dot out"></i>خروج</li></ul><button type="button" class="link" data-table aria-pressed="false">جدول</button></div><div data-chart></div></section>
      <section class="card cash"><h2>مبلغ فاکتورها، ${ranges[range]}</h2>
        <section><header><h3>فروش</h3><p>${figure(bigMoney(sum(sold, bill)))}</p></header>${sold.length ? `<div class="split" aria-hidden="true">${parts.filter(x => x[1]).map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div>` : ''}
          <ul>${parts.map(([k, v]) => `<li><i class="dot ${k}"></i>${sources[k]}<span>${v ? figure(bigMoney(v)) : '۰'}</span></li>`).join('')}</ul></section>
        <section><header><h3>خرید</h3><p>${figure(bigMoney(sum(of('in', from), bill)))}</p></header></section><p class="hint">پس از کم کردن مرجوعی و اصلاح</p></section>
      <section class="card latest"><div class="cardhead"><h2>آخرین فاکتورها</h2><a class="link" href="#/out">همه فروش‌ها${ic('chevron-left')}</a></div>
        <ul>${byDate(['in', 'out']).slice(0, 6).map(d => `<li><a href="#/${d.id}"><i class="tag ${d.type}">${ic(types[d.type].icon)}</i><div><b>${esc(d.party)}</b><small>${types[d.type].name} ${fa(d.no)}، ${ago(d.at)} ${time(d.at)}</small></div><span class="w">${kilo(docGrams(d))}</span><span class="m">${money(bill(d))}</span></a></li>`).join('')}</ul></section>
      <section class="card houses"><div class="cardhead"><h2>وزن هر انبار</h2><a class="link" href="#/stock">انبار${ic('chevron-left')}</a></div>
        <ul>${perWh.map(([w, g]) => `<li><b>${warehouses[w]}</b><span>${figure(bigWeight(g))}</span><i style="--p:${total ? g / Math.max(...perWh.map(x => x[1])) : 0}"></i></li>`).join('')}</ul>
        ${road.length ? `<a class="road" href="#/moves">${ic('truck')}${fa(road.length)} جابه‌جایی منتظر رسید${ic('chevron-left')}</a>` : ''}</section>
    </div>`;

  const n = Math.max(range, 14), rows = Array.from({ length: n }, (_, i) => {
    const a = today - (n - 1 - i) * DAY;
    return { at: a, in: sum(of('in', a, a + DAY), docGrams), out: sum(of('out', a, a + DAY), docGrams) };
  });
  const box = main.querySelector('[data-chart]');
  let table = false;
  const paint = () => table ? dayTable(box, rows) : columns(box, rows);
  paint();
  let width = box.clientWidth;
  const watch = new ResizeObserver(() => { if (!box.isConnected) return watch.disconnect(); if (box.clientWidth !== width) { width = box.clientWidth; paint(); } });
  watch.observe(box);
  main.onclick = e => { const b = e.target.closest('[data-table]'); if (b) { table = !table; b.setAttribute('aria-pressed', table); b.textContent = table ? 'نمودار' : 'جدول'; paint(); } };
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
