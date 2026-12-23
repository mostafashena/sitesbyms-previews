// Lists of entries and exits, one invoice with its printed form, and the carts of the store.
import { docs, orders, carts, openCart, dropCart, cartById, addOrder, changeOrder, byDate, docById, orderById, draftsNow, personById, warehouses, bySlug, products } from './data.js';
import { docGrams, docTotal, goodsTotal, gramsOf, cost } from './core.js';
import { linked, netTotal } from './buying-core.js';
import { late } from './orders-core.js';
import { sellPrice } from './seed.js';
import { plain } from '../../assets/search.js';
import { copyEntry } from './entry-form.js';
import { copySale } from './sale-form.js';
import { fixChange } from './fixes.js';
import { ic, seg, select, DAY, dayStart, time, fullDate, ago, kilo, weight, money, num, fa, types, esc, contents, packCount, words, empty, pager, ask, toast, root, bigMoney, bigWeight, sources } from './ui.js';

const PER = 20;
const views = { in: { q: '', days: '30', wh: '', show: '', page: 0 }, out: { q: '', days: '30', wh: '', show: '', page: 0 } };
const names = d => d.lines.map(l => bySlug[l.slug]?.name ?? 'محصول حذف‌شده');
export const stateChip = d => d.id?.startsWith('draft') ? '<em class="chip later">پیش‌نویس</em>' : ({ wait: '<em class="chip later">منتظر مشتری</em>', queue: '<em class="chip blue">آماده‌سازی</em>', cancelled: '<em class="chip bad">لغو شده</em>' })[d.status]
  ?? (docs().some(x => x.ref === d.id && x.type === 'back') ? '<em class="chip">مرجوعی دارد</em>' : `<em class="chip cash">${d.type === 'in' ? 'تأیید شده' : 'ارسال شده'}</em>`);
const stateOf = d => d.id?.startsWith('draft') ? 'draft' : d.status ?? 'done';
const newest = list => list.map((d, i) => [d, i]).sort((a, b) => b[0].at - a[0].at || b[1] - a[1]).map(x => x[0]);

export function invoices(main, type) {
  const v = views[type], t = types[type], now = Date.now();
  // Drafts show with their own total, worked out when they are opened.
  const all = () => type === 'in' ? [...draftsNow().map(d => ({ ...d, at: d.saved, party: personById('suppliers', d.supplier)?.name ?? 'بدون تأمین‌کننده' })), ...byDate(['in'])] : newest([...byDate(['out']).reverse(), ...orders()]);
  const shows = type === 'in' ? { '': 'همه', draft: 'پیش‌نویس', done: 'تأیید شده' } : { '': 'همه', queue: 'آماده‌سازی', wait: 'منتظر مشتری', done: 'ارسال شده', cancelled: 'لغو شده' };
  const lateOnes = type === 'out' ? orders().filter(o => late(o, now)) : [];
  main.innerHTML = `<div class="head"><div><h1>${t.list}</h1><p data-sum></p></div></div>
    ${lateOnes.length ? `<button type="button" class="road" data-late>${ic('circle-alert')}${fa(lateOnes.length)} سفارش بیش از ۲۴ ساعت منتظر مشتری است${ic('chevron-left')}</button>` : ''}
    ${type === 'out' ? '<div data-carts></div>' : ''}
    <div class="filters">${seg('show', shows, v.show)}<label class="searchbox">${ic('search')}<input type="search" data-q placeholder="${t.party}، کالا یا شماره" aria-label="جست‌وجو" value="${esc(v.q)}"></label>
      ${select('data-days aria-label="بازه"', [['1', 'امروز'], ['7', '۷ روز'], ['30', '۳۰ روز'], ['0', 'همه زمان‌ها']], v.days)}${select('data-wh aria-label="انبار"', [['', 'همه انبارها'], ...Object.entries(warehouses)], v.wh)}</div>
    <div class="card list" data-list></div>`;
  const draw = () => {
    const from = v.days === '0' ? 0 : dayStart(now) - (v.days - 1) * DAY, q = plain(fa(v.q)).split(' ').filter(Boolean);
    const list = all().filter(d => d.at >= from && (!v.wh || d.wh === v.wh) && (!v.show || v.show === stateOf(d)) && q.every(w => plain(`${d.party} ${names(d).join(' ')} ${fa(d.no ?? '')} ${fa(d.theirNo ?? '')}`).includes(w)));
    const good = list.filter(d => stateOf(d) !== 'draft' && stateOf(d) !== 'cancelled'), pages = Math.ceil(list.length / PER);
    v.page = Math.max(0, Math.min(v.page, pages - 1));
    main.querySelector('[data-sum]').textContent = `${num(good.length)} فاکتور، ${bigWeight(good.reduce((s, d) => s + docGrams(d), 0)).join(' ')}، ${bigMoney(good.reduce((s, d) => s + netTotal(docs(), d), 0)).join(' ')}`;
    main.querySelector('[data-list]').innerHTML = !list.length ? empty('فاکتوری پیدا نشد', 'فیلتر یا جست‌وجو را تغییر دهید.')
      : `<table class="rows"><thead><tr><th>شماره</th><th>${t.party}</th><th>کالاها</th><th>${type === 'in' ? 'انبار' : 'فروش'}</th><th>تاریخ</th><th>وضعیت</th><th>وزن</th><th>مبلغ (تومان)</th></tr></thead>
        <tbody>${list.slice(v.page * PER, (v.page + 1) * PER).map(d => { const draft = stateOf(d) === 'draft', to = draft ? `in/${d.id}` : d.id; return `<tr data-go="${to}"${d.status === 'cancelled' ? ' class="void"' : ''}><td data-k="no"><a href="#/${to}">${draft ? 'بدون شماره' : fa(d.no)}</a></td><td data-k="party"><b>${esc(d.party)}</b></td><td data-k="goods"><span>${esc(names(d).slice(0, 2).join('، '))}${d.lines.length > 2 ? ` و ${fa(d.lines.length - 2)} کالای دیگر` : ''}</span></td><td data-k="wh">${type === 'in' ? warehouses[d.wh] : sources[d.source]}</td><td data-k="at">${ago(d.at)}، ${time(d.at)}</td><td data-k="pay">${stateChip(d)}</td><td class="n" data-k="g">${draft ? '' : kilo(docGrams(d))}</td><td class="n" data-k="m"><b>${draft ? '' : num(netTotal(docs(), d))}</b></td></tr>`; }).join('')}</tbody></table>${pager(v.page, pages)}`;
  };
  draw(); if (type === 'out') cartBox(main);
  main.oninput = e => { if (e.target.matches('[data-q]')) { v.q = e.target.value; v.page = 0; draw(); } };
  main.onchange = e => { if (e.target.name === 'show') v.show = e.target.value; else if (e.target.matches('[data-days]')) v.days = e.target.value; else if (e.target.matches('[data-wh]')) v.wh = e.target.value; else return; v.page = 0; draw(); };
  main.onclick = e => {
    const p = e.target.closest('[data-page]'), r = e.target.closest('[data-go]'), cart = e.target.closest('[data-cart]');
    if (p) { v.page = Number(p.dataset.page); draw(); scrollTo(0, 0); }
    else if (e.target.closest('[data-late]')) { v.show = 'wait'; v.days = '0'; v.page = 0; invoices(main, type); }
    else if (e.target.closest('[data-try]')) { if (tryCart()) cartBox(main); else toast('موجودی برای سفارش آزمایشی کافی نیست.', true); }
    else if (cart) {
      const c = cartById(cart.dataset.cart); if (!c) { toast('زمان این سبد تمام شده و کالا به موجودی در دسترس برگشته است.', true); return cartBox(main); }
      dropCart(c.id);
      if (cart.dataset.do === 'pay') { addOrder({ status: 'queue', source: 'site', wh: c.wh, at: Date.now(), party: 'خریدار آزمایشی سایت', freight: 0, off: 0, note: '', lines: c.lines }); toast('پرداخت شد و سفارش به صف آماده‌سازی رفت'); } else toast('سبد بسته شد و کالا به موجودی در دسترس برگشت');
      invoices(main, type);
    } else if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}

const left = c => { const s = Math.max(0, Math.ceil((c.until - Date.now()) / 1000)); return fa(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`); };
function cartBox(main) {
  const box = main.querySelector('[data-carts]'), list = carts();
  box.innerHTML = `<section class="card carts"><div class="cardhead"><h2>${ic('shopping-cart')}در سبد خرید سایت</h2><button type="button" class="link" data-try>${ic('plus')}سفارش آزمایشی</button></div>${list.length ? `<ul>${list.map(c => `<li><time data-left="${c.id}">${left(c)}</time><div><b>${c.lines.map(l => `${packCount(l.size, l.n)} ${esc(bySlug[l.slug]?.name)}`).join('، ')}</b><small>${kilo(docGrams(c))}، ${num(goodsTotal(c))} تومان</small></div><button type="button" class="btn green" data-cart="${c.id}" data-do="pay">پرداخت شد</button><button type="button" class="btn soft" data-cart="${c.id}" data-do="drop">انصراف</button></li>`).join('')}</ul>` : '<p class="hint">الان کالایی در سبد خرید نگه داشته نشده است.</p>'}<p class="hint">این دو دکمه فقط برای آزمایش است. در نسخه اصلی، سایت خودش خبر پرداخت را می‌دهد.</p></section>`;
  if (!list.length) return;
  const tick = setInterval(() => {
    if (!box.isConnected) return clearInterval(tick);
    if (carts().length < list.length) { clearInterval(tick); return cartBox(main); }
    for (const c of list) { const el = box.querySelector(`[data-left="${c.id}"]`); if (el) el.textContent = left(c); }
  }, 1000);
}
function tryCart() {
  const list = products.filter(p => p.active && p.site), wanted = [];
  for (const p of [...list].sort(() => Math.random() - .5).slice(0, 2)) { const k = p.packs.filter(x => x.on && x.site && x.perKg); if (k.length) { const size = k[Math.floor(Math.random() * k.length)].g; wanted.push({ slug: p.slug, size, n: size >= 20_000 ? 2 : 6 }); } }
  return wanted.length && openCart(wanted, (l, g) => { const perKg = sellPrice(bySlug[l.slug], l.size, g); return { perKg, total: cost(g, perKg) }; });
}

export function invoice(main, id) {
  const o = orderById(id), d = o ?? docById(id);
  if (!d) { main.innerHTML = empty('این فاکتور پیدا نشد'); return; }
  const t = types[d.type], sale = d.type === 'out', total = docTotal(d), more = o ? [] : linked(docs(), id), net = netTotal(docs(), d);
  const acts = o?.status === 'queue' ? `<button type="button" class="btn soft bad" data-cancel>${ic('ban')}لغو</button><a class="btn yellow" href="#/prepare/${id}">${ic('package-open')}آماده‌سازی و ارسال</a>`
    : o?.status === 'wait' ? `<button type="button" class="btn soft bad" data-cancel>${ic('ban')}لغو</button><button type="button" class="btn yellow" data-firm>${ic('check')}مشتری قطعی کرد</button>`
    : o ? '' : `${sale ? '' : `<a class="btn soft" href="#/fix/${id}">${ic('pencil')}اصلاح</a>`}<a class="btn soft" href="#/back/${id}">${ic('undo-2')}مرجوعی</a>`;
  main.className = 'paper-page';
  main.innerHTML = `<div class="head noprint"><div><a class="back" href="#/${d.type}">${ic('chevron-right')}${t.list}</a></div>
      <div class="acts"><button type="button" class="btn soft" data-copy>${ic('copy')}ثبت مشابه</button><button type="button" class="btn soft" data-print>${ic('printer')}چاپ</button>${acts}</div></div>
    ${o && late(o, Date.now()) ? `<p class="road noprint">${ic('circle-alert')}بیش از ۲۴ ساعت است که منتظر مشتری مانده. قطعی یا لغوش کنید.</p>` : ''}
    <article class="paper ${d.type}">
      <header><img src="${root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="170" height="62"><div><h1>${t.name}</h1><p>شماره ${fa(d.no)}</p></div></header>
      <dl class="facts"><div><dt>${t.party}</dt><dd>${esc(d.party)}</dd></div><div><dt>${sale ? 'تاریخ ثبت' : 'تاریخ'}</dt><dd>${fullDate(d.ordered ?? d.at)}، ${time(d.ordered ?? d.at)}</dd></div><div><dt>انبار</dt><dd>${warehouses[d.wh]}</dd></div><div><dt>${sale ? 'فروش' : 'شماره فروشنده'}</dt><dd>${sale ? sources[d.source] : fa(esc(d.theirNo)) || 'ندارد'}</dd></div><div class="noprint"><dt>وضعیت</dt><dd>${stateChip(d)}</dd></div></dl>
      <table><thead><tr><th>ردیف</th><th>کالا</th><th>وزن</th><th>هر کیلو</th><th>مبلغ (تومان)</th></tr></thead>
        <tbody>${d.lines.map((l, i) => `<tr><td>${fa(i + 1)}</td><td><b>${esc(names(d)[i])}</b><small>${contents(l.units, l.loose)}</small></td><td class="n">${weight(gramsOf(l.units, l.loose))}</td><td class="n">${num(Math.round(l.perKg))}</td><td class="n"><b>${num(l.total)}</b></td></tr>`).join('')}</tbody></table>
      <footer><p>${words(total)} تومان</p><dl><div><dt>وزن کل</dt><dd>${kilo(docGrams(d))}</dd></div>
        ${total !== goodsTotal(d) ? `<div><dt>جمع کالا</dt><dd>${num(goodsTotal(d))}</dd></div>` : ''}${d.freight ? `<div><dt>کرایه</dt><dd>${num(d.freight)}</dd></div>` : ''}${d.unload ? `<div><dt>تخلیه</dt><dd>${num(d.unload)}</dd></div>` : ''}${d.off ? `<div><dt>تخفیف</dt><dd>${num(d.off)}−</dd></div>` : ''}
        <div class="sum"><dt>مبلغ نهایی</dt><dd>${money(total)}</dd></div></dl></footer>${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}</article>
    ${more.length ? `<section class="card list links noprint"><div class="cardhead"><h2>سندهای وصل به این فاکتور</h2><p>مبلغ پس از آن‌ها <b>${num(net)}</b> تومان</p></div><ul>${more.map(x => `<li><i class="tx ${x.type}">${ic(types[x.type].icon)}</i><div><b>${types[x.type].name} ${fa(x.no)}</b><small>${ago(x.at)}، ${esc(x.note)}</small></div><div>${x.lines.map(l => { const bad = gramsOf(l.bad ?? [], l.badLoose ?? 0), g = x.type === 'fix' ? fixChange(l) : gramsOf(l.units, l.loose); return `<small>${esc(bySlug[l.slug]?.name)}: ${x.type === 'fix' ? g ? `${g > 0 ? 'اضافه' : 'کم'} ${weight(Math.abs(g))}` : 'اصلاح قیمت' : [g ? `${contents(l.units, l.loose)}${sale ? ' سالم' : ''}` : '', bad ? `${contents(l.bad, l.badLoose)} ضایعات` : ''].filter(Boolean).join('، ')}</small>`; }).join('')}</div><b>${num(Math.abs(goodsTotal(x)))} ${x.type === 'back' || goodsTotal(x) < 0 ? 'کم' : 'اضافه'}</b></li>`).join('')}</ul></section>` : ''}`;
  main.onclick = async e => {
    const hit = s => e.target.closest(s);
    if (hit('[data-print]')) { if (root === './') toast('چاپ فقط در نسخه روی سایت کار می‌کند', true); else print(); }
    if (hit('[data-copy]')) { if (sale) copySale(d); else copyEntry(d); location.hash = `#/${d.type}/new`; }
    if (hit('[data-firm]')) { changeOrder(id, { status: 'queue' }); toast('سفارش به صف آماده‌سازی رفت'); invoice(main, id); }
    if (hit('[data-cancel]') && await ask('سفارش لغو شود؟', 'کالا از موجودی ارسالی به موجودی در دسترس برمی‌گردد.', 'لغو سفارش')) { changeOrder(id, { status: 'cancelled', cancelledAt: Date.now() }); toast('سفارش لغو شد و کالا آزاد شد'); invoice(main, id); }
  };
}
