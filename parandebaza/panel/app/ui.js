// Shared pieces of the panel: formatting, small widgets, dialogs.
import { select } from './select.js';
import { num, weight, packName, packCount, latin, readAmount, words } from '../../assets/format.js';
import { BAG_FROM, countOf, isBag } from './core.js';
import { bySlug, kinds, birds, warehouses, myWhs } from './data.js';
import { ic } from './icons.js';
import { src, fit } from './images.js';

export { ic, num, weight, packName, packCount, readAmount, words, kinds, birds };
export const root = document.documentElement.dataset.root;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
/** One photo in its frame; without a photo, a camera sign. */
export const frame = (ref, cls = '') => `<span class="pic ${cls}${fit(ref)}">${src(ref) ? `<img src="${src(ref, true)}" alt="">` : ic('camera')}</span>`;
export const pic = slug => frame(bySlug[slug]?.gallery[0], bySlug[slug]?.tone);

const one = n => num(Math.round(n * 10) / 10);
/** Splits a figure into value and unit, for large numerals. */
export const bigWeight = g => g >= 1e6 ? [one(g / 1e6), 'تن'] : [one(g / 1000), 'کیلو'];
export const bigMoney = t => t >= 1e9 ? [num(Math.round(t / 1e7) / 100), 'میلیارد تومان'] : t >= 1e6 ? [one(t / 1e6), 'میلیون تومان'] : [num(t), 'تومان'];
export const kilo = g => `${num(g / 1000)} کیلو`;
export const money = t => `${num(t)} <small>تومان</small>`;
export const figure = ([v, u]) => `<b>${v}</b> <span>${u}</span>`;

export const sources = { site: 'سایت', phone: 'تلفنی', shop: 'حضوری' };
export const reasons = { waste: 'ضایعات', count: 'اشتباه شمارش', other: 'دلیل دیگر' };
export const types = {
  in: { name: 'فاکتور خرید', list: 'ورود کالا', verb: 'ورود', party: 'تأمین‌کننده', icon: 'arrow-down-to-line' },
  out: { name: 'فاکتور فروش', list: 'خروج کالا', verb: 'خروج', party: 'مشتری', icon: 'arrow-up-from-line' },
  move: { name: 'جابه‌جایی', list: 'جابه‌جایی بین انبارها', verb: 'جابه‌جایی', icon: 'arrow-left-right' },
  pack: { name: 'تبدیل کیسه به بسته', list: 'تبدیل کیسه به بسته', verb: 'تبدیل', icon: 'package-open' },
  back: { name: 'مرجوعی', verb: 'مرجوعی', icon: 'undo-2' },
  fix: { name: 'اصلاح موجودی', list: 'اصلاح موجودی', verb: 'اصلاح', icon: 'pencil' },
  open: { name: 'موجودی اول', verb: 'موجودی اول', icon: 'warehouse' },
};

/** "۲۰ کیسه ۵۰ کیلویی (۹۹۱ کیلو)، ۹ کیلو فله". Bags show their real weight when it is not the declared one. */
export function contents(units, loose = 0) {
  const parts = units.filter(u => u.n || u.g).map(u => !u.n ? `${kilo(u.g)} اختلاف وزن` : packCount(u.size, u.n) + (u.g !== u.n * u.size ? ` (${kilo(u.g)})` : ''));
  if (loose > 0) parts.push(`${weight(loose)} فله`);
  if (loose < 0) parts.push(`${weight(-loose)} برداشته و به فله برگشته`);
  return parts.join('، ') || 'چیزی انتخاب نشده';
}
const more = (n, text) => `${text(Math.abs(n))} ${n > 0 ? 'اضافه' : 'کم'}`;
/** A correction in words: "۱ کیسه ۵۰ کیلویی کم (۴۹ کیلو)، ۵ کیلو فله اضافه". */
export const changes = (units, loose = 0) => [...units.map(u => !u.n ? `${more(u.g, weight)} در وزن کیسه‌ها` : more(u.n, n => packCount(u.size, n)) + (!isBag(u.size) || u.g === u.n * u.size ? '' : u.g * u.n > 0 ? ` (${kilo(Math.abs(u.g))})` : ` و ${more(u.g, weight)} در وزن`)), loose ? more(loose, g => `${weight(g)} فله`) : ''].filter(Boolean).join('، ');
/** An order line as the customer asked for it. */
export const orderedText = l => l.asked ? packCount(l.asked.size, l.asked.n) : l.size ? packCount(l.size, l.n) : weight(l.g);
export const bagsOf = c => countOf(c.units.filter(u => u.size >= BAG_FROM));
export const packsOf = c => countOf(c.units.filter(u => u.size < BAG_FROM));

/* dates: Persian calendar in Tehran, which has had no daylight saving since 1401 */
export const DAY = 86_400_000, SHIFT = 12_600_000;
export const dayStart = t => Math.floor((t + SHIFT) / DAY) * DAY - SHIFT;
const f = o => new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', ...o });
const fDate = f({ day: 'numeric', month: 'long' }), fWeek = f({ weekday: 'long' }), fTime = f({ hour: '2-digit', minute: '2-digit' }), fMonth = f({ month: 'long' }), fYear = f({ year: 'numeric' });
const fDay = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Tehran', day: 'numeric' });
export const dayMonth = t => fDate.format(t);
export const fullDate = t => `${fWeek.format(t)} ${fDate.format(t)} ${fYear.format(t)}`;
export const time = t => fTime.format(t);
export const ago = t => { const d = Math.round((dayStart(Date.now()) - dayStart(t)) / DAY); return d === 0 ? 'امروز' : d === 1 ? 'دیروز' : dayMonth(t); };
const jDay = t => Number(fDay.format(t));

/** A button that opens a month grid. Calls back with the start of the chosen day. */
export function dateField(el, value, onPick) {
  const today = dayStart(Date.now());
  let shown = value - (jDay(value) - 1) * DAY;
  el.innerHTML = `<button type="button" class="field-btn" aria-expanded="false" aria-haspopup="dialog"><span></span>${ic('calendar')}</button><div class="cal" hidden role="dialog" aria-label="انتخاب تاریخ"></div>`;
  const [btn, cal] = el.children;
  const label = () => { btn.firstChild.textContent = `${ago(value)}${ago(value) === 'امروز' || ago(value) === 'دیروز' ? `، ${dayMonth(value)}` : ` ${fYear.format(value)}`}`; };
  const draw = () => {
    const days = []; let t = shown;
    do { days.push(t); t += DAY; } while (jDay(t) !== 1);
    const pad = (new Date(shown + SHIFT).getUTCDay() + 1) % 7;
    cal.innerHTML = `<header><button type="button" data-m="-1" aria-label="ماه قبل">${ic('chevron-right')}</button><b>${fMonth.format(shown)} ${fYear.format(shown)}</b><button type="button" data-m="1" aria-label="ماه بعد"${t > today ? ' disabled' : ''}>${ic('chevron-left')}</button></header>
      <div class="days">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map(d => `<i>${d}</i>`).join('')}${'<span></span>'.repeat(pad)}${days.map((d, i) => `<button type="button" data-d="${d}"${d === value ? ' aria-pressed="true"' : ''}${d > today ? ' disabled' : ''}>${fa(i + 1)}</button>`).join('')}</div>`;
  };
  const show = on => { cal.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) draw(); };
  label();
  btn.onclick = () => show(cal.hidden);
  cal.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) { shown = b.dataset.m > 0 ? shown + 32 * DAY : shown - DAY; shown -= (jDay(shown) - 1) * DAY; draw(); cal.querySelector(`[data-m="${b.dataset.m}"]:not(:disabled)`)?.focus(); return; }
    value = Number(b.dataset.d); label(); show(false); btn.focus(); onPick(value);
  };
  el.onkeydown = e => { if (e.key === 'Escape' && !cal.hidden) { show(false); btn.focus(); } };
  el.addEventListener('focusout', e => { if (e.relatedTarget && !el.contains(e.relatedTarget)) show(false); });
}
// A click anywhere else closes an open calendar.
document.addEventListener('pointerdown', e => { for (const c of document.querySelectorAll('.cal:not([hidden])')) if (!c.parentElement.contains(e.target)) { c.hidden = true; c.previousElementSibling.setAttribute('aria-expanded', false); } });

/* form controls */
export const seg = (name, options, value) => `<div class="seg" role="radiogroup">${Object.entries(options).map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${v === String(value) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
export { select };
export const whSelect = (attrs, value) => select(attrs, myWhs().map(w => [w, warehouses[w]]), value);
export const amount = (attrs, value, unit, label) => `<span class="amount"><input ${attrs} inputmode="decimal" autocomplete="off" value="${value ? num(value) : ''}" placeholder="۰" aria-label="${label}">${unit ? `<i>${unit}</i>` : ''}</span>`;
/** Number typed in a field; 0 when empty, NaN when it is not a number. */
export const typed = input => input.value.trim() === '' ? 0 : readAmount(input.value);
export const typedInt = input => { const n = typed(input); return Number.isInteger(n) ? n : NaN; };
/** Groups a number by three digits while it is typed, and keeps the caret where it was. */
function groupTyped(input) {
  const strip = t => latin(t).replace(/[\s٬,،]/g, '').replace(/[٫/]/, '.'), t = strip(input.value);
  if (!t || !/^\d*\.?\d*$/.test(t)) return;
  const [whole, part] = t.split('.'), text = fa(whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, '٬')) + (part === undefined ? '' : `٫${fa(part)}`);
  if (text === input.value) return;
  let after = strip(input.value.slice(input.selectionEnd ?? input.value.length)).length, at = text.length;
  while (after > 0 && at > 0) if (text[--at] !== '٬') after--;
  input.value = text;
  if (document.activeElement === input) input.setSelectionRange(at, at);
}
// Runs before the page's own handlers, which then read the tidy value.
document.addEventListener('input', e => { if (e.target.matches?.('.amount input')) groupTyped(e.target); }, true);
document.addEventListener('focusin', e => { if (e.target.matches?.('.amount input')) e.target.select(); });

export const empty = (title, text = '') => `<div class="empty">${ic('search')}<b>${title}</b>${text ? `<p>${text}</p>` : ''}</div>`;

export function pager(page, pages) {
  if (pages < 2) return '';
  return `<nav class="pager" aria-label="صفحه‌ها"><button type="button" data-page="${page - 1}"${page ? '' : ' disabled'}>${ic('chevron-right')}قبلی</button><span>صفحه ${fa(page + 1)} از ${fa(pages)}</span><button type="button" data-page="${page + 1}"${page < pages - 1 ? '' : ' disabled'}>بعدی${ic('chevron-left')}</button></nav>`;
}

let timer;
export function toast(text, bad = false) {
  const t = document.querySelector('[data-toast]');
  t.innerHTML = `${ic(bad ? 'circle-alert' : 'check')}<span>${esc(text)}</span>`;
  t.className = `toast on${bad ? ' bad' : ''}`;
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4200);
}

export function dialog(cls, html) {
  const d = document.createElement('dialog');
  d.className = cls; d.innerHTML = html;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}

export const ask = (title, text, yes) => new Promise(done => {
  const d = dialog('ask', `<form method="dialog"><h2>${title}</h2><p>${text}</p><div><button class="btn red" value="yes">${yes}</button><button class="btn soft" value="no" autofocus>برگشت</button></div></form>`);
  d.addEventListener('close', () => done(d.returnValue === 'yes'));
});

/* one pattern for every page: head, tables, sections, search boxes and rows of goods */

/** Page head. `back` is [address, text]. */
export const head = ({ back, title, sub = '', acts = '' }) => `<div class="head noprint"><div>${back ? `<a class="back" href="#/${back[0]}">${ic('chevron-right')}${back[1]}</a>` : ''}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
export const section = (title, body, act = '', cls = '') => `<section class="card ${cls}"><div class="cardhead"><h2>${title}</h2>${act}</div>${body}</section>`;

/** Categories as one row of buttons. `options` are [value, label]; the row scrolls sideways when they do not fit. */
export const chips = (name, label, options, value) => `<div class="chips" role="radiogroup" aria-label="${label}">${options.map(([v, t]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${v === (value ?? '') ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
/** Scrolls a row of categories sideways, never the page, until the chosen one is in the middle. */
const centreChip = chip => { const row = chip?.closest('.chips'), a = row?.getBoundingClientRect(), b = chip?.parentElement.getBoundingClientRect(); if (row) row.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2 }); };
document.addEventListener('change', e => { if (e.target.closest('.chips')) centreChip(e.target); });

/** First cell of every table: a picture if there is one, a name and a small line. */
export const mainCell = (title, sub = '', href = '', img = '') => { const t = `${img}<span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>`; return href ? `<a class="maincell" href="#/${href}">${t}</a>` : `<span class="maincell">${t}</span>`; };
/**
 * Every table of the panel. `cols` are [heading, class], class: '' | 'state' | 'n' (a figure) | 'sum' (the main figure) | 'wide' | 'act'.
 * `rows` are { cells, go, off }. On a phone each row becomes a card with the headings beside the values.
 */
export const table = (cols, rows) => `<table class="rows"><thead><tr>${cols.map(([t, c]) => `<th${c ? ` class="${c}"` : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr${r.go ? ` data-go="${r.go}"` : ''}${r.off ? ' class="off"' : ''}>${r.cells.map((x, i) => `<td${i ? ` data-l="${cols[i][0]}"` : ''} class="${i ? cols[i][1] ?? '' : 'main'}${x === '' || x === null || x === undefined ? ' none' : ''}">${x ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
/** Opens the row that was clicked. Links and buttons in it keep their own job. */
export const openRow = e => { const r = e.target.closest('[data-go]'); if (r && !e.target.closest('a,button')) location.hash = `#/${r.dataset.go}`; };
export const stats = list => `<div class="stats" style="--n:${list.length}">${list.map(([t, v, s = '', cls = '']) => `<div class="card ${cls}"><h3>${t}</h3><p class="big">${figure(v)}</p>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
/** Where something stands on its way. `at` is the step under way; everything before it is done. */
export const steps = (list, at) => `<ol class="steps noprint">${list.map(([t, s], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? ic('check') : fa(i + 1)}</i><span><b>${t}</b><small>${s ?? ''}</small></span></li>`).join('')}</ol>`;

/**
 * A list page: head, tabs, search, filters, one table and pages. `c.view` keeps what was chosen.
 * c.items(view) gives the filtered rows, c.row(item) one table row, c.selects and c.chips are [name, label, options].
 */
export function listPage(main, c) {
  const v = c.view, PER = 20; v.page ??= 0; v.q ??= '';
  main.innerHTML = `${head({ title: c.title, sub: c.sub, acts: c.acts })}${c.top ?? ''}
    ${c.chips ? chips('chip', c.chips[1], c.chips[2], v[c.chips[0]]) : ''}<div class="filters">${c.tabs ? seg('tab', c.tabs, v.tab ?? '') : ''}<label class="searchbox">${ic('search')}<input type="search" data-q placeholder="${c.hint}" aria-label="جست‌وجو" value="${esc(v.q)}"></label>${(c.selects ?? []).map(([n, label, options]) => select(`data-select="${n}" aria-label="${label}"`, options, v[n] ?? '')).join('')}</div>
    <div class="card list"><p class="count" data-count></p><div data-list></div></div>`;
  const draw = () => {
    const all = c.items(v), pages = Math.ceil(all.length / PER); v.page = Math.max(0, Math.min(v.page, pages - 1));
    main.querySelector('[data-count]').textContent = all.length ? c.count(all) : '';
    main.querySelector('[data-list]').innerHTML = all.length ? table(c.cols, all.slice(v.page * PER, (v.page + 1) * PER).map(c.row)) + pager(v.page, pages) : empty(c.none ?? 'چیزی پیدا نشد', 'جست‌وجو یا فیلتر را تغییر دهید.');
  };
  draw(); centreChip(main.querySelector('.chips :checked'));
  main.oninput = e => { if (e.target.matches('[data-q]')) { v.q = e.target.value; v.page = 0; draw(); } };
  main.onchange = e => { if (e.target.name === 'tab') v.tab = e.target.value; else if (e.target.name === 'chip') v[c.chips[0]] = e.target.value; else if (e.target.dataset.select) v[e.target.dataset.select] = e.target.value; else return; v.page = 0; draw(); };
  main.onclick = e => {
    const p = e.target.closest('[data-page]');
    if (p) { v.page = Number(p.dataset.page); draw(); scrollTo(0, 0); } else if (c.click?.(e, draw)) return; else openRow(e);
  };
  return draw;
}

/**
 * A search box with its results under it: the one way to choose goods or a person.
 * list(text) gives [{ id, html }]; more(text) gives the label of a "new" row, or nothing.
 */
export function finder(el, { hint, list, onPick, more, onMore }) {
  const id = `f${Math.random().toString(36).slice(2, 8)}`; let found = [], at = 0, extra = '';
  el.className = 'finder';
  el.innerHTML = `<label class="searchbox">${ic('search')}<input type="search" placeholder="${hint}" aria-label="${hint}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}"></label><ul id="${id}" role="listbox" hidden></ul>`;
  const input = el.querySelector('input'), ul = el.querySelector('ul');
  const mark = () => { [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', i === at)); const li = ul.children[at]; li?.scrollIntoView({ block: 'nearest' }); if (li?.id) input.setAttribute('aria-activedescendant', li.id); };
  const show = on => { ul.hidden = !on; input.setAttribute('aria-expanded', on); if (on) draw(); };
  const draw = () => {
    found = list(input.value).slice(0, 60); extra = more?.(input.value) ?? ''; at = 0;
    ul.innerHTML = found.map((x, i) => `<li role="option" id="${id}-${i}" data-n="${i}">${x.html}</li>`).join('') + (extra ? `<li role="option" id="${id}-more" class="more" data-n="more">${ic('plus')}${extra}</li>` : '') || '<li class="none">چیزی پیدا نشد</li>';
    mark();
  };
  const take = i => { const text = input.value, hit = found[i]; input.value = ''; show(false); if (hit) onPick(hit.id); else if (extra) onMore(text.trim()); };
  input.onfocus = input.onclick = () => { if (ul.hidden) show(true); };
  input.oninput = e => { e.stopPropagation(); show(true); };
  input.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) return show(true); at = Math.max(0, Math.min(ul.children.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!ul.hidden && (found.length || extra)) take(at); }
    if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); show(false); }
  };
  // Keeps the focus in the box while a result is pressed.
  ul.onmousedown = e => e.preventDefault();
  ul.onclick = e => { e.stopPropagation(); const li = e.target.closest('[data-n]'); if (li) take(li.dataset.n === 'more' ? found.length : Number(li.dataset.n)); };
  input.onblur = () => show(false);
  return input;
}
export const field = (label, control, cls = '') => `<label class="f ${cls}"><span>${label}</span>${control}</label>`;
export const result = (label, attr) => `<div class="f"><span>${label}</span><output ${attr}></output></div>`;
/** One chosen product in a form: the same head, fields and notes everywhere. */
export const goodRow = (i, slug, { sub = '', fields, foot = '', drop = true }) => `<li class="good" data-i="${i}"><header>${pic(slug)}<div><b>${esc(bySlug[slug]?.name ?? 'محصول حذف‌شده')}</b><small data-sub>${sub}</small></div>${drop ? `<button type="button" class="icon" data-del aria-label="حذف ${esc(bySlug[slug]?.name)}">${ic('trash-2')}</button>` : ''}</header><div class="inputs">${fields}</div><div class="foot">${foot}<p data-plan></p></div></li>`;
/** Every data entry page: cards on one side, the summary and the save button on the other. */
export const formPage = ({ back, title, sub, cards, sum, extra = '', save, green = true, after = '' }) => `<form class="entry" novalidate>${head({ back, title, sub })}<div class="cols"><div>${cards}</div><aside class="card bill"><h2>خلاصه</h2><dl>${sum.map(([t, a, c = '']) => `<div class="${c}"><dt>${t}</dt><dd ${a}></dd></div>`).join('')}</dl>${extra}<p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit" data-submit>${save}</button>${after}</aside></div></form>`;
export const goodsCard = (whLabel, wh, note = '') => section('کالاها', `<div data-find></div>${note ? `<p class="hint">${note}</p>` : ''}<ul class="goods" data-lines></ul>`, whLabel ? `<label class="inline">${whLabel}${whSelect('data-wh', wh)}</label>` : '');
/** Stock groups of one product as options: one for each size, then loose. */
export const groupKey = u => String(u.size);
export const groups = cell => [...cell.units].filter(u => u.n > 0).sort((a, b) => b.size - a.size).map(u => [groupKey(u), packName(u.size), u]).concat(cell.loose ? [['loose', 'فله', null]] : []);
