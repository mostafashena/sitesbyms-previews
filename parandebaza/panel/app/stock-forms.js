// The three jobs inside the warehouses: transfer, correction after counting, and turning bags into packs.
// They share one form; each says which fields a product has and what its line becomes.
import { bySlug, warehouses, whIds, myWhs, stockNow, freeNow, record } from './data.js';
import { cellOf, gramsOf, countOf, unit, weightOf, plausible, isBag, BAG_FROM, LOOSE } from './core.js';
import { goodsPicker, packsOn } from './goods.js';
import { signed } from './lists.js';
import { seg, select, whSelect, amount, typed, typedInt, kilo, weight, num, fa, packName, contents, changes, esc, toast, section, field, result, goodRow, goodsCard, formPage, groups, groupKey, reasons } from './ui.js';

const small = p => p.packs.filter(k => k.on && k.g < BAG_FROM).sort((a, b) => b.g - a.g).map(k => k.g);
/** The stock group for a chosen pack, or the largest one. */
const groupFor = (cell, size) => { const list = groups(cell); return size === LOOSE ? cell.loose ? 'loose' : list[0]?.[0] ?? '' : (list.find(g => g[2]?.size === size) ?? list[0])?.[0] ?? ''; };
const unitIn = (cell, key) => cell.units.find(u => groupKey(u) === key) ?? unit(Number(key), 0);
const inGroup = (cell, key) => key === 'loose' ? cell.loose : unitIn(cell, key).n;
const takenBy = (lines, l) => lines.filter(x => x !== l && x.slug === l.slug && x.from === l.from).reduce((s, x) => s + (x.qty || 0), 0);
const bagLine = l => l.from !== 'loose' && isBag(Number(l.from));
/** Weight of the bags of a line: what was typed, or the average of the stock when nobody weighed them. */
const bagsWeigh = (f, l) => l.g ?? (l.qty > 0 ? weightOf(unitIn(freeNow(f.wh, l.slug), l.from), l.qty) : 0);
const split = (f, l) => l.from === 'loose' ? { units: [], loose: Math.round(l.qty * 1000) } : { units: [bagLine(l) ? unit(Number(l.from), l.qty, bagsWeigh(f, l)) : unit(Number(l.from), l.qty)], loose: 0 };
const fine = l => l.qty > 0 && (l.from === 'loose' || Number.isInteger(l.qty));
/** The "from" fields that a transfer and a repacking share. Bags can be weighed; until then their average weight is used. */
const fromFields = (l, cell, word) => field(word, select('data-from', groups(cell).map(([k, t]) => [k, t]), l.from)) + field(l.from === 'loose' ? 'وزن' : 'تعداد', amount('data-qty', l.qty, l.from === 'loose' ? `از ${kilo(cell.loose)}` : `از ${num(inGroup(cell, l.from))}`, 'تعداد یا وزن')) + (l.from && bagLine(l) ? field('وزن کل', amount('data-g', (l.g ?? 0) / 1000, 'کیلو', 'وزن کل کیسه‌ها به کیلو')) : '');
const fromBad = (f, l) => {
  const c = freeNow(f.wh, l.slug);
  return !l.from ? `${bySlug[l.slug].name} در ${warehouses[f.wh]} موجود نیست.` : Number.isNaN(l.qty) || (l.qty > 0 && !fine(l)) || Number.isNaN(l.g) ? 'عدد را درست بنویسید.' : (l.from === 'loose' ? Math.round((l.qty + takenBy(f.lines, l)) * 1000) : l.qty + takenBy(f.lines, l)) > inGroup(c, l.from) ? 'بیشتر از موجودی در دسترس است.'
    : l.qty > 0 && bagLine(l) && !plausible(Number(l.from), l.qty, bagsWeigh(f, l)) ? 'وزن با تعداد کیسه‌ها جور نیست.' : '';
};

const jobs = {
  move: {
    title: 'جابه‌جایی تازه', back: ['moves', 'جابه‌جایی'], save: 'ثبت خروج بار', done: 'بار از انبار خارج شد و در راه است',
    note: f => `بعد از ثبت، بار «در راه» است. وقتی ${warehouses[f.to]} رسید را تأیید کند، به موجودی آن اضافه می‌شود. اگر کیسه‌ها را وزن نکنید، وزن میانگین انبار حساب می‌شود.`,
    top: f => section('مسیر', `<div class="inputs two">${field('از انبار', whSelect('data-wh', f.wh))}${field('به انبار', select('data-to', whIds.map(w => [w, warehouses[w]]), f.to))}</div>`),
    sum: [['وزن', 'data-g'], ['کیسه و بسته', 'data-n']],
    start: (f, slug, size) => ({ slug, from: groupFor(freeNow(f.wh, slug), size), qty: 0, g: null }),
    fields: (f, l) => fromFields(l, freeNow(f.wh, l.slug), 'بسته‌بندی') + (bagLine(l) ? '' : result('وزن', 'data-w')),
    read: (f, l) => { const bad = fromBad(f, l), x = bad || !l.qty ? { units: [], loose: 0 } : split(f, l), g = gramsOf(x.units, x.loose); return { bad, line: g ? { slug: l.slug, ...x } : null, out: { w: kilo(g) }, g, n: countOf(x.units) }; },
    doc: f => ({ to: f.to, received: null }),
  },
  pack: {
    title: 'تبدیل کیسه به بسته', back: ['packs', 'تبدیل کیسه به بسته'], save: 'ثبت تبدیل', done: 'تبدیل ثبت شد و موجودی به‌روز است', wh: 'در',
    note: () => 'کیسه را باز می‌کنید و بسته کوچک پر می‌کنید. مثلاً یک کیسه ۵۰ کیلویی می‌شود ۹۸ بسته ۵۰۰ گرمی، و باقی‌مانده فله یا ضایعات است. وزن کیسه را اگر ننویسید، میانگین انبار حساب می‌شود.',
    sizes: small, sum: [['باز شده', 'data-g'], ['بسته‌های پر شده', 'data-n'], ['برگشت به فله', 'data-rest'], ['ضایعات', 'data-waste']],
    start: (f, slug, size) => { const c = freeNow(f.wh, slug), bag = groups(c).find(g => !g[2] || g[2].size >= BAG_FROM); return { slug, from: bag?.[0] ?? '', qty: 0, g: null, size: size || small(bySlug[slug])[0], made: 0, waste: 0 }; },
    fields: (f, l) => { const c = freeNow(f.wh, l.slug); return fromFields(l, { units: c.units.filter(u => u.size >= BAG_FROM), loose: c.loose }, 'باز کردن') + field('پر کردن در', select('data-size', small(bySlug[l.slug]).map(g => [g, packName(g)]), l.size)) + field('تعداد پر شده', amount('data-made', l.made, 'بسته', 'تعداد بسته پر شده')) + field('ضایعات', amount('data-waste', l.waste, 'کیلو', 'وزن ضایعات')); },
    read: (f, l) => {
      const no = fromBad(f, l), x = no || !l.qty ? { units: [], loose: 0 } : split(f, l), g = gramsOf(x.units, x.loose), made = (l.made || 0) * (l.size || 0), waste = Math.round((l.waste || 0) * 1000), rest = g - made - waste;
      const bad = no || (!l.size ? 'این محصول بسته کوچک ندارد. اول در صفحه محصول اضافه کنید.' : Number.isNaN(l.made) || Number.isNaN(l.waste) ? 'عدد را درست بنویسید.' : g && l.made && rest < 0 ? `بسته‌ها و ضایعات ${weight(-rest)} بیشتر از کالای باز شده است.` : '');
      return { bad, line: !bad && g && l.made > 0 ? { slug: l.slug, ...x, made: [unit(l.size, l.made)], madeLoose: rest, waste } : null, g, n: l.made || 0, rest: Math.max(0, rest), waste, text: g && l.made > 0 && !bad ? `${contents(x.units, x.loose)} ← ${contents([unit(l.size, l.made)])}${rest ? `، ${weight(rest)} فله` : ''}${waste ? `، ${weight(waste)} ضایعات` : ''}` : '' };
    },
    doc: () => ({}),
  },
  fix: {
    title: 'اصلاح تازه', back: ['fixes', 'اصلاح موجودی'], save: 'ثبت اصلاح', done: 'اصلاح ثبت شد و موجودی به‌روز است', wh: 'در',
    note: () => 'عددی را که واقعاً شمرده‌اید بنویسید. برای کیسه‌ها، تعداد و وزن کل را می‌نویسید. کالای فروخته‌شده‌ای که هنوز نرفته را هم بشمارید.',
    sum: [['اختلاف', 'data-diff']],
    start: (f, slug, size) => ({ slug, from: size === LOOSE ? 'loose' : String(size), count: null, g: null }),
    fields: (f, l) => {
      const c = cellOf(stockNow(), f.wh, l.slug), sizes = [...new Set([...bySlug[l.slug].packs.map(k => k.g), ...c.units.map(u => u.size)])].sort((a, b) => b - a);
      return field('بسته‌بندی', select('data-from', [...sizes.map(g => [String(g), packName(g)]), ['loose', 'فله']], l.from)) + result('در دفتر', 'data-book') + field('شمارش واقعی', amount('data-count', l.count, l.from === 'loose' ? 'کیلو' : 'عدد', 'شمارش واقعی')) + (bagLine(l) ? field('وزن کل واقعی', amount('data-g', (l.g ?? 0) / 1000, 'کیلو', 'وزن کل واقعی به کیلو')) : '') + result('اختلاف وزن', 'data-change');
    },
    read: (f, l) => {
      const c = cellOf(stockNow(), f.wh, l.slug), free = freeNow(f.wh, l.slug), loose = l.from === 'loose', size = Number(l.from) || 0, was = loose ? null : unitIn(c, l.from), bag = bagLine(l);
      const text = { book: loose ? kilo(c.loose) : bag ? `${num(was.n)}، ${kilo(was.g)}` : num(was.n), change: '' }, no = bad => ({ out: text, bad, line: null, g: 0 });
      if (l.count === null) return no(l.g ? 'تعداد کیسه‌ها را هم بنویسید.' : '');
      const count = loose ? Math.round(l.count * 1000) : l.count;
      if (!(count >= 0) || !Number.isInteger(count) || Number.isNaN(l.g)) return no('عدد را درست بنویسید.');
      if (f.lines.some(x => x !== l && x.slug === l.slug && x.from === l.from)) return no('این بسته‌بندی دو بار آمده است.');
      // Bags that were counted but not weighed: the missing or extra ones are taken at the average weight.
      const by = count - (loose ? c.loose : was.n), real = !bag ? count * size : !count ? 0 : l.g ?? (by ? was.g + Math.sign(by) * weightOf(was, Math.abs(by)) : was.g);
      if (bag && count && !plausible(size, count, real)) return no(l.g === null ? 'وزن کل را هم بنویسید.' : 'وزن با تعداد کیسه‌ها جور نیست.');
      const g = loose ? by : real - was.g, line = by || g ? { slug: l.slug, units: loose ? [] : [unit(size, by, g)], loose: loose ? by : 0 } : null;
      return { out: { ...text, change: g ? signed(g) : 'ندارد' }, bad: by < 0 && -by > inGroup(free, l.from) ? 'بخشی از این کالا فروخته شده یا در سبد خرید است. اول سفارش را لغو یا ارسال کنید.' : '', line, g, same: !line, text: line && !loose ? changes(line.units) : '' };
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
    w.forEach((x, i) => { const li = ul.children[i], p = li.querySelector('[data-plan]'); for (const k in x.out) { const o = li.querySelector(`output[data-${k}]`); if (o) o.textContent = x.out[k]; } const g = li.querySelector('[data-g]'), l = f.lines[i]; if (g) g.placeholder = l.qty > 0 ? num(bagsWeigh(f, { ...l, g: null }) / 1000) : '۰'; p.textContent = x.bad || x.text || ''; p.classList.toggle('bad', !!x.bad); });
    const all = k => w.reduce((s, x) => s + (x[k] || 0), 0), put = (a, t) => { const el = $(`.bill [data-${a}]`); if (el) el.textContent = t; };
    put('g', kilo(all('g'))); put('n', num(all('n'))); put('rest', kilo(all('rest'))); put('waste', kilo(all('waste'))); put('diff', signed(all('g')));
    return w;
  };
  const draw = () => { ul.innerHTML = f.lines.map((l, i) => goodRow(i, l.slug, { sub: `${fa(esc(bySlug[l.slug].code))}، در دسترس ${kilo(gramsOf(freeNow(f.wh, l.slug).units, freeNow(f.wh, l.slug).loose))}`, fields: job.fields(f, l) })).join(''); sync(); };
  const picker = goodsPicker($('[data-find]'), { wh: () => f.wh, sizes: job.sizes, onPick: (slug, size) => { f.lines.push(job.start(f, slug, size)); clear(); draw(); ul.lastElementChild.querySelector('[data-qty],[data-count]').focus(); } });
  draw();
  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  const restart = () => { f.lines = f.lines.map(l => job.start(f, l.slug, l.size ?? (Number(l.from) || LOOSE))); };
  main.onclick = e => { const l = lineOf(e.target); if (l && e.target.closest('[data-del]')) { f.lines.splice(f.lines.indexOf(l), 1); clear(); draw(); } };
  main.oninput = e => {
    const el = e.target, l = lineOf(el); clear();
    if (el.matches('[data-note]')) { f.note = el.value; return; }
    if (!l) return;
    if (el.matches('[data-qty]')) l.qty = typed(el); else if (el.matches('[data-made]')) l.made = typedInt(el); else if (el.matches('[data-waste]')) l.waste = typed(el);
    else if (el.matches('[data-g]')) l.g = el.value.trim() === '' ? null : Math.round(typed(el) * 1000); else if (el.matches('[data-count]')) l.count = el.value.trim() === '' ? null : typed(el); else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target, l = lineOf(el); clear();
    if (el.name === 'reason') f.reason = el.value;
    if (el.matches('[data-wh]')) { const old = f.wh; f.wh = el.value; if (f.to === f.wh) f.to = old; restart(); stockForm(main, type); $('[data-wh]').focus(); }
    if (el.matches('[data-to]')) { f.to = el.value; if (f.to === f.wh) { f.wh = myWhs().find(w => w !== f.to) ?? f.wh; restart(); } stockForm(main, type); $('[data-to]').focus(); }
    if (l && el.matches('[data-from]')) { l.from = el.value; l.g = null; if ('qty' in l) l.qty = 0; else l.count = null; draw(); ul.children[f.lines.indexOf(l)].querySelector('[data-from]').focus(); }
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
