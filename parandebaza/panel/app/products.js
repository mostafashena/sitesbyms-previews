// Product list and one product: photos, sizes, three stock figures, prices and transactions.
import { products, bySlug, kinds, birds, warehouses, myWhs, whIds, docs, figuresOf, costsNow, shortNow, can } from './data.js';
import { lastBuy } from './buying-core.js';
import { priceRows, marginText, editPrices } from './prices.js';
import { startStock } from './stock-forms.js';
import { onRoad, gramsOf, LOOSE } from './core.js';
import { transactions, kindOf, searchProducts, brandsOf, ofBrand } from './products-core.js';
import { src, fit } from './images.js';
import { copyProduct } from './product-form.js';
import { editNames } from './names.js';
import { startPriceList } from './price-list.js';
import { startBulk, editMins, lastBulk } from './bulk.js';
import { startEntry } from './entry-form.js';
import { ic, seg, select, kilo, weight, num, fa, pic, frame, packName, bigWeight, contents, changes, empty, pager, reasons, ago, time, esc, head, section, table, mainCell, stats, listPage, openRow } from './ui.js';

const code = c => `<bdi class="code">${fa(esc(c))}</bdi>`;
const status = p => !p.active ? '<em class="chip bad">غیرفعال</em>' : p.site ? '<em class="chip cash">در سایت</em>' : '<em class="chip">پنهان از سایت</em>';
export const stocks = { free: ['در دسترس', 'قابل فروش'], out: ['ارسالی', 'فروخته شده، هنوز در انبار'], temp: ['موقت', 'در سبد خرید، ۱۵ دقیقه'] };
export const threeCols = Object.values(stocks).map(([t], i) => [t, i ? 'n' : 'sum']);
export const kindFilter = () => ['kind', 'دسته', [['', 'همه دسته‌ها'], ...Object.entries(kinds).map(([k, n]) => [k, esc(n)])]];
export const birdFilter = () => ['bird', 'مناسب برای', [['', 'برای همه'], ...Object.entries(birds).map(([k, n]) => [k, esc(n)])]];
const under = p => [code(p.code), esc(p.brand), esc(kinds[p.kind])].filter(Boolean).join('، ');
export const productCell = p => mainCell(esc(p.name), under(p), `products/${p.slug}`, pic(p.slug));

const view = {};
let picked = null; // the slugs chosen for a change of many products, or null when nothing is being chosen
/** The brand filter, or nothing while no product has a brand. */
export const brandFilter = () => { const all = brandsOf(products); return all.length ? [['brand', 'برند', [['', 'همه برندها'], ['-', 'بدون برند'], ...all.map(b => [esc(b), esc(b)])]]] : []; };
/** Opens the list on one category, from the dashboard. */
export const showKind = key => { for (const k in view) delete view[k]; view.kind = key; };
export const dropPicked = () => { picked = null; };
export function productList(main) {
  if (!can('products')) picked = null;
  const undo = can('products') && lastBulk();
  const items = v => searchProducts(products.filter(p => (!v.kind || p.kind === v.kind) && (!v.bird || p.birds.includes(v.bird)) && ofBrand(p, v.brand) && (!v.show || v.show === (!p.active ? 'off' : p.site ? 'site' : 'hide'))), v.q, kinds, birds).map(x => x.p);
  const bar = () => { const b = main.querySelector('[data-bar]'); if (!b) return; b.querySelector('b').textContent = picked.size ? `${num(picked.size)} محصول` : 'محصول‌ها را انتخاب کنید'; b.querySelectorAll('[data-do]').forEach(x => { x.disabled = !picked.size; }); };
  const draw = listPage(main, {
    top: undo ? `<div class="notice">${ic('check')}قیمت ${num(undo.count)} محصول عوض شد.<button type="button" class="link" data-undo>${ic('undo-2')}برگرداندن قیمت‌های قبلی</button></div>` : '',
    view, title: 'محصولات', hint: 'نام، برند، کد یا وزن', cols: [['محصول'], ['بسته‌بندی', 'wide'], ...threeCols, ['وضعیت', 'state']],
    acts: (can('products') ? `<a class="btn soft" href="#/products/today">${ic('percent')}قیمت امروز</a>` : '') + `<button type="button" class="btn soft" data-pricelist>${ic('image')}لیست قیمت</button>` + (can('products') ? `<button type="button" class="btn soft" data-names="kinds">${ic('tag')}دسته‌ها</button><button type="button" class="btn soft" data-many aria-pressed="${!!picked}">${ic('list-checks')}انتخاب گروهی</button><a class="btn soft" href="#/products/import">${ic('file-spreadsheet')}ورود از اکسل</a><a class="btn green" href="#/products/new">${ic('plus')}محصول تازه</a>` : ''),
    chips: kindFilter(), selects: [...brandFilter(), birdFilter(), ['show', 'وضعیت', [['', 'همه وضعیت‌ها'], ['site', 'در سایت'], ['hide', 'پنهان از سایت'], ['off', 'غیرفعال']]]],
    items,
    count: all => `${num(all.length)} محصول`,
    row: p => { const f = figuresOf(p.slug, myWhs()).total; return { go: picked ? '' : `products/${p.slug}`, cells: [picked ? `<label class="pickrow"><input type="checkbox" data-pick="${p.slug}"${picked.has(p.slug) ? ' checked' : ''} aria-label="انتخاب ${esc(p.name)}">${mainCell(esc(p.name), under(p), '', pic(p.slug))}</label>` : productCell(p), p.packs.filter(k => k.on).map(k => weight(k.g)).join('، '), ...Object.keys(stocks).map(k => kilo(f[k])), status(p)] }; },
    click: e => {
      const hit = x => e.target.closest(x), names = hit('[data-names]'), todo = hit('[data-do]')?.dataset.do, box = picked && hit('tr')?.querySelector('[data-pick]');
      if (names) editNames(names.dataset.names).then(ok => { if (ok) productList(main); });
      else if (hit('[data-pricelist]') || todo === 'list') { startPriceList(picked?.size ? [...picked] : items(view).filter(p => p.active).map(p => p.slug)); location.hash = '#/products/price-list'; }
      else if (hit('[data-undo]')) { undo.back(); productList(main); }
      else if (hit('[data-many]') || hit('[data-stop]')) { picked = picked ? null : new Set(); productList(main); }
      else if (hit('[data-all]')) { const all = items(view).map(p => p.slug), full = all.every(x => picked.has(x)); for (const x of all) if (full) picked.delete(x); else picked.add(x); draw(); bar(); }
      else if (todo === 'price') { startBulk(picked); location.hash = '#/products/prices'; }
      else if (todo === 'min') editMins([...picked]).then(ok => { if (ok) { picked = null; productList(main); } });
      else if (box) { if (!hit('.pickrow')) box.checked = !box.checked; else if (e.target !== box) return true; if (box.checked) picked.add(box.dataset.pick); else picked.delete(box.dataset.pick); bar(); }
      else return false;
      return true;
    },
  });
  if (picked) { main.insertAdjacentHTML('beforeend', `<div class="manybar" data-bar><b></b><button type="button" class="link" data-all>${ic('list-checks')}انتخاب همه این فهرست</button><span><button type="button" class="btn yellow" data-do="price">${ic('percent')}تغییر قیمت</button><button type="button" class="btn soft" data-do="list">${ic('image')}لیست قیمت</button><button type="button" class="btn soft" data-do="min">${ic('bell')}حداقل موجودی</button></span><button type="button" class="icon" data-stop aria-label="پایان انتخاب">${ic('x')}</button></div>`); bar(); }
}

const names = { in: 'ورود', out: 'خروج', fix: 'اصلاح', back: 'مرجوعی', move: 'جابه‌جایی' };
const icons = { in: 'arrow-down-to-line', out: 'arrow-up-from-line', fix: 'pencil', back: 'undo-2', move: 'arrow-left-right' };
const seen = { slug: '', wh: '', kind: '', page: 0, photo: 0 };

export function productPage(main, slug) {
  const p = bySlug[slug], mine = myWhs(), all = mine.length === whIds.length;
  if (!p) { main.innerHTML = empty('این محصول پیدا نشد'); return; }
  if (seen.slug !== slug) Object.assign(seen, { slug, wh: '', kind: '', page: 0, photo: 0 });
  if (!all && !mine.includes(seen.wh)) [seen.wh] = mine;
  main.innerHTML = `${head({ back: ['products', 'محصولات'], title: esc(p.name), sub: `کد ${code(p.code)}`, acts: `${can('stock') ? `<button type="button" class="btn soft" data-start="move">${ic('arrow-left-right')}جابه‌جایی</button><button type="button" class="btn soft" data-start="fix">${ic('clipboard-check')}اصلاح موجودی</button>` : ''}${can('products') ? `<button type="button" class="btn soft" data-copy>${ic('copy')}ثبت مشابه</button><a class="btn green" href="#/products/${slug}/edit">${ic('pencil')}ویرایش</a>` : ''}` })}
    <section class="card about"><div class="show"><div class="stagepic" data-stage></div>${p.gallery.length > 1 ? `<div class="thumbs">${p.gallery.map((r, i) => `<button type="button" data-photo="${i}" aria-label="عکس ${fa(i + 1)}">${frame(r, p.tone)}</button>`).join('')}</div>` : ''}</div>
      <div class="says"><div class="tags">${status(p)}<span class="chip">${esc(kinds[p.kind])}</span>${p.brand ? `<span class="chip">برند ${esc(p.brand)}</span>` : ''}</div>${p.birds.length ? `<p><b>مناسب برای</b> ${p.birds.map(b => esc(birds[b])).join('، ')}</p>` : ''}${p.text ? `<p>${esc(p.text)}</p>` : ''}</div></section>
    <div class="cardhead stockhead"><h2>موجودی</h2>${seg('wh', { ...(all ? { '': 'همه انبارها' } : {}), ...Object.fromEntries(mine.map(w => [w, warehouses[w]])) }, seen.wh)}</div><div data-three></div>
    ${section('بسته‌بندی‌ها', '<div data-packs></div>')}<div data-money></div>
    ${section('تراکنش‌ها', '<div data-ledger></div>', select('data-kind aria-label="نوع تراکنش"', [['', 'همه تراکنش‌ها'], ...Object.entries(names)], seen.kind), 'list')}`;
  const $ = s => main.querySelector(s);

  const stage = () => {
    const ref = p.gallery[seen.photo], box = $('[data-stage]');
    box.className = `stagepic ${p.tone}${fit(ref)}`;
    box.innerHTML = src(ref) ? `<img src="${src(ref)}" alt="${esc(p.name)}">` : `${ic('camera')}<span>هنوز عکسی ندارد</span>`;
    main.querySelectorAll('[data-photo]').forEach((b, i) => b.setAttribute('aria-pressed', i === seen.photo));
  };
  const prices = () => {
    const c = can('cost') ? costsNow()[slug]?.perKg : 0, last = can('cost') && lastBuy(docs(), slug);
    $('[data-money]').innerHTML = section('قیمت‌ها', `${can('cost') ? `<dl class="costs"><div><dt>تمام‌شده هر کیلو</dt><dd>${c ? `${num(Math.round(c))} تومان` : 'نامشخص'}</dd></div><div><dt>آخرین خرید هر کیلو</dt><dd>${last ? `<a href="#/${last.d.id}">${num(Math.round(last.l.perKg))} تومان</a>` : 'ندارد'}</dd></div>${last ? `<div><dt>تأمین‌کننده</dt><dd><a href="#/suppliers/${last.d.supplier}">${esc(last.d.party)}</a>، ${ago(last.d.at)}</dd></div>` : ''}</dl>` : ''}
      ${table([['بسته‌بندی'], ['قیمت فروش (تومان)', 'sum'], ['هر کیلو', 'n'], ...(can('cost') ? [['سود', 'n']] : [])], priceRows(p).map(([, name, g, perKg]) => ({ cells: [mainCell(name, g ? 'هر بسته' : 'هر کیلو'), perKg ? num(Math.round(g ? perKg * g / 1000 : perKg)) : 'تعیین نشده', perKg ? num(Math.round(perKg)) : '', ...(can('cost') ? [marginText(perKg, c)] : [])] })))}`, can('products') && can('cost') ? `<button type="button" class="link" data-prices>${ic('pencil')}تغییر قیمت</button>` : '');
  };
  const draw = () => {
    const { rows, total } = figuresOf(slug, seen.wh ? [seen.wh] : mine);
    const road = onRoad(docs()).filter(d => !seen.wh || d.to === seen.wh).map(d => [d, d.lines.filter(l => l.slug === slug).reduce((s, l) => s + gramsOf(l.units, l.loose), 0)]).filter(x => x[1]);
    const low = shortNow().find(x => x.p.slug === slug);
    $('[data-three]').innerHTML = (low ? `<button type="button" class="notice" data-low>${ic('triangle-alert')}موجودی در دسترس ${kilo(low.free)} است و از حداقل ${kilo(low.min)} کمتر شده.${can('in') ? `<span class="link">ثبت ورود</span>` : ''}</button>` : '') + stats(Object.entries(stocks).map(([k, [t, s]]) => [t, bigWeight(total[k]), s, k])) + road.map(([d, g]) => `<a class="notice" href="#/${d.id}">${ic('truck')}${kilo(g)} در راه ${warehouses[d.to]}، منتظر تأیید رسید${ic('chevron-left')}</a>`).join('');
    const cell = (x, size) => !x?.g ? '۰' : size && !x.n ? `۰ عدد<small>${kilo(x.g)} اختلاف وزن</small>` : size ? `${num(x.n)} عدد<small>${kilo(x.g)}</small>` : kilo(x.g);
    const line = (k, size) => { const r = rows.get(size); return { off: size && !k.on, cells: [mainCell(size ? packName(size) : 'فله', code(k.code), '', frame(k.photo, p.tone)), ...Object.keys(stocks).map(f => cell(r?.[f], size)), !size ? k.on === false ? '<em class="chip bad">فروش ندارد</em>' : '<em class="chip">حضوری و تلفنی</em>' : !k.on ? '<em class="chip bad">غیرفعال</em>' : k.site ? '<em class="chip cash">در سایت</em>' : '<em class="chip">پنهان از سایت</em>'] }; };
    $('[data-packs]').innerHTML = table([['بسته‌بندی'], ...threeCols, ['فروش', 'state']], [...[...p.packs].sort((a, b) => b.g - a.g).map(k => line(k, k.g)), ...(p.loose.on === false && !rows.get(LOOSE) ? [] : [line(p.loose, LOOSE)])]);

    const list = transactions(docs(), slug, seen.wh || null).filter(x => !seen.kind || kindOf(x.d) === seen.kind).reverse(), pages = Math.ceil(list.length / 12);
    seen.page = Math.max(0, Math.min(seen.page, pages - 1));
    $('[data-ledger]').innerHTML = !list.length ? empty('تراکنشی نیست') : table([['تراکنش'], ['مقدار', 'wide'], ['انبار'], ['ثبت‌کننده'], ['تاریخ'], ['تغییر', 'sum'], ['مانده', 'n']], list.slice(seen.page * 12, (seen.page + 1) * 12).map(({ d, l, change, left }) => {
      const kind = kindOf(d), bad = gramsOf(l.bad ?? [], l.badLoose ?? 0), kept = gramsOf(l.units, l.loose), open = d.type === 'open';
      const what = d.type === 'pack' ? `${contents(l.units, l.loose)} به ${contents(l.made)}` : bad ? [kept ? contents(l.units, l.loose) : '', `${contents(l.bad, l.badLoose)} ضایعات`].filter(Boolean).join('، ') : d.type === 'fix' ? changes(l.units, l.loose) || 'فقط قیمت' : contents(l.units, l.loose);
      const sub = d.party ?? (d.type === 'fix' && d.reason ? reasons[d.reason] : d.type === 'move' ? d.received ? 'رسیده' : 'در راه' : d.type === 'pack' ? 'تبدیل کیسه به بسته' : d.note ?? '');
      return { go: open ? '' : d.id, cells: [mainCell(open ? 'موجودی اول' : `${names[kind]} ${fa(d.no)}`, esc(sub), open ? '' : d.id, `<i class="tx ${kind}">${ic(icons[kind])}</i>`), what, d.type === 'move' ? `${warehouses[d.wh]} به ${warehouses[d.to]}` : warehouses[d.wh], esc(d.by), `${ago(d.at)}، ${time(d.at)}`, `<span class="${change > 0 ? 'plus' : change < 0 ? 'minus' : ''}">${change ? `<bdi dir="ltr">${change > 0 ? '+' : '−'}${num(Math.abs(change) / 1000)}</bdi>` : '۰'}</span>`, kilo(left)] }; })) + pager(seen.page, pages);
  };
  stage(); draw(); prices();
  main.onchange = e => { if (e.target.name === 'wh') seen.wh = e.target.value; else if (e.target.matches('[data-kind]')) seen.kind = e.target.value; else return; seen.page = 0; draw(); };
  main.onclick = async e => {
    const b = e.target.closest('[data-page]'), f = e.target.closest('[data-photo]'), s = e.target.closest('[data-start]');
    if (b) { seen.page = Number(b.dataset.page); draw(); }
    else if (f) { seen.photo = Number(f.dataset.photo); stage(); }
    else if (s) { startStock(s.dataset.start, slug, seen.wh); location.hash = s.dataset.start === 'move' ? '#/moves/new' : '#/fixes/new'; }
    else if (e.target.closest('[data-low]')) { if (can('in')) { startEntry([slug]); location.hash = '#/in/new'; } }
    else if (e.target.closest('[data-prices]')) { if (await editPrices(slug, costsNow()[slug]?.perKg)) productPage(main, slug); }
    else if (e.target.closest('[data-copy]')) { copyProduct(p); location.hash = '#/products/new'; }
    else openRow(e);
  };
}
