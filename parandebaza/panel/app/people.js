// Suppliers and customers: the lists, one person's page, and the small form and chooser used in the entry and exit pages.
import { people, personById, savePerson, docs, orders, byDate, bySlug, warehouses } from './data.js';
import { netTotal } from './buying-core.js';
import { docGrams } from './core.js';
import { plain } from '../../assets/search.js';
import { ic, num, fa, kilo, money, pic, esc, empty, dialog, toast, ago, bigMoney, bigWeight } from './ui.js';

const words = {
  suppliers: { one: 'تأمین‌کننده', all: 'تأمین‌کننده‌ها', type: 'in', key: 'supplier', deal: 'خرید', deals: 'خریدها', last: 'آخرین قیمت خرید هر محصول' },
  customers: { one: 'مشتری', all: 'مشتری‌ها', type: 'out', key: 'customer', deal: 'فروش', deals: 'فروش‌ها', last: 'آخرین قیمت فروش هر محصول' },
};
const dealsOf = (side, id) => byDate([words[side].type]).filter(d => d[words[side].key] === id);

export const personForm = (side, old = {}) => new Promise(done => {
  let made = null; const t = words[side];
  const d = dialog('ask person', `<form novalidate><h2>${old.id ? `ویرایش ${t.one}` : `${t.one} تازه`}</h2><label class="f">نام<input name="name" autocomplete="off" value="${esc(old.name)}"></label><label class="f">تلفن<input name="phone" type="tel" dir="ltr" autocomplete="off" value="${esc(old.phone)}"></label><label class="f">آدرس<textarea name="address" rows="2">${esc(old.address)}</textarea></label><p class="msg" role="alert"></p><div><button class="btn green" type="submit">ذخیره</button><button class="btn soft" type="button" data-close>برگشت</button></div></form>`);
  const form = d.querySelector('form'), field = n => form.elements[n].value.trim();
  form.elements.name.focus();
  d.querySelector('[data-close]').onclick = () => d.close();
  form.onsubmit = e => {
    e.preventDefault();
    const name = field('name'), msg = d.querySelector('.msg');
    if (!name) { msg.textContent = 'نام را بنویسید.'; return form.elements.name.focus(); }
    if (people(side).some(s => s.id !== old.id && plain(s.name) === plain(name))) { msg.textContent = `${t.one}ی با این نام هست.`; return form.elements.name.focus(); }
    made = savePerson(side, { ...old, name, phone: field('phone'), address: field('address') }); d.close();
  };
  d.addEventListener('close', () => done(made));
});

/** Searchable list, with a button for a new person. Resolves to a person or null. */
export const choosePerson = side => new Promise(done => {
  let picked = null; const t = words[side];
  const d = dialog('chooser', `<header><label class="searchbox">${ic('search')}<input type="search" placeholder="نام یا تلفن ${t.one}" aria-label="جست‌وجوی ${t.one}" autocomplete="off"></label><button type="button" class="icon" data-close aria-label="بستن">${ic('x')}</button></header><ul class="people"></ul><button type="button" class="add" data-new>${ic('plus')}${t.one} تازه</button>`);
  const input = d.querySelector('input'), ul = d.querySelector('ul');
  const draw = () => { const q = plain(fa(input.value)), found = people(side).filter(s => plain(fa(`${s.name} ${s.phone} ${s.address}`)).includes(q)); ul.innerHTML = found.slice(0, 100).map(s => `<li><button type="button" data-id="${s.id}"><b>${esc(s.name)}</b><small>${[fa(esc(s.phone)), esc(s.address)].filter(Boolean).join('، ')}</small></button></li>`).join('') || '<li class="none">کسی با این مشخصات نیست</li>'; };
  draw(); input.focus(); input.oninput = draw;
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ul.querySelector('[data-id]')?.click(); } };
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-id]');
    if (b) { picked = personById(side, b.dataset.id); d.close(); }
    if (e.target.closest('[data-close]')) d.close();
    if (e.target.closest('[data-new]')) { const s = await personForm(side, input.value.trim() && !ul.querySelector('[data-id]') ? { name: input.value.trim() } : {}); if (s) { picked = s; d.close(); } }
  });
  d.addEventListener('close', () => done(picked));
});

const find = { suppliers: '', customers: '' };
export function personList(main, side) {
  const t = words[side];
  main.innerHTML = `<div class="head"><div><h1>${t.all}</h1><p>${num(people(side).length)} نفر و شرکت</p></div><button type="button" class="btn green" data-new>${ic('plus')}${t.one} تازه</button></div>
    <div class="filters"><label class="searchbox">${ic('search')}<input type="search" data-q placeholder="نام، تلفن یا آدرس" aria-label="جست‌وجو" value="${esc(find[side])}"></label></div><div class="card list" data-list></div>`;
  const draw = () => {
    const all = people(side).filter(s => plain(fa(`${s.name} ${s.phone} ${s.address}`)).includes(plain(fa(find[side]))));
    main.querySelector('[data-list]').innerHTML = !all.length ? empty(`${t.one}ی پیدا نشد`) : `<table class="rows people"><thead><tr><th>نام</th><th>تلفن</th><th>آخرین ${t.deal}</th><th>وزن ${t.deal}</th><th>مبلغ ${t.deal} (تومان)</th></tr></thead><tbody>${all.map(s => { const b = dealsOf(side, s.id); return `<tr data-go="${side}/${s.id}"><td data-k="name"><a href="#/${side}/${s.id}"><b>${esc(s.name)}</b></a><small>${esc(s.address)}</small></td><td data-k="phone"><bdi dir="ltr">${fa(esc(s.phone)) || '<span class="zero">ثبت نشده</span>'}</bdi></td><td data-k="last">${b[0] ? ago(b[0].at) : 'ندارد'}</td><td class="n" data-k="g">${kilo(b.reduce((x, d) => x + docGrams(d), 0))}</td><td class="n" data-k="m"><b>${num(b.reduce((x, d) => x + netTotal(docs(), d), 0))}</b></td></tr>`; }).join('')}</tbody></table>`;
  };
  draw();
  main.oninput = e => { if (e.target.matches('[data-q]')) { find[side] = e.target.value; draw(); } };
  main.onclick = async e => {
    if (e.target.closest('[data-new]')) { const s = await personForm(side); if (s) { toast(`${t.one} ثبت شد`); location.hash = `#/${side}/${s.id}`; } return; }
    const r = e.target.closest('[data-go]'); if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}

export function personPage(main, arg) {
  const [side, id] = arg.split('/'), t = words[side], s = personById(side, id);
  if (!s) { main.innerHTML = empty('پیدا نشد'); return; }
  const list = dealsOf(side, id), slugs = [...new Set(list.flatMap(d => d.lines.map(l => l.slug)))], open = side === 'customers' ? orders().filter(o => o.customer === id && o.status !== 'cancelled') : [];
  main.innerHTML = `<div class="head"><a class="back" href="#/${side}">${ic('chevron-right')}${t.all}</a><button type="button" class="btn soft" data-edit>${ic('pencil')}ویرایش</button></div>
    <section class="card who"><div><h1>${esc(s.name)}</h1><p>${s.phone ? `<a href="tel:${esc(s.phone)}"><bdi dir="ltr">${fa(esc(s.phone))}</bdi></a>` : 'تلفن ثبت نشده'}</p><p>${esc(s.address)}</p></div><dl><div><dt>${t.deal}</dt><dd>${num(list.length)} فاکتور</dd></div><div><dt>وزن</dt><dd>${bigWeight(list.reduce((x, d) => x + docGrams(d), 0)).join(' ')}</dd></div><div><dt>مبلغ</dt><dd>${bigMoney(list.reduce((x, d) => x + netTotal(docs(), d), 0)).join(' ')}</dd></div></dl></section>
    ${open.length ? `<a class="road" href="#/${open[0].id}">${ic('package-open')}${fa(open.length)} سفارش هنوز ارسال نشده${ic('chevron-left')}</a>` : ''}
    <section class="card list"><div class="cardhead"><h2>${t.last}</h2></div>${slugs.length ? `<ul class="lastbuys">${slugs.map(x => { const d = list.find(y => y.lines.some(l => l.slug === x)), l = d.lines.find(y => y.slug === x); return `<li><a href="#/products/${x}">${pic(x)}<span><b>${esc(bySlug[x]?.name)}</b><small>${ago(d.at)}، ${kilo(l.g)}</small></span></a><span>${money(Math.round(l.perKg))}<small> هر کیلو</small></span></li>`; }).join('')}</ul>` : empty(`هنوز ${t.deal}ی ثبت نشده`)}</section>
    ${list.length ? `<section class="card list"><div class="cardhead"><h2>${t.deals}</h2></div><table class="rows people"><thead><tr><th>فاکتور</th><th>انبار</th><th>تاریخ</th><th>وزن</th><th>مبلغ (تومان)</th></tr></thead><tbody>${list.slice(0, 50).map(d => `<tr data-go="${d.id}"><td data-k="name"><a href="#/${d.id}"><b>${t.deal} ${fa(d.no)}</b></a>${d.theirNo ? `<small>شماره فروشنده ${fa(esc(d.theirNo))}</small>` : ''}</td><td data-k="phone">${warehouses[d.wh]}</td><td data-k="last">${ago(d.at)}</td><td class="n" data-k="g">${kilo(docGrams(d))}</td><td class="n" data-k="m"><b>${num(netTotal(docs(), d))}</b></td></tr>`).join('')}</tbody></table></section>` : ''}`;
  main.onclick = async e => {
    if (e.target.closest('[data-edit]')) { if (await personForm(side, s)) { toast('تغییرها ذخیره شد'); personPage(main, arg); } return; }
    const r = e.target.closest('[data-go]'); if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}
