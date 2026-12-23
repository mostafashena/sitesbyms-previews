// Entry of goods. It is a draft until it is confirmed; confirming adds the stock, moves the cost price and sets the selling prices.
import { bySlug, docs, record, personById, draftById, saveDraft, dropDraftDoc, setPrices, costsNow } from './data.js';
import { LOOSE, BAG_FROM } from './core.js';
import { buyLine, costAfter, lastBuy } from './buying-core.js';
import { priceFields, syncPrices, readPrice, pricesOk } from './prices.js';
import { choosePerson } from './people.js';
import { ic, whSelect, select, amount, typed, typedInt, dateField, dayStart, DAY, kilo, money, num, fa, pic, packName, esc, choose, toast, ask, empty, ago } from './ui.js';

let open = null; // { key, f }: the form being filled, kept while the panel is open
const fresh = () => ({ type: 'in', wh: 'main', day: dayStart(Date.now()), supplier: null, theirNo: '', freight: 0, unload: 0, note: '', lines: [], prices: {} });

/** Starts a new entry from an old purchase: same supplier, goods and prices. */
export function copyEntry(d) {
  open = { key: 'new', f: { ...fresh(), wh: d.wh, supplier: d.supplier, freight: d.freight, unload: d.unload,
    lines: d.lines.map(l => ({ slug: l.slug, size: l.size, n: l.n ?? 0, g: l.size ? 0 : l.g, per: l.per ?? 'kg', price: l.price ?? Math.round(l.perKg), odd: l.units.filter(u => u.w !== u.size).map(u => ({ n: u.n, w: u.w })) })) } };
}

export function entryForm(main, key) {
  if (key !== 'new' && !draftById(key)) { main.innerHTML = empty('این پیش‌نویس پیدا نشد', 'شاید تأیید یا حذف شده باشد.'); return; }
  if (open?.key !== key) open = { key, f: key === 'new' ? fresh() : structuredClone(draftById(key)) };
  const f = open.f, now = costsNow();
  // A product may have been switched off or removed since the draft was saved.
  f.lines = f.lines.filter(l => bySlug[l.slug]);

  main.innerHTML = `<form class="entry in" novalidate><div class="head"><div><a class="back" href="#/in">${ic('chevron-right')}ورود کالا</a><h1>فاکتور خرید${key === 'new' ? '' : ' <span class="chip later">پیش‌نویس</span>'}</h1></div></div>
    <div class="cols"><div>
      <section class="card fields four"><div class="f">تأمین‌کننده<button type="button" class="field-btn" data-supplier></button></div>
        <label class="f">شماره فاکتور فروشنده<input data-their value="${esc(f.theirNo)}" autocomplete="off" dir="ltr"></label>
        <label class="f">ورود به${whSelect('data-wh', f.wh)}</label><div class="f">تاریخ<div class="date" data-date></div></div></section>
      <section class="card goods"><ul data-lines></ul><button type="button" class="add" data-add>${ic('plus')}افزودن کالا</button></section>
      <section class="card sells" data-sells hidden><h2>قیمت فروش</h2><p class="hint">قیمت تمام‌شده، میانگین بار قبلی و این بار است. قیمت فروش را خودتان تعیین می‌کنید و با تأیید ورود عوض می‌شود.</p><div data-prices></div></section>
    </div>
    <aside class="card bill"><h2>جمع فاکتور</h2><dl><div><dt>وزن واقعی</dt><dd data-grams></dd></div><div><dt>کالا</dt><dd data-goods></dd></div></dl>
      <label class="f row">کرایه${amount('data-freight', f.freight, 'تومان', 'کرایه')}</label><label class="f row">تخلیه${amount('data-unload', f.unload, 'تومان', 'هزینه تخلیه')}</label>
      <p class="hint" data-extra></p><label class="f">توضیح<textarea data-note rows="2">${esc(f.note)}</textarea></label>
      <div class="pay"><span>مبلغ نهایی</span><strong data-total></strong></div><p class="msg" role="alert" data-msg></p>
      <button class="btn green wide" type="submit">تأیید ورود</button><button class="btn soft wide" type="button" data-save>ذخیره پیش‌نویس</button>${key === 'new' ? '' : `<button class="btn soft bad wide" type="button" data-remove>${ic('trash-2')}حذف پیش‌نویس</button>`}</aside></div></form>`;
  const $ = s => main.querySelector(s), ul = $('[data-lines]');
  dateField($('[data-date]'), f.day, v => { f.day = v; });
  const drawSupplier = () => { const s = personById('suppliers', f.supplier); $('[data-supplier]').innerHTML = `<span${s ? '' : ' class="ph"'}>${s ? esc(s.name) : 'انتخاب'}</span>${ic('chevron-down')}`; };
  drawSupplier();

  const work = () => {
    const lines = f.lines.map(l => { const r = buyLine(l); return { slug: l.slug, ...(r ?? { units: [], loose: 0, g: 0, total: 0, perKg: 0 }), ok: !!r && r.total > 0 }; });
    const grams = lines.reduce((s, l) => s + l.g, 0), goods = lines.reduce((s, l) => s + l.total, 0), add = (f.freight || 0) + (f.unload || 0);
    return { lines, grams, goods, add, extra: grams ? add / grams * 1000 : 0, total: goods + add };
  };
  const slugs = () => [...new Set(f.lines.map(l => l.slug))];

  const drawLines = () => {
    ul.innerHTML = f.lines.map((l, i) => {
      const p = bySlug[l.slug], bag = l.size >= BAG_FROM, one = bag ? 'کیسه' : 'بسته', sizes = [...p.packs].filter(k => k.on || k.g === l.size).sort((a, b) => b.g - a.g).map(k => [k.g, packName(k.g)]);
      return `<li data-i="${i}">${pic(l.slug)}<div class="what"><b>${esc(p.name)}</b><small data-last></small></div>
        <div class="f">${l.size ? 'تعداد' : 'وزن'}<span class="qty">${amount('data-qty', l.size ? l.n : l.g / 1000, '', l.size ? 'تعداد' : 'وزن به کیلو')}${select('data-size aria-label="بسته‌بندی"', [...sizes, [LOOSE, 'کیلو (فله)']], l.size)}</span></div>
        <div class="f">قیمت خرید<span class="cost">${amount('data-price', l.price, '', 'قیمت خرید')}${l.size ? select('data-per aria-label="واحد قیمت"', [['kg', 'هر کیلو'], ['unit', `هر ${one}`]], l.per) : '<span class="fixed">هر کیلو</span>'}</span></div>
        <div class="f sum">مبلغ<output data-sum></output></div><button type="button" class="icon" data-del aria-label="حذف ${esc(p.name)}">${ic('trash-2')}</button>
        <div class="plan"><p data-plan></p>${l.odd.map((o, k) => `<div class="odd" data-k="${k}">${amount('data-on', o.n, one, 'تعداد با وزن متفاوت')}<span>با وزن</span>${amount('data-ow', o.w / 1000, 'کیلو', 'وزن واقعی')}<button type="button" class="icon" data-odd-del aria-label="حذف وزن متفاوت">${ic('x')}</button></div>`).join('')}${l.size ? `<button type="button" class="link" data-odd-add>${ic('scale')}بعضی وزن دیگری دارند</button>` : ''}</div></li>`; }).join('');
    ul.hidden = !f.lines.length;
    for (const s of Object.keys(f.prices)) if (!slugs().includes(s)) delete f.prices[s];
    $('[data-sells]').hidden = !f.lines.length;
    $('[data-prices]').innerHTML = slugs().map(s => `<article data-slug="${s}"><header>${pic(s)}<div><b>${esc(bySlug[s].name)}</b><small data-cost></small></div></header>${priceFields(bySlug[s], f.prices[s] ??= {})}</article>`).join('');
    sync();
  };
  const sync = () => {
    const w = work();
    w.lines.forEach((x, i) => {
      const li = ul.children[i], l = f.lines[i], last = lastBuy(docs(), l.slug, f.supplier) ?? lastBuy(docs(), l.slug);
      li.querySelector('[data-last]').textContent = last ? `آخرین خرید ${num(Math.round(last.l.perKg))}، ${ago(last.d.at)}` : 'خرید اول';
      li.querySelector('[data-sum]').innerHTML = num(x.total);
      const plan = li.querySelector('[data-plan]'), typedAny = l.size ? l.n : l.g, tooMany = l.size && l.odd.reduce((s, o) => s + (o.n || 0), 0) > l.n;
      plan.textContent = !typedAny ? '' : !x.g ? tooMany ? 'تعداد وزن‌های متفاوت از کل بیشتر است.' : 'تعداد و وزن را با عدد درست بنویسید.'
        : `وزن واقعی ${kilo(x.g)}${x.total ? l.per === 'unit' && l.size ? `، هر کیلو ${num(Math.round(x.perKg))} تومان` : l.size ? `، هر ${l.size >= BAG_FROM ? 'کیسه' : 'بسته'} ${num(Math.round(x.perKg * l.size / 1000))} تومان` : '' : ''}`;
      plan.classList.toggle('bad', !!typedAny && !x.g);
    });
    for (const box of $('[data-prices]').children) {
      const s = box.dataset.slug, before = now[s]?.perKg ?? 0, after = costAfter(now, w.lines, w.extra, s);
      box.querySelector('[data-cost]').innerHTML = after ? `تمام‌شده هر کیلو <strong>${num(Math.round(after))}</strong> تومان${before && Math.round(before) !== Math.round(after) ? `، قبل از این بار ${num(Math.round(before))}` : ''}` : 'با وارد کردن قیمت خرید حساب می‌شود';
      syncPrices(box, bySlug[s], f.prices[s], after);
    }
    $('[data-grams]').textContent = w.grams ? kilo(w.grams) : '۰'; $('[data-goods]').textContent = num(w.goods); $('[data-total]').innerHTML = money(w.total);
    $('[data-extra]').textContent = w.extra ? `کرایه و تخلیه به هر کیلو ${num(Math.round(w.extra))} تومان اضافه می‌کند.` : '';
    return w;
  };
  drawLines();

  const add = async () => {
    const slug = await choose(null); if (!slug) return $('[data-add]').focus();
    const last = lastBuy(docs(), slug, f.supplier) ?? lastBuy(docs(), slug);
    f.lines.push({ slug, size: Math.max(LOOSE, ...bySlug[slug].packs.filter(k => k.on).map(k => k.g)), n: 0, g: 0, per: 'kg', price: last ? Math.round(last.l.perKg) : 0, odd: [] });
    $('[data-msg]').textContent = ''; drawLines(); ul.lastElementChild.querySelector('[data-qty]').focus();
  };
  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  main.onclick = async e => {
    const hit = s => e.target.closest(s);
    if (hit('[data-add]')) return add();
    if (hit('[data-supplier]')) { const s = await choosePerson('suppliers'); if (s) { f.supplier = s.id; $('[data-msg]').textContent = ''; drawSupplier(); sync(); } return $('[data-supplier]').focus(); }
    if (hit('[data-save]')) { if (!f.lines.length && !f.supplier) { $('[data-msg]').textContent = 'هنوز چیزی برای ذخیره نیست.'; return; } saveDraft(f); open = null; toast('پیش‌نویس ذخیره شد. موجودی هنوز تغییر نکرده است.'); location.hash = '#/in'; return; }
    if (hit('[data-remove]')) { if (await ask('پیش‌نویس حذف شود؟', 'این پیش‌نویس روی موجودی اثری نداشته است.', 'حذف پیش‌نویس')) { dropDraftDoc(key); open = null; toast('پیش‌نویس حذف شد'); location.hash = '#/in'; } return; }
    const l = lineOf(e.target); if (!l) return;
    const i = f.lines.indexOf(l);
    if (hit('[data-del]')) { f.lines.splice(i, 1); drawLines(); $('[data-add]').focus(); }
    if (hit('[data-odd-add]')) { l.odd.push({ n: 1, w: l.size >= BAG_FROM ? l.size - 1000 : l.size }); drawLines(); [...ul.children[i].querySelectorAll('[data-on]')].at(-1).focus(); }
    if (hit('[data-odd-del]')) { l.odd.splice(hit('[data-k]').dataset.k, 1); drawLines(); ul.children[i].querySelector('[data-odd-add]').focus(); }
  };
  main.oninput = e => {
    const el = e.target, l = lineOf(el); $('[data-msg]').textContent = '';
    if (el.matches('[data-their]')) f.theirNo = el.value.trim();
    else if (el.matches('[data-note]')) f.note = el.value;
    else if (el.matches('[data-freight]')) f.freight = typedInt(el);
    else if (el.matches('[data-unload]')) f.unload = typedInt(el);
    else if (el.matches('[data-sell]')) { const s = el.closest('[data-slug]').dataset.slug; readPrice(el, bySlug[s], f.prices[s]); }
    else if (l && el.matches('[data-qty]')) { if (l.size) l.n = typedInt(el); else l.g = Math.round(typed(el) * 1000); }
    else if (l && el.matches('[data-price]')) l.price = typed(el);
    else if (l && el.matches('[data-on]')) l.odd[el.closest('[data-k]').dataset.k].n = typedInt(el);
    else if (l && el.matches('[data-ow]')) l.odd[el.closest('[data-k]').dataset.k].w = Math.round(typed(el) * 1000);
    else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target, l = lineOf(el);
    if (el.matches('[data-wh]')) f.wh = el.value;
    if (el.matches('[data-size]')) { const per = buyLine(l)?.perKg; l.size = Number(el.value); l.odd = []; if (l.per === 'unit') { l.price = per ? Math.round(per) : 0; l.per = 'kg'; } drawLines(); ul.children[f.lines.indexOf(l)].querySelector('[data-size]').focus(); }
    // Switching the unit converts the price that is already there.
    if (el.matches('[data-per]') && el.value !== l.per) { l.price = l.price ? Math.round(el.value === 'unit' ? l.price * l.size / 1000 : l.price / l.size * 1000) : 0; l.per = el.value; drawLines(); ul.children[f.lines.indexOf(l)].querySelector('[data-per]').focus(); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); if (e.target.closest('[data-lines]')) add(); } };
  main.onsubmit = async e => {
    e.preventDefault();
    const w = sync(), stop = (text, el) => { $('[data-msg]').textContent = text; el?.focus(); };
    if (!f.supplier) return stop('تأمین‌کننده را انتخاب کنید.', $('[data-supplier]'));
    if (!f.lines.length) return stop('دست‌کم یک کالا اضافه کنید.', $('[data-add]'));
    const bad = w.lines.findIndex(x => !x.ok);
    if (bad >= 0) return stop(`تعداد، وزن و قیمت خرید ${bySlug[f.lines[bad].slug].name} را کامل کنید.`, ul.children[bad].querySelector(w.lines[bad].g ? '[data-price]' : '[data-qty]'));
    if (Number.isNaN(f.freight) || Number.isNaN(f.unload)) return stop('کرایه و تخلیه را با عدد بنویسید.', $(Number.isNaN(f.freight) ? '[data-freight]' : '[data-unload]'));
    const wrong = slugs().find(s => !pricesOk(f.prices[s]));
    if (wrong) return stop(`قیمت فروش ${bySlug[wrong].name} درست نیست.`, main.querySelector(`[data-slug="${wrong}"] .wrong input`) ?? main.querySelector(`[data-slug="${wrong}"] input`));
    if (f.theirNo && docs().some(d => d.type === 'in' && d.supplier === f.supplier && d.theirNo === f.theirNo) && !await ask('این فاکتور دوباره ثبت می‌شود؟', `فاکتوری با شماره ${fa(esc(f.theirNo))} از همین تأمین‌کننده قبلاً ثبت شده است.`, 'بله، ثبت شود')) return;
    if (!await ask('ورود تأیید شود؟', `${kilo(w.grams)} به موجودی در دسترس اضافه می‌شود. بعد از تأیید، فاکتور ویرایش نمی‌شود و تغییرش با اصلاح یا مرجوعی است.`, 'تأیید ورود')) return;
    const doc = record({ type: 'in', wh: f.wh, supplier: f.supplier, party: personById('suppliers', f.supplier).name, theirNo: f.theirNo, freight: f.freight, unload: f.unload, note: f.note.trim(),
      at: f.day === dayStart(Date.now()) ? Date.now() : f.day + DAY / 2,
      lines: f.lines.map((l, i) => { const { ok, ...x } = w.lines[i]; return { size: l.size, n: l.size ? l.n : undefined, per: l.size ? l.per : 'kg', price: l.price, ...x }; }) });
    if (!doc) return stop('ثبت نشد. دوباره تلاش کنید.');
    const changed = Object.fromEntries(Object.entries(f.prices).filter(([, v]) => Object.keys(v).length));
    if (Object.keys(changed).length) setPrices(changed);
    if (f.id) dropDraftDoc(f.id);
    open = null; toast('ورود تأیید شد و موجودی به‌روز است'); location.hash = `#/${doc.id}`;
  };
}
export const dropEntry = () => { open = null; };
