// Stock corrections after counting, with a reason.
import { bySlug, warehouses, stockNow, freeNow, byDate, record } from './data.js';
import { cellOf, gramsOf } from './core.js';
import { ic, seg, whSelect, select, amount, typed, typedInt, kilo, weight, num, fa, pic, contents, packName, esc, choose, toast, empty, pager, ago, time, reasons } from './ui.js';

const PER = 15, key = u => `${u.size}:${u.w}`;
let page = 0;
export const fixChange = l => gramsOf(l.units, l.loose) - gramsOf(l.gone ?? [], l.goneLoose ?? 0);
const signed = g => g ? `${g > 0 ? 'اضافه' : 'کم'} ${weight(Math.abs(g))}` : 'بدون تغییر وزن';

export function fixes(main) {
  const all = byDate(['fix']), pages = Math.ceil(all.length / PER); page = Math.max(0, Math.min(page, pages - 1));
  main.innerHTML = `<div class="head"><div><h1>اصلاح موجودی</h1><p>بعد از شمارش انبار، با دلیل</p></div><a class="btn green" href="#/fixes/new">${ic('plus')}اصلاح تازه</a></div>
    <ul class="trips">${all.slice(page * PER, (page + 1) * PER).map(d => d.lines.map(l => { const g = fixChange(l); return `<li class="card"><div class="load"><p>${pic(l.slug)}<span><b>${esc(bySlug[l.slug]?.name)}</b><small>${warehouses[d.wh]}، ${ago(d.at)} ${time(d.at)}</small></span></p></div>
      <div class="turn"><span><b>${signed(g)}</b><small>${[gramsOf(l.units, l.loose) ? `اضافه: ${contents(l.units, l.loose)}` : '', gramsOf(l.gone ?? [], l.goneLoose ?? 0) ? `کم: ${contents(l.gone, l.goneLoose)}` : ''].filter(Boolean).join('، ')}</small></span></div>
      <div class="state"><span class="chip${d.reason === 'waste' ? ' bad' : ''}">${d.ref ? 'اصلاح فاکتور خرید' : reasons[d.reason]}</span>${d.ref ? `<a class="link" href="#/${d.ref}">فاکتور${ic('chevron-left')}</a>` : d.note ? `<small>${esc(d.note)}</small>` : ''}</div></li>`; }).join('')).join('') || empty('هنوز اصلاحی ثبت نشده')}</ul>${pager(page, pages)}`;
  main.onclick = e => { const p = e.target.closest('[data-page]'); if (p) { page = Number(p.dataset.page); fixes(main); scrollTo(0, 0); } };
}

let f = null;
export const startFix = (slug, wh) => { f = { wh: wh || 'main', slug, reason: 'count', note: '', counts: null, added: [] }; };
export const dropFix = () => { f = null; };
export function fixForm(main) {
  f ??= { wh: 'main', slug: null, reason: 'count', note: '', counts: null, added: [] };
  const p = f.slug && bySlug[f.slug], c = p ? cellOf(stockNow(), f.wh, f.slug) : null, free = p ? freeNow(f.wh, f.slug) : null;
  if (p && !f.counts) f.counts = { ...Object.fromEntries(c.units.map(u => [key(u), u.n])), loose: c.loose };
  const groups = p ? [...c.units].sort((a, b) => b.size - a.size || b.w - a.w) : [], sizes = p ? [...p.packs].sort((a, b) => b.g - a.g).map(k => [k.g, packName(k.g)]) : [];
  main.innerHTML = `<form class="entry" novalidate><div class="head"><div><a class="back" href="#/fixes">${ic('chevron-right')}اصلاح موجودی</a><h1>اصلاح تازه</h1></div></div>
    <div class="cols"><div><section class="card fields two"><label class="f">انبار${whSelect('data-wh', f.wh)}</label><div class="f">کالا<button type="button" class="field-btn" data-choose>${p ? `<span>${esc(p.name)}</span>` : '<span class="ph">انتخاب کالا</span>'}${ic('chevron-down')}</button></div></section>
      ${p ? `<section class="card"><h2>شمارش واقعی</h2><p class="hint">هر چه الان در انبار هست را بنویسید، با کالای فروخته‌شده‌ای که هنوز نرفته.</p><div class="picks">${groups.map(u => `<label class="f">${packName(u.w)}${amount(`data-u="${key(u)}"`, f.counts[key(u)], `دفتر ${num(u.n)}`, packName(u.w))}</label>`).join('')}<label class="f">فله${amount('data-loose', f.counts.loose / 1000, `دفتر ${kilo(c.loose)}`, 'وزن فله به کیلو')}</label></div>
        ${f.added.map((u, i) => `<div class="odd" data-k="${i}">${amount('data-an', u.n, 'عدد', 'تعداد')}${select('data-as aria-label="بسته‌بندی"', sizes, u.size)}<span>با وزن</span>${amount('data-aw', u.w / 1000, 'کیلو', 'وزن واقعی')}<button type="button" class="icon" data-drop aria-label="حذف">${ic('x')}</button></div>`).join('')}<button type="button" class="link" data-more>${ic('plus')}وزن یا بسته‌ای که در دفتر نیست</button></section>` : ''}</div>
    <aside class="card bill"><h2>اختلاف</h2><dl><div><dt>دفتر</dt><dd>${c ? kilo(gramsOf(c.units, c.loose)) : '۰'}</dd></div><div><dt>اختلاف</dt><dd data-diff></dd></div></dl><div class="f">دلیل${seg('reason', reasons, f.reason)}</div><label class="f">توضیح<textarea data-note rows="2">${esc(f.note)}</textarea></label><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit"${p ? '' : ' disabled'}>ثبت اصلاح</button></aside></div></form>`;
  const $ = s => main.querySelector(s);
  const work = () => {
    const line = { slug: f.slug, units: [], loose: 0, gone: [], goneLoose: 0 };
    for (const u of groups) { const n = f.counts[key(u)]; if (!Number.isInteger(n) || n < 0) return { bad: 'تعدادها را با عدد کامل بنویسید.' }; if (n !== u.n) (n > u.n ? line.units : line.gone).push({ size: u.size, w: u.w, n: Math.abs(n - u.n) }); }
    if (!(f.counts.loose >= 0)) return { bad: 'وزن فله را با عدد بنویسید.' };
    line.loose = Math.max(0, f.counts.loose - c.loose); line.goneLoose = Math.max(0, c.loose - f.counts.loose);
    for (const u of f.added) { if (!Number.isInteger(u.n) || u.n < 1 || !(u.w > 0)) return { bad: 'تعداد و وزن ردیف تازه را کامل کنید.' }; line.units.push({ ...u }); }
    if (line.gone.some(u => (free.units.find(x => key(x) === key(u))?.n ?? 0) < u.n) || line.goneLoose > free.loose) return { bad: 'بخشی از این کالا فروخته شده یا در سبد خرید است. اول سفارش را لغو یا ارسال کنید.' };
    return { line, change: fixChange(line), any: line.units.length + line.gone.length + line.loose + line.goneLoose > 0 };
  };
  const sync = () => { if (!p) return; const w = work(); $('[data-diff]').textContent = w.bad ? 'نامشخص' : w.any ? signed(w.change) : 'ندارد'; return w; };
  sync();
  main.oninput = e => {
    const el = e.target, u = f.added[el.closest('[data-k]')?.dataset.k]; $('[data-msg]').textContent = '';
    if (el.dataset.u) f.counts[el.dataset.u] = typedInt(el); else if (el.matches('[data-loose]')) f.counts.loose = Math.round(typed(el) * 1000);
    else if (el.matches('[data-note]')) f.note = el.value; else if (el.matches('[data-an]')) u.n = typedInt(el); else if (el.matches('[data-aw]')) u.w = Math.round(typed(el) * 1000); else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target;
    if (el.matches('[data-wh]')) { Object.assign(f, { wh: el.value, counts: null, added: [] }); fixForm(main); $('[data-wh]').focus(); }
    if (el.name === 'reason') f.reason = el.value;
    if (el.matches('[data-as]')) { const u = f.added[el.closest('[data-k]').dataset.k]; u.size = u.w = Number(el.value); fixForm(main); }
  };
  main.onclick = async e => {
    if (e.target.closest('[data-choose]')) { const slug = await choose(f.wh); if (slug) { Object.assign(f, { slug, counts: null, added: [] }); fixForm(main); } $('[data-choose]').focus(); }
    if (e.target.closest('[data-more]') && sizes.length) { f.added.push({ size: sizes[0][0], w: sizes[0][0], n: 1 }); fixForm(main); [...main.querySelectorAll('[data-an]')].at(-1).focus(); }
    if (e.target.closest('[data-drop]')) { f.added.splice(e.target.closest('[data-k]').dataset.k, 1); fixForm(main); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault(); const w = work(), msg = $('[data-msg]');
    if (w.bad) { msg.textContent = w.bad; return; }
    if (!w.any) { msg.textContent = 'شمارش با دفتر برابر است.'; return; }
    if (f.reason === 'other' && !f.note.trim()) { msg.textContent = 'دلیل را در توضیح بنویسید.'; return $('[data-note]').focus(); }
    if (!record({ type: 'fix', wh: f.wh, at: Date.now(), reason: f.reason, note: f.note.trim(), lines: [w.line] })) { msg.textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    const slug = f.slug; f = null; toast('اصلاح ثبت شد و موجودی به‌روز است'); location.hash = `#/products/${slug}`;
  };
}
