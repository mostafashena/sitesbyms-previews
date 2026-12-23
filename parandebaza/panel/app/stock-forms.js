// The three jobs inside the warehouses: transfer, correction after counting, and turning bags into packs.
// They share one form; each says which fields a product has and what its line becomes.
import { bySlug, warehouses, whIds, myWhs, stockNow, freeNow, record } from './data.js';
import { cellOf, gramsOf, countOf, unit, BAG_FROM, LOOSE } from './core.js';
import { goodsPicker, packsOn } from './goods.js';
import { signed } from './lists.js';
import { seg, select, whSelect, amount, typed, typedInt, kilo, weight, num, fa, packName, contents, esc, toast, section, field, result, goodRow, goodsCard, formPage, groups, groupKey, reasons } from './ui.js';

const small = p => p.packs.filter(k => k.on && k.g < BAG_FROM).sort((a, b) => b.g - a.g).map(k => k.g);
/** The stock group for a chosen pack: its full-weight group if there is one, or the largest. */
const groupFor = (cell, size) => { const list = groups(cell); if (size === LOOSE) return cell.loose ? 'loose' : list[0]?.[0] ?? ''; const same = list.filter(g => g[2]?.size === size); return (same.find(g => g[2].w === size) ?? same[0] ?? list[0])?.[0] ?? ''; };
const inGroup = (cell, key) => key === 'loose' ? cell.loose : cell.units.find(u => groupKey(u) === key)?.n ?? 0;
const takenBy = (lines, l) => lines.filter(x => x !== l && x.slug === l.slug && x.from === l.from).reduce((s, x) => s + (x.qty || 0), 0);
const split = (key, qty) => { if (key === 'loose') return { units: [], loose: Math.round(qty * 1000) }; const [size, w] = key.split(':').map(Number); return { units: [unit(size, w, qty)], loose: 0 }; };
const fine = l => l.qty > 0 && (l.from === 'loose' || Number.isInteger(l.qty));
/** The "from" fields that a transfer and a repacking share. */
const fromFields = (l, cell, word) => field(word, select('data-from', groups(cell).map(([k, t]) => [k, t]), l.from)) + field(l.from === 'loose' ? 'وزن' : 'تعداد', amount('data-qty', l.qty, l.from === 'loose' ? `از ${kilo(cell.loose)}` : `از ${num(inGroup(cell, l.from))}`, 'تعداد یا وزن'));
const fromBad = (f, l) => { const c = freeNow(f.wh, l.slug); return !l.from ? `${bySlug[l.slug].name} در ${warehouses[f.wh]} موجود نیست.` : Number.isNaN(l.qty) || (l.qty > 0 && !fine(l)) ? 'عدد را درست بنویسید.' : split(l.from, (l.qty || 0) + takenBy(f.lines, l)).loose > c.loose || (l.from !== 'loose' && l.qty + takenBy(f.lines, l) > inGroup(c, l.from)) ? 'بیشتر از موجودی در دسترس است.' : ''; };

const jobs = {
  move: {
    title: 'جابه‌جایی تازه', back: ['moves', 'جابه‌جایی'], save: 'ثبت خروج بار', done: 'بار از انبار خارج شد و در راه است',
    note: f => `بعد از ثبت، بار «در راه» است. وقتی ${warehouses[f.to]} رسید را تأیید کند، به موجودی آن اضافه می‌شود.`,
    top: f => section('مسیر', `<div class="inputs two">${field('از انبار', whSelect('data-wh', f.wh))}${field('به انبار', select('data-to', whIds.map(w => [w, warehouses[w]]), f.to))}</div>`),
    sum: [['وزن', 'data-g'], ['کیسه و بسته', 'data-n']],
    start: (f, slug, size) => ({ slug, from: groupFor(freeNow(f.wh, slug), size), qty: 0 }),
    fields: (f, l) => fromFields(l, freeNow(f.wh, l.slug), 'بسته‌بندی') + result('وزن', 'data-w'),
    read: (f, l) => { const bad = fromBad(f, l), x = bad || !l.qty ? { units: [], loose: 0 } : split(l.from, l.qty), g = gramsOf(x.units, x.loose); return { bad, line: g ? { slug: l.slug, ...x } : null, out: { w: kilo(g) }, g, n: countOf(x.units) }; },
    doc: f => ({ to: f.to, received: null }),
  },
  pack: {
    title: 'تبدیل کیسه به بسته', back: ['packs', 'تبدیل کیسه به بسته'], save: 'ثبت تبدیل', done: 'تبدیل ثبت شد و موجودی به‌روز است', wh: 'در',
    note: () => 'کیسه را باز می‌کنید و بسته کوچک پر می‌کنید. مثلاً یک کیسه ۵۰ کیلویی می‌شود ۹۸ بسته ۵۰۰ گرمی، و باقی‌مانده فله یا ضایعات است.',
    sizes: small, sum: [['باز شده', 'data-g'], ['بسته‌های پر شده', 'data-n'], ['برگشت به فله', 'data-rest'], ['ضایعات', 'data-waste']],
    start: (f, slug, size) => { const c = freeNow(f.wh, slug), bag = groups(c).find(g => !g[2] || g[2].size >= BAG_FROM); return { slug, from: bag?.[0] ?? '', qty: 0, size: size || small(bySlug[slug])[0], made: 0, waste: 0 }; },
    fields: (f, l) => { const c = freeNow(f.wh, l.slug); return fromFields(l, { units: c.units.filter(u => u.size >= BAG_FROM), loose: c.loose }, 'باز کردن') + field('پر کردن در', select('data-size', small(bySlug[l.slug]).map(g => [g, packName(g)]), l.size)) + field('تعداد پر شده', amount('data-made', l.made, 'بسته', 'تعداد بسته پر شده')) + field('ضایعات', amount('data-waste', l.waste, 'کیلو', 'وزن ضایعات')); },
    read: (f, l) => {
      const no = fromBad(f, l), x = no || !l.qty ? { units: [], loose: 0 } : split(l.from, l.qty), g = gramsOf(x.units, x.loose), made = (l.made || 0) * (l.size || 0), waste = Math.round((l.waste || 0) * 1000), rest = g - made - waste;
      const bad = no || (!l.size ? 'این محصول بسته کوچک ندارد. اول در صفحه محصول اضافه کنید.' : Number.isNaN(l.made) || Number.isNaN(l.waste) ? 'عدد را درست بنویسید.' : g && l.made && rest < 0 ? `بسته‌ها و ضایعات ${weight(-rest)} بیشتر از کالای باز شده است.` : '');
      return { bad, line: !bad && g && l.made > 0 ? { slug: l.slug, ...x, made: [unit(l.size, l.size, l.made)], madeLoose: rest, waste } : null, g, n: l.made || 0, rest: Math.max(0, rest), waste, text: g && l.made > 0 && !bad ? `${contents(x.units, x.loose)} ← ${contents([unit(l.size, l.size, l.made)])}${rest ? `، ${weight(rest)} فله` : ''}${waste ? `، ${weight(waste)} ضایعات` : ''}` : '' };
    },
    doc: () => ({}),
  },
  fix: {
    title: 'اصلاح تازه', back: ['fixes', 'اصلاح موجودی'], save: 'ثبت اصلاح', done: 'اصلاح ثبت شد و موجودی به‌روز است', wh: 'در',
    note: () => 'برای هر بسته‌بندی، عددی را که واقعاً شمرده‌اید بنویسید. کالای فروخته‌شده‌ای که هنوز نرفته را هم بشمارید.',
    sum: [['اختلاف', 'data-diff']],
    start: (f, slug, size) => { const c = cellOf(stockNow(), f.wh, slug), key = groupFor(c, size); return { slug, from: size && !c.units.some(u => u.size === size) ? `new:${size}` : key || `new:${size || packsOn(bySlug[slug])[0]}`, w: size, count: null }; },
    fields: (f, l) => { const c = cellOf(stockNow(), f.wh, l.slug), list = groups(c), isNew = l.from.startsWith('new:'); return field('بسته‌بندی', select('data-from', [...list.map(([k, t]) => [k, t]), ...(c.loose ? [] : [['loose', 'فله']]), ...bySlug[l.slug].packs.map(k => [`new:${k.g}`, `${packName(k.g)} با وزن دیگر`])], l.from)) + (isNew ? field('وزن واقعی هر عدد', amount('data-w', l.w / 1000, 'کیلو', 'وزن واقعی')) : result('در دفتر', 'data-book')) + field('شمارش واقعی', amount('data-count', l.count, l.from === 'loose' ? 'کیلو' : 'عدد', 'شمارش واقعی')) + result('اختلاف', 'data-change'); },
    read: (f, l) => {
      const c = cellOf(stockNow(), f.wh, l.slug), free = freeNow(f.wh, l.slug), isNew = l.from.startsWith('new:'), loose = l.from === 'loose', size = isNew ? Number(l.from.slice(4)) : 0;
      const key = isNew ? groupKey({ size, w: l.w }) : l.from, book = isNew ? 0 : inGroup(c, key), text = { book: loose ? kilo(book) : num(book), change: '' };
      if (l.count === null) return { out: text, bad: '', line: null, g: 0 };
      const count = loose ? Math.round(l.count * 1000) : l.count;
      if (!(count >= 0) || !Number.isInteger(count) || (isNew && !(l.w > 0))) return { out: text, bad: 'عدد را درست بنویسید.', line: null, g: 0 };
      if (isNew && inGroup(c, key)) return { out: text, bad: 'این وزن در دفتر هست. همان را از فهرست انتخاب کنید.', line: null, g: 0 };
      if (f.lines.some(x => x !== l && x.slug === l.slug && x.from === l.from && x.w === l.w)) return { out: text, bad: 'این بسته‌بندی دو بار آمده است.', line: null, g: 0 };
      const by = count - book, [s, w] = loose ? [0, 0] : key.split(':').map(Number), units = n => loose ? [] : [unit(s, w, n)], g = loose ? by : by * w;
      const line = by ? { slug: l.slug, units: by > 0 ? units(by) : [], loose: loose && by > 0 ? by : 0, gone: by < 0 ? units(-by) : [], goneLoose: loose && by < 0 ? -by : 0 } : null;
      return { out: { ...text, change: by ? signed(g) : 'ندارد' }, bad: by < 0 && -by > inGroup(free, key) ? 'بخشی از این کالا فروخته شده یا در سبد خرید است. اول سفارش را لغو یا ارسال کنید.' : '', line, g, same: !by };
    },
    extra: f => `<div class="f"><span>دلیل</span>${seg('reason', reasons, f.reason)}</div>`,
    doc: f => ({ reason: f.reason }),
  },
};

const kept = {}; // a half-filled form of each kind stays while the panel is open
const fresh = () => { const [wh] = myWhs(); return { wh, to: whIds.find(w => w !== wh), lines: [], note: '', reason: 'count' }; };
export const dropStockForms = () => { for (const k in kept) delete kept[k]; };
/** Opens a form with one product already chosen, from its page. */
export function startStock(type, slug, wh) { const f = kept[type] = fresh(); if (wh && myWhs().includes(wh)) { f.wh = wh; if (f.to === wh) f.to = whIds.find(w => w !== wh); } f.lines.push(jobs[type].start(f, slug, (jobs[type].sizes ?? packsOn)(bySlug[slug])[0])); }

export function stockForm(main, type) {
  const job = jobs[type], f = kept[type] ??= fresh();
  f.lines = f.lines.filter(l => bySlug[l.slug]);
  main.innerHTML = formPage({ back: job.back, title: job.title, sub: job.note(f), cards: (job.top?.(f) ?? '') + goodsCard(job.wh ?? '', f.wh), sum: job.sum, extra: `${job.extra?.(f) ?? ''}${field('توضیح', `<input data-note value="${esc(f.note)}" autocomplete="off">`)}`, save: job.save });
  const $ = s => main.querySelector(s), ul = $('[data-lines]'), clear = () => { $('[data-msg]').textContent = ''; };
  const sync = () => {
    const w = f.lines.map(l => job.read(f, l));
    w.forEach((x, i) => { const li = ul.children[i], p = li.querySelector('[data-plan]'); for (const k in x.out) { const o = li.querySelector(`output[data-${k}]`); if (o) o.textContent = x.out[k]; } p.textContent = x.bad || x.text || ''; p.classList.toggle('bad', !!x.bad); });
    const all = k => w.reduce((s, x) => s + (x[k] || 0), 0), put = (a, t) => { const el = $(`.bill [data-${a}]`); if (el) el.textContent = t; };
    put('g', kilo(all('g'))); put('n', num(all('n'))); put('rest', kilo(all('rest'))); put('waste', kilo(all('waste'))); put('diff', signed(all('g')));
    return w;
  };
  const draw = () => { ul.innerHTML = f.lines.map((l, i) => goodRow(i, l.slug, { sub: `${fa(esc(bySlug[l.slug].code))}، در دسترس ${kilo(gramsOf(freeNow(f.wh, l.slug).units, freeNow(f.wh, l.slug).loose))}`, fields: job.fields(f, l) })).join(''); sync(); };
  const picker = goodsPicker($('[data-find]'), { wh: () => f.wh, sizes: job.sizes, onPick: (slug, size) => { f.lines.push(job.start(f, slug, size)); clear(); draw(); ul.lastElementChild.querySelector('[data-qty],[data-count]').focus(); } });
  draw();
  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  const restart = () => { f.lines = f.lines.map(l => job.start(f, l.slug, l.size ?? (Number(l.from.split(':').at(-1)) || LOOSE))); };
  main.onclick = e => { const l = lineOf(e.target); if (l && e.target.closest('[data-del]')) { f.lines.splice(f.lines.indexOf(l), 1); clear(); draw(); } };
  main.oninput = e => {
    const el = e.target, l = lineOf(el); clear();
    if (el.matches('[data-note]')) { f.note = el.value; return; }
    if (!l) return;
    if (el.matches('[data-qty]')) l.qty = typed(el); else if (el.matches('[data-made]')) l.made = typedInt(el); else if (el.matches('[data-waste]')) l.waste = typed(el);
    else if (el.matches('[data-w]')) l.w = Math.round(typed(el) * 1000); else if (el.matches('[data-count]')) l.count = el.value.trim() === '' ? null : typed(el); else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target, l = lineOf(el); clear();
    if (el.name === 'reason') f.reason = el.value;
    if (el.matches('[data-wh]')) { const old = f.wh; f.wh = el.value; if (f.to === f.wh) f.to = old; restart(); stockForm(main, type); $('[data-wh]').focus(); }
    if (el.matches('[data-to]')) { f.to = el.value; if (f.to === f.wh) { f.wh = myWhs().find(w => w !== f.to) ?? f.wh; restart(); } stockForm(main, type); $('[data-to]').focus(); }
    if (l && el.matches('[data-from]')) { l.from = el.value; if ('qty' in l) l.qty = 0; if ('count' in l) { l.count = null; l.w = l.from.startsWith('new:') ? Number(l.from.slice(4)) : 0; } draw(); ul.children[f.lines.indexOf(l)].querySelector('[data-from]').focus(); }
    if (l && el.matches('[data-size]')) { l.size = Number(el.value); sync(); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) { e.preventDefault(); if (e.target.closest('[data-lines]')) picker.focus(); } };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), stop = (text, el) => { $('[data-msg]').textContent = text; el?.focus(); };
    if (!f.lines.length) return stop('دست‌کم یک کالا انتخاب کنید.', $('[data-search]'));
    if (type === 'move' && f.to === f.wh) return stop('انبار مبدأ و مقصد باید فرق کند.', $('[data-to]'));
    const i = w.findIndex(x => x.bad || (!x.line && !x.same));
    if (i >= 0) return stop(`${bySlug[f.lines[i].slug].name}: ${w[i].bad || 'عددها را کامل کنید.'}`, ul.children[i].querySelector(f.lines[i].qty > 0 ? '[data-made],[data-qty]' : '[data-qty],[data-count]'));
    const lines = w.map(x => x.line).filter(Boolean);
    if (!lines.length) return stop('شمارش با دفتر برابر است و چیزی برای اصلاح نیست.');
    if (type === 'fix' && f.reason === 'other' && !f.note.trim()) return stop('دلیل را در توضیح بنویسید.', $('[data-note]'));
    const doc = record({ type, wh: f.wh, at: Date.now(), note: f.note.trim(), ...job.doc(f), lines });
    if (!doc) return stop('موجودی همین الان تغییر کرد. دوباره بررسی کنید.');
    delete kept[type]; toast(job.done); location.hash = `#/${doc.id}`;
  };
}
