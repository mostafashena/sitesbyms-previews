// Suppliers and customers: the lists, one person's page, the small edit form, and the person card used in the entry and sale pages.
import { people, personById, savePerson, docs, orders, byDate, bySlug, can, mine } from './data.js';
import { netTotal } from './buying-core.js';
import { docGrams } from './core.js';
import { latin } from '../../assets/format.js';
import { plain } from '../../assets/search.js';
import { docCols, docRow } from './lists.js';
import { ic, num, fa, kilo, pic, esc, empty, dialog, toast, ago, bigMoney, bigWeight, head, section, table, mainCell, stats, listPage, openRow, finder, field } from './ui.js';

const words = {
  suppliers: { one: 'تأمین‌کننده', all: 'تأمین‌کننده‌ها', type: 'in', key: 'supplier', deal: 'خرید', last: 'آخرین قیمت خرید هر محصول', perm: 'in' },
  customers: { one: 'مشتری', all: 'مشتری‌ها', type: 'out', key: 'customer', deal: 'فروش', last: 'آخرین قیمت فروش هر محصول', perm: 'out' },
};
const dealsOf = (side, id) => byDate([words[side].type]).filter(d => d[words[side].key] === id && mine(d));
const priced = side => side === 'customers' || can('cost');
const matches = (s, q) => { const t = plain(latin(`${s.name} ${s.phone} ${s.address}`)); return plain(latin(q)).split(' ').every(w => t.includes(w)); };
const phone = s => s.phone ? `<bdi dir="ltr">${fa(esc(s.phone))}</bdi>` : '';
const taken = (side, p) => people(side).some(s => s.id !== p.id && plain(s.name) === plain(p.name));

const personForm = (side, old = {}) => new Promise(done => {
  let made = null; const t = words[side];
  const d = dialog('ask person', `<form novalidate><h2>${old.id ? `ویرایش ${t.one}` : `${t.one} تازه`}</h2>${field('نام', `<input name="name" autocomplete="off" value="${esc(old.name)}">`)}${field('تلفن', `<input name="phone" type="tel" dir="ltr" autocomplete="off" value="${esc(old.phone)}">`)}${field('آدرس', `<textarea name="address" rows="2">${esc(old.address)}</textarea>`)}<p class="msg" role="alert"></p><div><button class="btn green" type="submit">ذخیره</button><button class="btn soft" type="button" data-close>برگشت</button></div></form>`);
  const form = d.querySelector('form'), read = n => form.elements[n].value.trim();
  form.elements.name.focus();
  d.querySelector('[data-close]').onclick = () => d.close();
  form.onsubmit = e => {
    e.preventDefault();
    const p = { ...old, name: read('name'), phone: read('phone'), address: read('address') }, msg = d.querySelector('.msg');
    msg.textContent = !p.name ? 'نام را بنویسید.' : taken(side, p) ? `${t.one}ی با این نام هست.` : '';
    if (msg.textContent) return form.elements.name.focus();
    made = savePerson(side, p); d.close();
  };
  d.addEventListener('close', () => done(made));
});

export const WALK_IN = 'c9';
/** A buyer in the shop who is not in the list of customers. The name is optional and stays on the invoice; `keep` adds the buyer to the list. */
export const walkIn = (name = '', phone = '') => ({ id: WALK_IN, name: name === personById('customers', WALK_IN)?.name ? '' : name, phone, address: '', keep: false });
const chosen = (side, id) => id === WALK_IN ? walkIn() : { ...personById(side, id) };

/**
 * Finds a person, or takes the details of a new one, right on the page. `f.person` holds { id?, name, phone, address } or null.
 * `quick` is a list of ids offered as buttons.
 */
export function personCard(el, side, f, { onChange, quick = [] }) {
  const t = words[side];
  const draw = focus => {
    const p = f.person;
    if (!p) {
      el.innerHTML = `<div class="finderrow"><div data-who></div>${quick.map(id => personById(side, id)).filter(Boolean).map(q => `<button type="button" class="btn soft" data-quick="${q.id}">${esc(q.name)}</button>`).join('')}</div>`;
      const input = finder(el.querySelector('[data-who]'), { hint: `نام یا تلفن ${t.one}`, list: q => people(side).filter(s => matches(s, q)).map(s => ({ id: s.id, html: `<span class="ava">${esc(s.name.slice(0, 1))}</span><span><b>${esc(s.name)}</b><small>${[phone(s), esc(s.address)].filter(Boolean).join('، ') || 'تلفن ثبت نشده'}</small></span>` })),
        more: q => q.trim() ? `ثبت «${esc(q.trim())}» به عنوان ${t.one} تازه` : `${t.one} تازه`,
        onPick: id => { f.person = chosen(side, id); draw(); onChange(); }, onMore: text => { const tel = /^[\d+\-\s]{4,}$/.test(latin(text)); f.person = { name: tel ? '' : text, phone: tel ? text : '', address: '' }; draw(true); onChange(); } });
      if (focus) input.focus();
    } else if (p.id === WALK_IN) {
      el.innerHTML = `<div class="inputs whois walk">${field('نام و نام خانوادگی خریدار حضوری', `<input data-p="name" autocomplete="off" placeholder="اختیاری" value="${esc(p.name)}">`)}${field('تلفن', `<input data-p="phone" type="tel" dir="ltr" autocomplete="off" value="${esc(p.phone)}">`)}<button type="button" class="link" data-other>${ic('search')}تغییر ${t.one}</button></div><label class="switch"><span>در فهرست مشتری‌ها هم ثبت شود</span><input type="checkbox" role="switch" data-keep${p.keep ? ' checked' : ''}></label>`;
      if (focus) el.querySelector('[data-p=name]').focus();
    } else {
      el.innerHTML = `<div class="inputs whois">${field(`نام ${t.one}`, `<input data-p="name" autocomplete="off" value="${esc(p.name)}"${p.id ? ' readonly' : ''}>`)}${field('تلفن', `<input data-p="phone" type="tel" dir="ltr" autocomplete="off" value="${esc(p.phone)}">`)}${field('آدرس', `<input data-p="address" autocomplete="off" value="${esc(p.address)}">`, 'grow')}<button type="button" class="link" data-other>${ic('search')}تغییر ${t.one}</button></div>${p.id ? '' : `<p class="hint">${t.one} تازه است و همراه فاکتور ثبت می‌شود.</p>`}`;
      if (focus) el.querySelector(p.name ? '[data-p=phone]' : '[data-p=name]').focus();
    }
  };
  el.oninput = e => { if (e.target.dataset.p) { f.person[e.target.dataset.p] = e.target.value; onChange(); } };
  el.onchange = e => { if (e.target.matches('[data-keep]')) { f.person.keep = e.target.checked; onChange(); } };
  el.onclick = e => {
    const q = e.target.closest('[data-quick]');
    if (q) { f.person = chosen(side, q.dataset.quick); draw(true); onChange(); }
    if (e.target.closest('[data-other]')) { f.person = null; draw(true); onChange(); }
  };
  draw();
}
/** Checks the person of a form: a text to show, or an empty one. */
export const personProblem = (side, p) => { const one = words[side].one; return !p ? `${one} را انتخاب کنید.` : p.id === WALK_IN && !p.keep ? '' : !p.name.trim() ? `نام ${one} را بنویسید.` : taken(side, p) ? `${one}ی با این نام هست. از جست‌وجو انتخابش کنید.` : ''; };
/** Saves the person of a form and gives { id, name, phone, address } for the invoice. */
export function keepPerson(side, { keep, ...p }) {
  const full = { ...p, name: p.name.trim(), phone: (p.phone ?? '').trim(), address: (p.address ?? '').trim() };
  if (p.id !== WALK_IN) return savePerson(side, full);
  if (keep) return savePerson(side, { ...full, id: undefined });
  return { ...full, name: full.name || personById(side, WALK_IN).name };
}

/** The last purchase from a supplier, or the last order of a customer, that the user may see. */
export function lastDeal(side, id) {
  if (!id || id === WALK_IN) return null;
  const open = side === 'customers' ? orders().filter(o => o.customer === id && o.status !== 'cancelled' && mine(o)) : [];
  return [...open, ...dealsOf(side, id)].sort((a, b) => b.at - a.at)[0] ?? null;
}
/** The offer to fill an empty form with the last deal of the chosen person. */
export function againNote(el, side, person, empty) {
  const d = empty && lastDeal(side, person?.id), names = d ? d.lines.map(l => bySlug[l.slug]).filter(p => p?.active).map(p => esc(p.name)) : [];
  el.innerHTML = names.length ? `<button type="button" class="notice again" data-again="${d.id}">${ic('repeat')}<span><b>${side === 'customers' ? 'تکرار آخرین سفارش' : 'تکرار آخرین ورود'}</b><small>${ago(d.at)}: ${names.slice(0, 3).join('، ')}${names.length > 3 ? ` و ${fa(names.length - 3)} کالای دیگر` : ''}، ${kilo(docGrams(d))}</small></span>${ic('chevron-left')}</button>` : '';
}

const views = { suppliers: {}, customers: {} };
export function personList(main, side) {
  const t = words[side], money = priced(side);
  listPage(main, {
    view: views[side], title: t.all, hint: 'نام، تلفن یا آدرس', acts: can(t.perm) ? `<button type="button" class="btn green" data-new>${ic('plus')}${t.one} تازه</button>` : '',
    cols: [[t.one], ['آدرس', 'wide'], [`آخرین ${t.deal}`], ['فاکتور', 'n'], ['وزن', 'n'], ...(money ? [['مبلغ (تومان)', 'sum']] : [])],
    items: v => people(side).filter(s => matches(s, v.q)), count: all => `${num(all.length)} ${t.one}`,
    row: s => { const b = dealsOf(side, s.id); return { go: `${side}/${s.id}`, cells: [mainCell(esc(s.name), phone(s) || 'تلفن ثبت نشده', `${side}/${s.id}`), esc(s.address), b[0] ? ago(b[0].at) : '', num(b.length), kilo(b.reduce((x, d) => x + docGrams(d), 0)), ...(money ? [num(b.reduce((x, d) => x + netTotal(docs(), d), 0))] : [])] }; },
    click: e => { if (!e.target.closest('[data-new]')) return false; personForm(side).then(s => { if (s) { toast(`${t.one} ثبت شد`); location.hash = `#/${side}/${s.id}`; } }); return true; },
  });
}

export function personPage(main, arg) {
  const [side, id] = arg.split('/'), t = words[side], s = personById(side, id);
  if (!s) { main.innerHTML = empty('پیدا نشد'); return; }
  const list = dealsOf(side, id), open = side === 'customers' ? orders().filter(o => o.customer === id && o.status !== 'cancelled' && mine(o)) : [], money = priced(side);
  const last = [...new Set(list.flatMap(d => d.lines.map(l => l.slug)))].map(x => { const d = list.find(y => y.lines.some(l => l.slug === x)); return { d, l: d.lines.find(y => y.slug === x) }; });
  const all = [...open, ...list], last0 = lastDeal(side, id);
  main.innerHTML = `${head({ back: [side, t.all], title: esc(s.name), sub: [phone(s), esc(s.address)].filter(Boolean).join('، ') || 'تلفن ثبت نشده', acts: can(t.perm) ? `<button type="button" class="btn soft" data-edit>${ic('pencil')}ویرایش</button>${last0 ? `<button type="button" class="btn green" data-repeat>${ic('repeat')}${side === 'customers' ? 'تکرار آخرین سفارش' : 'تکرار آخرین ورود'}</button>` : ''}` : '' })}
    ${stats([[t.deal, [num(list.length), 'فاکتور']], ['وزن', bigWeight(list.reduce((x, d) => x + docGrams(d), 0))], ...(money ? [['مبلغ', bigMoney(list.reduce((x, d) => x + netTotal(docs(), d), 0))]] : [])])}
    ${section('فاکتورها', all.length ? table(docCols(t.type), all.slice(0, 30).map(d => docRow(t.type, d))) : empty(`هنوز ${t.deal}ی ثبت نشده`))}
    ${money && last.length ? section(t.last, table([['محصول'], ['تاریخ'], ['وزن', 'n'], ['هر کیلو (تومان)', 'sum']], last.slice(0, 30).map(({ d, l }) => ({ go: d.id, cells: [mainCell(esc(bySlug[l.slug]?.name), fa(esc(bySlug[l.slug]?.code)), `products/${l.slug}`, pic(l.slug)), ago(d.at), kilo(l.g), num(Math.round(l.perKg))] })))) : ''}`;
  main.onclick = async e => { if (e.target.closest('[data-edit]')) { if (await personForm(side, s)) { toast('تغییرها ذخیره شد'); personPage(main, arg); } } else if (e.target.closest('[data-repeat]')) dispatchEvent(new CustomEvent('pb:repeat', { detail: last0 })); else openRow(e); };
}
