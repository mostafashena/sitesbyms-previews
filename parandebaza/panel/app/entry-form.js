// Entry of goods. It is a draft until it is confirmed; confirming adds the stock, moves the cost price and sets the selling prices.
// A user who may not see purchase prices records the goods and leaves the draft for someone who may.
import { bySlug, docs, record, personById, draftById, docById, saveDraft, dropDraftDoc, setPrices, costsNow, can, myWhs } from './data.js';
import { BAG_FROM } from './core.js';
import { buyLine, costAfter, lastBuy } from './buying-core.js';
import { priceFields, syncPrices, readPrice, pricesOk } from './prices.js';
import { personCard, personProblem, keepPerson, againNote } from './people.js';
import { goodsPicker, packsOn } from './goods.js';
import { ic, select, amount, typed, typedInt, dateField, dayStart, DAY, kilo, money, num, fa, pic, packName, esc, toast, ask, empty, ago, section, field, result, goodRow, goodsCard, formPage } from './ui.js';

let open = null; // { key, f }: the form being filled, kept while the panel is open
export const dropEntry = () => { open = null; };
const fresh = () => ({ type: 'in', wh: myWhs()[0], day: dayStart(Date.now()), person: null, theirNo: '', freight: 0, unload: 0, note: '', lines: [], prices: {} });

/** The goods of an old purchase. Prices are typed anew, and light bags of the old load say nothing about the new one. */
const linesOf = d => d.lines.filter(l => bySlug[l.slug]?.active).map(l => ({ slug: l.slug, size: l.size, n: l.size ? l.n : 0, g: l.size ? 0 : l.g, per: l.per ?? 'kg', price: 0, odd: [] }));
/** Starts an entry for products that run low; the supplier is filled in when all of them last came from the same one. */
export function startEntry(slugs) {
  const from = [...new Set(slugs.map(s => lastBuy(docs(), s)?.d.supplier))], one = from.length === 1 && from[0] && personById('suppliers', from[0]);
  open = { key: 'new', f: { ...fresh(), person: one ? { ...one } : null, lines: slugs.map(slug => ({ slug, size: packsOn(bySlug[slug])[0], n: 0, g: 0, per: 'kg', price: 0, odd: [] })) } };
}
/** Starts a new entry from an old purchase: same supplier and goods. Prices are always typed anew. */
export function copyEntry(d) {
  open = { key: 'new', f: { ...fresh(), wh: myWhs().includes(d.wh) ? d.wh : myWhs()[0], person: { ...personById('suppliers', d.supplier) }, lines: linesOf(d) } };
}

export function entryForm(main, key) {
  if (key !== 'new' && !draftById(key)) { main.innerHTML = empty('این پیش‌نویس پیدا نشد', 'شاید تأیید یا حذف شده باشد.'); return; }
  if (open?.key !== key) open = { key, f: key === 'new' ? fresh() : structuredClone(draftById(key)) };
  const f = open.f, now = costsNow(), priced = can('cost'), sells = priced && can('products');
  // A product may have been switched off or removed since the draft was saved.
  f.lines = f.lines.filter(l => bySlug[l.slug]);

  main.innerHTML = formPage({ back: ['in', 'ورود کالا'], title: `ثبت فاکتور خرید${key === 'new' ? '' : ' <em class="chip later">پیش‌نویس</em>'}`,
    cards: section('تأمین‌کننده', '<div data-person></div><div data-again-box></div>') + goodsCard('ورود به', f.wh)
      + (sells ? section('قیمت فروش', '<p class="hint">قیمت تمام‌شده، میانگین بار قبلی و این بار است. قیمت فروش را خودتان تعیین می‌کنید و با تأیید ورود عوض می‌شود.</p><div data-prices></div>', '', 'sells') : ''),
    sum: [['وزن واقعی', 'data-grams'], ...(priced ? [['کالا', 'data-goods']] : [])],
    extra: `<div class="inputs one"><div class="f"><span>تاریخ</span><div class="date" data-date></div></div>${field('شماره فاکتور فروشنده', `<input data-their value="${esc(f.theirNo)}" autocomplete="off" dir="ltr">`)}${priced ? field('کرایه', amount('data-freight', f.freight, 'تومان', 'کرایه')) + field('تخلیه', amount('data-unload', f.unload, 'تومان', 'هزینه تخلیه')) : ''}${field('توضیح', `<input data-note value="${esc(f.note)}" autocomplete="off">`)}</div>${priced ? '<p class="hint" data-extra></p><div class="pay"><span>مبلغ نهایی</span><strong data-total></strong></div>' : '<p class="hint">ورود بعد از تکمیل قیمت خرید تأیید می‌شود.</p>'}`,
    save: priced ? 'تأیید ورود' : 'ذخیره برای تکمیل قیمت', after: (priced ? '<button class="btn soft wide" type="button" data-save>ذخیره پیش‌نویس</button>' : '') + (key === 'new' ? '' : `<button class="btn soft bad wide" type="button" data-remove>${ic('trash-2')}حذف پیش‌نویس</button>`) });
  const $ = s => main.querySelector(s), ul = $('[data-lines]'), clear = () => { $('[data-msg]').textContent = ''; };
  dateField($('[data-date]'), f.day, v => { f.day = v; });

  const work = () => {
    const lines = f.lines.map(l => { const r = buyLine(l); return { slug: l.slug, ...(r ?? { units: [], loose: 0, g: 0, total: 0, perKg: 0 }), ok: !!r && r.total > 0 }; });
    const grams = lines.reduce((s, l) => s + l.g, 0), goods = lines.reduce((s, l) => s + l.total, 0), add = (f.freight || 0) + (f.unload || 0);
    return { lines, grams, goods, add, extra: grams ? add / grams * 1000 : 0, total: goods + add };
  };
  const slugs = () => [...new Set(f.lines.map(l => l.slug))];
  const offer = () => againNote($('[data-again-box]'), 'suppliers', f.person, !f.lines.length);
  const drawLines = () => {
    offer();
    ul.innerHTML = f.lines.map((l, i) => {
      const one = l.size >= BAG_FROM ? 'کیسه' : 'بسته';
      return goodRow(i, l.slug, {
        fields: field('بسته‌بندی', select('data-size', [...new Set([...packsOn(bySlug[l.slug]), l.size])].map(g => [g, g ? packName(g) : 'فله']), l.size)) + field(l.size ? 'تعداد' : 'وزن', amount('data-qty', l.size ? l.n : l.g / 1000, l.size ? one : 'کیلو', l.size ? 'تعداد' : 'وزن به کیلو'))
          + (priced ? field('قیمت خرید', amount('data-price', l.price, 'تومان', 'قیمت خرید')) + field('قیمت برای', select('data-per', [['kg', 'هر کیلو'], ...(l.size ? [['unit', `هر ${one}`]] : [])], l.per)) + result('مبلغ', 'data-sum') : ''),
        foot: l.odd.map((o, k) => `<div class="odd" data-k="${k}">${amount('data-on', o.n, one, 'تعداد با وزن متفاوت')}<span>با وزن</span>${amount('data-ow', o.w / 1000, 'کیلو', 'وزن واقعی')}<button type="button" class="icon" data-odd-del aria-label="حذف وزن متفاوت">${ic('x')}</button></div>`).join('') + (l.size ? `<button type="button" class="link" data-odd-add>${ic('scale')}بعضی وزن دیگری دارند</button>` : '') });
    }).join('');
    if (sells) {
      for (const s of Object.keys(f.prices)) if (!slugs().includes(s)) delete f.prices[s];
      $('.sells').hidden = !f.lines.length;
      $('[data-prices]').innerHTML = slugs().map(s => `<article data-slug="${s}"><header>${pic(s)}<div><b>${esc(bySlug[s].name)}</b><small data-cost></small></div></header>${priceFields(bySlug[s], f.prices[s] ??= {})}</article>`).join('');
    }
    sync();
  };
  const sync = () => {
    const w = work();
    w.lines.forEach((x, i) => {
      const li = ul.children[i], l = f.lines[i], last = priced && (lastBuy(docs(), l.slug, f.person?.id) ?? lastBuy(docs(), l.slug)), any = l.size ? l.n : l.g, plan = li.querySelector('[data-plan]');
      li.querySelector('[data-sub]').textContent = !priced ? fa(bySlug[l.slug].code) : last ? `آخرین خرید: هر کیلو ${num(Math.round(last.l.perKg))} تومان، ${ago(last.d.at)}` : 'خرید اول';
      if (priced) li.querySelector('[data-sum]').textContent = num(x.total);
      const many = l.size && l.odd.reduce((s, o) => s + (o.n || 0), 0) > l.n;
      plan.textContent = !any ? '' : !x.g ? many ? 'تعداد وزن‌های متفاوت از کل بیشتر است.' : 'تعداد و وزن را با عدد درست بنویسید.'
        : `وزن واقعی ${kilo(x.g)}${x.total && l.size ? l.per === 'unit' ? `، هر کیلو ${num(Math.round(x.perKg))} تومان` : `، هر ${l.size >= BAG_FROM ? 'کیسه' : 'بسته'} ${num(Math.round(x.perKg * l.size / 1000))} تومان` : ''}`;
      plan.classList.toggle('bad', !!any && !x.g);
    });
    if (sells) for (const box of $('[data-prices]').children) {
      const s = box.dataset.slug, before = now[s]?.perKg ?? 0, after = w.lines.some(x => x.slug === s && x.total) ? costAfter(now, w.lines.filter(x => x.total), w.extra, s) : 0;
      box.querySelector('[data-cost]').innerHTML = after ? `تمام‌شده هر کیلو <strong>${num(Math.round(after))}</strong> تومان${before ? `، قبل از این بار ${num(Math.round(before))}` : ''}` : 'با وارد کردن قیمت خرید حساب می‌شود';
      syncPrices(box, bySlug[s], f.prices[s], after || before);
    }
    $('[data-grams]').textContent = w.grams ? kilo(w.grams) : '۰';
    if (priced) { $('[data-goods]').textContent = num(w.goods); $('[data-total]').innerHTML = money(w.total); $('[data-extra]').textContent = w.extra ? `کرایه و تخلیه به هر کیلو ${num(Math.round(w.extra))} تومان اضافه می‌کند.` : ''; }
    return w;
  };
  const picker = goodsPicker($('[data-find]'), { wh: () => f.wh, onPick: (slug, size) => { f.lines.push({ slug, size, n: 0, g: 0, per: 'kg', price: 0, odd: [] }); clear(); drawLines(); ul.lastElementChild.querySelector('[data-qty]').focus(); } });
  personCard($('[data-person]'), 'suppliers', f, { onChange: () => { clear(); offer(); sync(); } });
  drawLines();

  const lineOf = el => f.lines[el.closest('[data-i]')?.dataset.i];
  const keepDraft = text => { saveDraft(f); open = null; toast(text); location.hash = '#/in'; };
  main.onclick = async e => {
    const hit = s => e.target.closest(s);
    if (hit('[data-again]')) { f.lines = linesOf(docById(hit('[data-again]').dataset.again)); clear(); drawLines(); return; }
    if (hit('[data-save]')) { if (!f.lines.length && !f.person) { $('[data-msg]').textContent = 'هنوز چیزی برای ذخیره نیست.'; return; } return keepDraft('پیش‌نویس ذخیره شد. موجودی هنوز تغییر نکرده است.'); }
    if (hit('[data-remove]')) { if (await ask('پیش‌نویس حذف شود؟', 'این پیش‌نویس روی موجودی اثری نداشته است.', 'حذف پیش‌نویس')) { dropDraftDoc(key); open = null; toast('پیش‌نویس حذف شد'); location.hash = '#/in'; } return; }
    const l = lineOf(e.target); if (!l) return;
    const i = f.lines.indexOf(l);
    if (hit('[data-del]')) { f.lines.splice(i, 1); clear(); drawLines(); }
    if (hit('[data-odd-add]')) { l.odd.push({ n: 1, w: l.size >= BAG_FROM ? l.size - 1000 : l.size }); drawLines(); [...ul.children[i].querySelectorAll('[data-on]')].at(-1).focus(); }
    if (hit('[data-odd-del]')) { l.odd.splice(hit('[data-k]').dataset.k, 1); drawLines(); ul.children[i].querySelector('[data-odd-add]').focus(); }
  };
  main.oninput = e => {
    const el = e.target, l = lineOf(el), odd = l?.odd[el.closest('[data-k]')?.dataset.k]; clear();
    if (el.matches('[data-their]')) f.theirNo = el.value.trim(); else if (el.matches('[data-note]')) f.note = el.value;
    else if (el.matches('[data-freight]')) f.freight = typedInt(el); else if (el.matches('[data-unload]')) f.unload = typedInt(el);
    else if (el.matches('[data-sell]')) { const s = el.closest('[data-slug]').dataset.slug; readPrice(el, bySlug[s], f.prices[s]); }
    else if (l && el.matches('[data-qty]')) { if (l.size) l.n = typedInt(el); else l.g = Math.round(typed(el) * 1000); }
    else if (l && el.matches('[data-price]')) l.price = typed(el); else if (odd && el.matches('[data-on]')) odd.n = typedInt(el); else if (odd && el.matches('[data-ow]')) odd.w = Math.round(typed(el) * 1000); else return;
    sync();
  };
  main.onchange = e => {
    const el = e.target, l = lineOf(el), back = s => ul.children[f.lines.indexOf(l)].querySelector(s).focus();
    if (el.matches('[data-wh]')) { f.wh = el.value; picker.draw(); }
    if (l && el.matches('[data-size]')) { const was = l.size; l.size = Number(el.value); l.odd = []; if (!was !== !l.size) { l.n = 0; l.g = 0; } if (l.per === 'unit') { l.per = 'kg'; l.price = 0; } drawLines(); back('[data-size]'); }
    if (l && el.matches('[data-per]')) { l.per = el.value; sync(); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input:not([type=radio])')) { e.preventDefault(); if (e.target.closest('[data-lines]')) picker.focus(); } };
  main.onsubmit = async e => {
    e.preventDefault();
    const w = sync(), stop = (text, el) => { $('[data-msg]').textContent = text; el?.focus(); };
    const who = personProblem('suppliers', f.person); if (who) return stop(who, $('[data-person] input'));
    if (!f.lines.length) return stop('دست‌کم یک کالا اضافه کنید.', $('[data-search]'));
    const bad = w.lines.findIndex(x => priced ? !x.ok : !x.g);
    if (bad >= 0) return stop(`${w.lines[bad].g ? 'قیمت خرید' : 'تعداد یا وزن'} ${bySlug[f.lines[bad].slug].name} را بنویسید.`, ul.children[bad].querySelector(w.lines[bad].g ? '[data-price]' : '[data-qty]'));
    if (!priced) return keepDraft('ذخیره شد. بعد از تکمیل قیمت و تأیید، به موجودی اضافه می‌شود.');
    if (Number.isNaN(f.freight) || Number.isNaN(f.unload)) return stop('کرایه و تخلیه را با عدد بنویسید.', $(Number.isNaN(f.freight) ? '[data-freight]' : '[data-unload]'));
    const wrong = sells && slugs().find(s => !pricesOk(f.prices[s]));
    if (wrong) return stop(`قیمت فروش ${bySlug[wrong].name} درست نیست.`, main.querySelector(`[data-slug="${wrong}"] .wrong input`) ?? main.querySelector(`[data-slug="${wrong}"] input`));
    if (f.theirNo && f.person.id && docs().some(d => d.type === 'in' && d.supplier === f.person.id && d.theirNo === f.theirNo) && !await ask('این فاکتور دوباره ثبت می‌شود؟', `فاکتوری با شماره ${fa(esc(f.theirNo))} از همین تأمین‌کننده قبلاً ثبت شده است.`, 'بله، ثبت شود')) return;
    if (!await ask('ورود تأیید شود؟', `${kilo(w.grams)} به موجودی در دسترس اضافه می‌شود. بعد از تأیید، فاکتور ویرایش نمی‌شود و تغییرش با اصلاح یا مرجوعی است.`, 'تأیید ورود')) return;
    const s = keepPerson('suppliers', f.person); f.person = { ...s };
    const doc = record({ type: 'in', wh: f.wh, supplier: s.id, party: s.name, theirNo: f.theirNo, freight: f.freight, unload: f.unload, note: f.note.trim(), at: f.day === dayStart(Date.now()) ? Date.now() : f.day + DAY / 2,
      lines: f.lines.map((l, i) => { const { ok, ...x } = w.lines[i]; return { size: l.size, n: l.size ? l.n : undefined, per: l.size ? l.per : 'kg', price: l.price, ...x }; }) });
    if (!doc) return stop('ثبت نشد. دوباره تلاش کنید.');
    const changed = Object.fromEntries(Object.entries(f.prices).filter(([, v]) => Object.keys(v).length));
    if (Object.keys(changed).length) setPrices(changed);
    if (f.id) dropDraftDoc(f.id);
    open = null; toast('ورود تأیید شد و موجودی به‌روز است'); location.hash = `#/${doc.id}`;
  };
}
