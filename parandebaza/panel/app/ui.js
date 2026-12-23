// Shared pieces of the panel: formatting, small widgets, dialogs.
import { num, weight, packName, packCount, latin, readAmount, words } from '../../assets/format.js';
import { search } from '../../assets/search.js';
import { kinds } from '../../assets/catalog.js';
import { BAG_FROM, cellSum, cellGrams, countOf } from './core.js';
import { products, bySlug, warehouses, whIds, stockNow } from './data.js';
import { ic } from './icons.js';
import { src, isPack } from './images.js';

export { ic, num, weight, packName, packCount, readAmount, words, kinds };
export const root = document.documentElement.dataset.root;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
/** One photo in its frame; without a photo, a camera sign. */
export const frame = (ref, cls = '') => `<span class="pic ${cls}${isPack(ref) || !ref ? '' : ' fill'}">${src(ref) ? `<img src="${src(ref, true)}" alt="">` : ic('camera')}</span>`;
export const pic = slug => frame(bySlug[slug].gallery[0], bySlug[slug].tone);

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
  move: { name: 'جابه‌جایی', verb: 'جابه‌جایی', icon: 'arrow-left-right' },
  pack: { name: 'بسته‌بندی', verb: 'بسته‌بندی', icon: 'package-open' },
  back: { name: 'مرجوعی', verb: 'مرجوعی', icon: 'undo-2' },
  fix: { name: 'اصلاح موجودی', verb: 'اصلاح', icon: 'pencil' },
  open: { name: 'موجودی اول', verb: 'موجودی اول', icon: 'warehouse' },
};

/** "۱۸ کیسه ۵۰ کیلویی، ۲ کیسه ۴۹ کیلویی، ۲ کیلو فله" */
export function contents(units, loose = 0) {
  const parts = units.filter(u => u.n).map(u => packCount(u.w, u.n));
  if (loose) parts.push(`${weight(loose)} فله`);
  return parts.join('، ') || 'چیزی انتخاب نشده';
}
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
export const select = (attrs, options, value) => `<span class="select"><select ${attrs}>${options.map(([v, t]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${t}</option>`).join('')}</select>${ic('chevron-down')}</span>`;
export const whSelect = (attrs, value) => select(attrs, whIds.map(w => [w, warehouses[w]]), value);
export const amount = (attrs, value, unit, label) => `<span class="amount"><input ${attrs} inputmode="decimal" autocomplete="off" value="${value ? num(value) : ''}" placeholder="۰" aria-label="${label}">${unit ? `<i>${unit}</i>` : ''}</span>`;
/** Number typed in a field; 0 when empty, NaN when it is not a number. */
export const typed = input => input.value.trim() === '' ? 0 : readAmount(input.value);
export const typedInt = input => { const n = typed(input); return Number.isInteger(n) ? n : NaN; };
// Tidy a number when the field is left.
document.addEventListener('focusout', e => { if (e.target.matches?.('.amount input')) { const n = readAmount(e.target.value); if (n) e.target.value = num(n); } });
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

/** Product chooser with search, made for long catalogues. Resolves to a slug or null. */
export const choose = (wh, skip = []) => new Promise(done => {
  let picked = null, kind = '', at = 0, found = [];
  const stock = stockNow();
  const d = dialog('chooser', `<header><label class="searchbox">${ic('search')}<input type="search" placeholder="نام کالا یا پرنده" aria-label="جست‌وجوی کالا" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="found"></label><button type="button" class="icon" data-close aria-label="بستن">${ic('x')}</button></header>
    ${seg('kind', { '': 'همه', ...kinds }, '')}<ul id="found" role="listbox"></ul>`);
  const input = d.querySelector('input[type=search]'), ul = d.querySelector('ul');
  const mark = () => { [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', i === at)); const li = ul.children[at]; li?.scrollIntoView({ block: 'nearest' }); if (li?.id) input.setAttribute('aria-activedescendant', li.id); };
  const draw = () => {
    found = search(products.filter(p => p.active).filter(p => !kind || p.kind === kind), input.value).filter(p => !skip.includes(p.slug)); at = 0;
    ul.innerHTML = found.map((p, i) => `<li role="option" id="o${i}" data-i="${i}">${pic(p.slug)}<div><b>${esc(p.name)}</b><small>${fa(esc(p.code))}</small></div><em>${kilo(cellGrams(cellSum(stock, wh ? [wh] : whIds, p.slug)))}</em></li>`).join('') || `<li class="none">کالایی با این نام نیست</li>`;
    mark();
  };
  draw(); input.focus();
  input.oninput = draw;
  d.onchange = e => { if (e.target.name === 'kind') { kind = e.target.value; draw(); } };
  input.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, Math.min(found.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    if (e.key === 'Enter' && found[at]) { e.preventDefault(); picked = found[at].slug; d.close(); }
  };
  ul.onclick = e => { const li = e.target.closest('[data-i]'); if (li) { picked = found[li.dataset.i].slug; d.close(); } };
  d.querySelector('[data-close]').onclick = () => d.close();
  d.addEventListener('close', () => done(picked));
});
