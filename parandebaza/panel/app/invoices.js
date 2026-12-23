// Lists of purchase and sales invoices, and one invoice with its printed form.
import { docs, byDate, docById, cancel, warehouses, bySlug } from './data.js';
import { docGrams, docTotal, goodsTotal, canVoid } from './core.js';
import { plain } from '../../assets/search.js';
import { ic, seg, whSelect, select, DAY, dayStart, time, fullDate, ago, kilo, weight, money, num, fa, pays, types, esc, pic, contents, packName, words, empty, pager, ask, toast, root, figure, bigMoney, bigWeight } from './ui.js';
import { copyToDraft } from './invoice-form.js';

const PER = 20;
const views = { in: { q: '', days: '30', wh: '', page: 0 }, out: { q: '', days: '30', wh: '', page: 0 } };
const names = d => d.lines.map(l => bySlug[l.slug].name);

export function invoices(main, type) {
  const v = views[type], t = types[type];
  main.innerHTML = `<div class="head"><div><h1>${t.list}</h1><p data-sum></p></div></div>
    <div class="filters"><label class="searchbox">${ic('search')}<input type="search" data-q placeholder="${t.party}، کالا یا شماره" aria-label="جست‌وجو" value="${esc(v.q)}"></label>
      ${seg('days', { 1: 'امروز', 7: '۷ روز', 30: '۳۰ روز', 0: 'همه' }, v.days)}
      ${select('data-wh aria-label="انبار"', [['', 'همه انبارها'], ...Object.entries(warehouses)], v.wh)}</div>
    <div class="card list" data-list></div>`;
  const draw = () => {
    const from = v.days === '0' ? 0 : dayStart(Date.now()) - (v.days - 1) * DAY, q = plain(fa(v.q)).split(' ').filter(Boolean);
    const all = byDate([type]).filter(d => d.at >= from && (!v.wh || d.wh === v.wh) && q.every(w => plain(`${d.party} ${names(d).join(' ')} ${fa(d.no)}`).includes(w)));
    const good = all.filter(d => !d.void), pages = Math.ceil(all.length / PER);
    v.page = Math.max(0, Math.min(v.page, pages - 1));
    main.querySelector('[data-sum]').textContent = `${num(good.length)} فاکتور، ${bigWeight(good.reduce((s, d) => s + docGrams(d), 0)).join(' ')}، ${bigMoney(good.reduce((s, d) => s + docTotal(d), 0)).join(' ')}`;
    main.querySelector('[data-list]').innerHTML = !all.length ? empty('فاکتوری پیدا نشد', 'بازه زمانی یا جست‌وجو را تغییر دهید.')
      : `<table class="rows"><thead><tr><th>شماره</th><th>${t.party}</th><th>کالاها</th><th>انبار</th><th>تاریخ</th><th>پرداخت</th><th class="n">وزن</th><th class="n">مبلغ (تومان)</th></tr></thead>
        <tbody>${all.slice(v.page * PER, (v.page + 1) * PER).map(d => `<tr data-go="${d.id}"${d.void ? ' class="void"' : ''}><td data-k="no"><a href="#/${d.id}">${fa(d.no)}</a></td><td data-k="party"><b>${esc(d.party)}</b></td><td data-k="goods"><span>${names(d).slice(0, 2).join('، ')}${d.lines.length > 2 ? ` و ${fa(d.lines.length - 2)} کالای دیگر` : ''}</span></td><td data-k="wh">${warehouses[d.wh]}</td><td data-k="at">${ago(d.at)}، ${time(d.at)}</td><td data-k="pay">${d.void ? '<em class="chip bad">باطل شده</em>' : `<em class="chip ${d.pay}">${pays[d.pay]}</em>`}</td><td class="n" data-k="g">${kilo(docGrams(d))}</td><td class="n" data-k="m"><b>${num(docTotal(d))}</b></td></tr>`).join('')}</tbody></table>${pager(v.page, pages)}`;
  };
  draw();
  main.oninput = e => { if (e.target.matches('[data-q]')) { v.q = e.target.value; v.page = 0; draw(); } };
  main.onchange = e => { if (e.target.name === 'days') v.days = e.target.value; else if (e.target.matches('[data-wh]')) v.wh = e.target.value; else return; v.page = 0; draw(); };
  main.onclick = e => {
    const p = e.target.closest('[data-page]'), r = e.target.closest('[data-go]');
    if (p) { v.page = Number(p.dataset.page); draw(); scrollTo(0, 0); } else if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}

export function invoice(main, id) {
  const d = docById(id);
  if (!d) { main.innerHTML = empty('این فاکتور پیدا نشد'); return; }
  const t = types[d.type], total = docTotal(d);
  main.className = 'paper-page';
  main.innerHTML = `<div class="head noprint"><div><a class="back" href="#/${d.type}">${ic('chevron-right')}${t.list}</a></div>
      <div class="acts"><button type="button" class="btn soft" data-copy>${ic('copy')}ثبت مشابه</button>${d.void ? '' : `<button type="button" class="btn soft bad" data-void>${ic('ban')}ابطال</button>`}<button type="button" class="btn green" data-print>${ic('printer')}چاپ</button></div></div>
    <article class="paper ${d.type}${d.void ? ' void' : ''}">
      <header><img src="${root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="170" height="62"><div><h1>${t.name}</h1><p>شماره ${fa(d.no)}</p></div></header>
      ${d.void ? '<p class="voided">این فاکتور باطل شده و در موجودی و گزارش‌ها حساب نمی‌شود.</p>' : ''}
      <dl class="facts"><div><dt>${t.party}</dt><dd>${esc(d.party)}</dd></div><div><dt>تاریخ</dt><dd>${fullDate(d.at)}، ${time(d.at)}</dd></div><div><dt>انبار</dt><dd>${warehouses[d.wh]}</dd></div><div><dt>پرداخت</dt><dd>${pays[d.pay]}</dd></div></dl>
      <table><thead><tr><th>ردیف</th><th>کالا</th><th class="n">وزن</th><th class="n">هر کیلو</th><th class="n">مبلغ (تومان)</th></tr></thead>
        <tbody>${d.lines.map((l, i) => `<tr><td>${fa(i + 1)}</td><td><b>${bySlug[l.slug].name}</b><small>${contents(l.units, l.loose)}</small></td><td class="n">${weight(docGrams({ lines: [l] }))}</td><td class="n">${num(l.perKg)}</td><td class="n"><b>${num(l.total)}</b></td></tr>`).join('')}</tbody></table>
      <footer><p>${words(total)} تومان</p><dl>
        <div><dt>وزن کل</dt><dd>${kilo(docGrams(d))}</dd></div>
        ${d.freight || d.off ? `<div><dt>جمع کالا</dt><dd>${num(goodsTotal(d))}</dd></div>` : ''}${d.freight ? `<div><dt>کرایه</dt><dd>${num(d.freight)}</dd></div>` : ''}${d.off ? `<div><dt>تخفیف</dt><dd>${num(d.off)}−</dd></div>` : ''}
        <div class="sum"><dt>مبلغ نهایی</dt><dd>${money(total)}</dd></div></dl></footer>
      ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    </article>`;
  main.onclick = async e => {
    if (e.target.closest('[data-print]')) { if (root === './') toast('چاپ فقط در نسخه روی سایت کار می‌کند', true); else print(); }
    if (e.target.closest('[data-copy]')) { copyToDraft(d); location.hash = `#/${d.type}/new`; }
    if (e.target.closest('[data-void]')) {
      if (!canVoid(docs(), id)) return toast('کالای این فاکتور از انبار خارج شده و ابطال آن موجودی را منفی می‌کند.', true);
      if (await ask(`${t.name} ${fa(d.no)} باطل شود؟`, d.type === 'in' ? 'وزن این فاکتور از موجودی انبار کم می‌شود. خود فاکتور با برچسب باطل شده می‌ماند.' : 'وزن این فاکتور به موجودی انبار برمی‌گردد. خود فاکتور با برچسب باطل شده می‌ماند.', 'ابطال فاکتور')) {
        if (cancel(id)) { toast('فاکتور باطل شد'); invoice(main, id); }
      }
    }
  };
}
