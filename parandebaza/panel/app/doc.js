// One document of any kind: invoice, transfer, return, correction or repacking. All share one page and one printed form.
import { docs, docById, orderById, changeOrder, warehouses, bySlug, mine, can } from './data.js';
import { docGrams, docTotal, goodsTotal, gramsOf } from './core.js';
import { linked, netTotal } from './buying-core.js';
import { late, byCount } from './orders-core.js';
import { copyEntry } from './entry-form.js';
import { copySale } from './sale-form.js';
import { stateChip, route, fixChange, signed, mayReceive, confirmArrival } from './lists.js';
import { ic, time, fullDate, ago, kilo, weight, money, num, fa, types, reasons, sources, esc, contents, changes, orderedText, words, empty, ask, toast, root, head, section, table, mainCell, steps, openRow } from './ui.js';

const bad = l => gramsOf(l.bad ?? [], l.badLoose ?? 0);
const name = l => esc(bySlug[l.slug]?.name ?? 'محصول حذف‌شده');
const goods = (l, extra = '') => `<b>${name(l)}</b><small>${extra || contents(l.units, l.loose)}</small>`;
const when = t => `${fullDate(t)}، ${time(t)}`;

/** Columns and cells of the printed lines of each kind of document. */
const lines = (d, priced) => ({
  move: [['وزن'], l => [goods(l), weight(gramsOf(l.units, l.loose))]],
  fix: [['تغییر وزن'], l => [goods(l, changes(l.units, l.loose) || 'فقط قیمت'), `<b>${signed(fixChange(l))}</b>`]],
  pack: [['بسته پر شده', 'برگشت به فله', 'ضایعات'], l => [goods(l, `باز شده: ${contents(l.units, l.loose)}`), `<b>${contents(l.made)}</b>`, l.madeLoose ? weight(l.madeLoose) : '۰', l.waste ? weight(l.waste) : '۰']],
}[d.type] ?? [['وزن', ...(priced ? ['هر کیلو', 'مبلغ (تومان)'] : [])], l => [goods(l, bad(l) ? [gramsOf(l.units, l.loose) ? `سالم: ${contents(l.units, l.loose)}` : '', `ضایعات: ${contents(l.bad, l.badLoose)}`].filter(Boolean).join('، ') : ''), weight(gramsOf(l.units, l.loose) + bad(l)), ...(priced ? [num(Math.round(l.perKg)), `<b>${num(l.total)}</b>`] : [])]]);

export function docPage(main, id) {
  const o = orderById(id), d = o ?? docById(id);
  if (!d || !mine(d)) { main.innerHTML = empty('این سند پیدا نشد'); return; }
  const type = d.type, sale = type === 'out', buy = type === 'in', trade = sale || buy, priced = sale || (type === 'back' && d.dir === 'in') || ((buy || type === 'back') && can('cost'));
  const t = types[type], more = o ? [] : linked(docs(), id), total = docTotal(d), [cols, cells] = lines(d, priced), perm = { in: 'in', out: 'out' }[type];
  const sideName = sale || d.dir === 'in' ? 'مشتری' : 'تأمین‌کننده', party = d.customer ? `<a href="#/customers/${d.customer}">${esc(d.party)}</a>` : d.supplier ? `<a href="#/suppliers/${d.supplier}">${esc(d.party)}</a>` : esc(d.party);
  const btn = (attr, icon, text, cls = 'soft') => `<button type="button" class="btn ${cls}" ${attr}>${ic(icon)}${text}</button>`, link = (to, icon, text, cls = 'soft') => `<a class="btn ${cls}" href="#/${to}">${ic(icon)}${text}</a>`;
  const acts = [
    perm && can(perm) && (sale || priced) ? btn('data-copy', 'repeat', sale ? 'تکرار سفارش' : 'تکرار ورود') : '', btn('data-print', 'printer', sale ? 'چاپ فاکتور' : 'چاپ'), sale && o?.status !== 'cancelled' ? link(`slip/${id}`, 'clipboard-list', 'حواله انبار') : '',
    o && ['wait', 'queue'].includes(o.status) && can('out') ? btn('data-cancel', 'ban', 'لغو سفارش', 'soft bad') : '',
    trade && !o && can(perm) && priced ? (buy ? link(`fix/${id}`, 'pencil', 'اصلاح') : '') + link(`back/${id}`, 'undo-2', 'مرجوعی') : '',
    o?.status === 'wait' && can('out') ? btn('data-firm', 'check', 'مشتری قطعی کرد', 'green') : '', o?.status === 'queue' && can('send') ? link(`prepare/${id}`, 'package-open', 'آماده‌سازی و ارسال', 'green') : '',
    mayReceive(d) ? btn('data-got', 'check', `تأیید رسید در ${warehouses[d.to]}`, 'green') : '',
  ].join('');
  const way = type === 'move' ? steps([['خروج از انبار مبدأ', `${warehouses[d.wh]}، ${ago(d.at)}`], ['در راه', d.received ? '' : 'در هیچ انباری شمرده نمی‌شود'], ['رسید', d.received ? `${warehouses[d.to]}، ${ago(d.received)}` : `با تأیید ${warehouses[d.to]}`]], d.received ? 3 : 1)
    : sale && o?.status !== 'cancelled' && (o || d.ordered) ? steps([['ثبت سفارش', ago(d.ordered ?? d.at)], ['قطعی شدن', o?.status === 'wait' ? 'منتظر مشتری' : ''], ['آماده‌سازی', o?.status === 'queue' ? 'در صف' : ''], ['ارسال', o ? '' : ago(d.at)]], !o ? 4 : o.status === 'wait' ? 1 : 2) : '';
  const facts = [
    type === 'move' ? ['مسیر', `<span class="route">${route(d)}</span>`] : d.party ? [sideName, party] : ['انبار', warehouses[d.wh]], ['تاریخ ثبت', when(d.ordered ?? d.at)],
    ...(d.party ? [['انبار', warehouses[d.wh]]] : []), ...(sale ? [['فروش', sources[d.source]]] : []), ...(buy ? [['شماره فروشنده', fa(esc(d.theirNo)) || 'ندارد']] : []), ...(type === 'fix' && d.reason ? [['دلیل', reasons[d.reason]]] : []),
    ...(d.ref ? [['فاکتور', `<a href="#/${d.ref}">${types[d.ref.split('-')[0]].name} ${fa(d.ref.split('-')[1])}</a>`]] : []), ['ثبت‌کننده', esc(d.by)], ...(d.sentBy ? [['ارسال‌کننده', esc(d.sentBy)]] : []), ...(d.receivedBy ? [['تحویل‌گیرنده', esc(d.receivedBy)]] : []),
    ...(d.phone || d.address ? [['تماس', [fa(esc(d.phone ?? '')), esc(d.address)].filter(Boolean).join('، ')]] : []),
  ];
  const rows = [['وزن کل', kilo(d.lines.reduce((s, l) => s + bad(l), docGrams(d)))], ...(priced && total !== goodsTotal(d) ? [['جمع کالا', num(goodsTotal(d))]] : []), ...(priced ? [['کرایه', d.freight], ['تخلیه', d.unload], ['تخفیف', d.off]].filter(x => x[1]).map(([k, v]) => [k, num(v)]) : [])];
  main.className = 'paper-page';
  main.innerHTML = `${head({ back: { in: ['in', 'ورود کالا'], out: ['out', 'خروج کالا'], move: ['moves', 'جابه‌جایی'], fix: ['fixes', 'اصلاح موجودی'], pack: ['packs', 'تبدیل کیسه به بسته'], back: [d.ref, 'فاکتور'] }[type], title: `${t.name} ${fa(d.no)} ${trade || type === 'move' ? stateChip(d) : ''}`, acts })}
    ${o && late(o, Date.now()) ? `<p class="notice noprint">${ic('circle-alert')}بیش از ۲۴ ساعت است که منتظر مشتری مانده. قطعی یا لغوش کنید.</p>` : ''}${o && o.status !== 'cancelled' && o.lines.some(byCount) ? `<p class="notice noprint">${ic('scale')}وزن کیسه‌ها و مبلغ فعلاً حدودی است و با توزین موقع ارسال نهایی می‌شود.</p>` : ''}${way}
    <article class="paper"><header><img src="${root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="170" height="62"><div><h2>${t.name}</h2><p>شماره ${fa(d.no)}</p></div></header>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <table><thead><tr><th>ردیف</th><th>کالا</th>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${d.lines.map((l, i) => { const [first, ...rest] = cells(l); return `<tr><td>${fa(i + 1)}</td><td>${first}</td>${rest.map((x, k) => `<td data-l="${cols[k]}">${x}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
      <footer><p>${priced ? `${words(Math.abs(total))} تومان` : ''}${d.note ? `<br>${esc(d.note)}` : ''}</p><dl>${type === 'fix' ? '' : rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}${priced ? `<div class="sum"><dt>${type === 'back' ? 'مبلغ برگشتی' : 'مبلغ نهایی'}</dt><dd>${money(total)}</dd></div>` : ''}</dl></footer></article>
    ${more.length ? section('مرجوعی و اصلاح این فاکتور', table([['سند'], ['علت', 'wide'], ['ثبت‌کننده'], ['تاریخ'], ['وزن', 'n'], ...(priced ? [['مبلغ (تومان)', 'sum']] : [])], more.map(x => ({ go: x.id, cells: [mainCell(`${types[x.type].name} ${fa(x.no)}`, x.lines.map(name).join('، '), x.id), esc(x.note), esc(x.by), ago(x.at), kilo(Math.abs(x.lines.reduce((s, l) => s + (x.type === 'fix' ? fixChange(l) : gramsOf(l.units, l.loose) + bad(l)), 0))), ...(priced ? [`${num(Math.abs(goodsTotal(x)))} ${x.type === 'back' || goodsTotal(x) < 0 ? 'کم' : 'اضافه'}`] : [])] }))), priced ? `<p class="aside">مبلغ پس از این سندها <b>${num(netTotal(docs(), d))}</b> تومان</p>` : '', 'noprint') : ''}`;
  main.onclick = async e => {
    const hit = s => e.target.closest(s);
    if (hit('[data-print]')) { if (root === './') toast('چاپ فقط در نسخه روی سایت کار می‌کند', true); else print(); }
    else if (hit('[data-copy]')) { if (sale) copySale(d); else copyEntry(d); location.hash = `#/${type}/new`; }
    else if (hit('[data-firm]')) { changeOrder(id, { status: 'queue' }); toast('سفارش به صف آماده‌سازی رفت'); docPage(main, id); }
    else if (hit('[data-got]')) { confirmArrival(id); docPage(main, id); }
    else if (hit('[data-cancel]')) { if (await ask('سفارش لغو شود؟', 'کالا از موجودی ارسالی به موجودی در دسترس برمی‌گردد.', 'لغو سفارش')) { changeOrder(id, { status: 'cancelled', cancelledAt: Date.now() }); toast('سفارش لغو شد و کالا آزاد شد'); docPage(main, id); } }
    else openRow(e);
  };
}
