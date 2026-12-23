// Product list and one product: photos, sizes, three stock figures and transactions.
import { products, bySlug, warehouses, whIds, docs, figuresOf, costsNow } from './data.js';
import { lastBuy } from './buying-core.js';
import { priceRows, marginText, editPrices } from './prices.js';
import { startFix } from './fixes.js';
import { onRoad, gramsOf, LOOSE } from './core.js';
import { transactions, kindOf } from './products-core.js';
import { search, plain } from '../../assets/search.js';
import { birds } from '../../assets/catalog.js';
import { src, isPack } from './images.js';
import { copyProduct } from './product-form.js';
import { ic, seg, select, kinds, kilo, weight, num, fa, pic, frame, packName, bigWeight, figure, contents, empty, pager, types, reasons, ago, time, esc } from './ui.js';

const PER = 25, view = { q: '', kind: '', show: '', page: 0 };
const code = c => `<bdi class="code">${fa(esc(c))}</bdi>`;
export const status = p => !p.active ? '<em class="chip bad">غیرفعال</em>' : p.site ? '<em class="chip cash">در سایت</em>' : '<em class="chip">پنهان از سایت</em>';
export const stocks = { free: ['در دسترس', 'قابل فروش'], temp: ['موقت', 'در سبد خرید، ۱۵ دقیقه'], out: ['ارسالی', 'فروخته شده، هنوز در انبار'] };

export function productList(main) {
  main.innerHTML = `<div class="head"><div><h1>محصولات</h1><p data-sum></p></div><a class="btn green" href="#/products/new">${ic('plus')}محصول تازه</a></div>
    <div class="filters"><label class="searchbox">${ic('search')}<input type="search" data-q placeholder="نام، کد یا پرنده" aria-label="جست‌وجوی محصول" value="${esc(view.q)}"></label>${seg('kind', { '': 'همه', ...kinds }, view.kind)}
      ${select('data-show aria-label="وضعیت"', [['', 'همه وضعیت‌ها'], ['site', 'در سایت'], ['hide', 'پنهان از سایت'], ['off', 'غیرفعال']], view.show)}</div>
    <div class="card list" data-list></div>`;
  const draw = () => {
    const ok = p => (!view.kind || p.kind === view.kind) && (!view.show || view.show === (!p.active ? 'off' : p.site ? 'site' : 'hide'));
    const pool = products.filter(ok), q = plain(fa(view.q));
    const byCode = q ? pool.filter(p => [p, ...p.packs, p.loose].some(k => plain(fa(k.code)).startsWith(q))) : [];
    const all = [...byCode, ...search(pool, view.q).filter(p => !byCode.includes(p))], pages = Math.ceil(all.length / PER);
    view.page = Math.max(0, Math.min(view.page, pages - 1));
    main.querySelector('[data-sum]').textContent = `${num(all.length)} محصول`;
    main.querySelector('[data-list]').innerHTML = !all.length ? empty('محصولی پیدا نشد', 'جست‌وجو یا فیلتر را تغییر دهید.') : `<table class="rows goodslist"><thead><tr><th>محصول</th><th>بسته‌بندی</th><th>در دسترس</th><th>موقت</th><th>ارسالی</th><th>وضعیت</th></tr></thead><tbody>
      ${all.slice(view.page * PER, (view.page + 1) * PER).map(p => { const f = figuresOf(p.slug).total; return `<tr data-go="products/${p.slug}"><td data-k="name"><a href="#/products/${p.slug}">${pic(p.slug)}<span><b>${esc(p.name)}</b><small>${code(p.code)}، ${kinds[p.kind]}</small></span></a></td><td data-k="packs"><small>${p.packs.filter(k => k.on).map(k => weight(k.g)).join('، ')}</small></td><td class="n" data-k="free" data-l="در دسترس"><b>${kilo(f.free)}</b></td><td class="n" data-k="temp" data-l="موقت">${kilo(f.temp)}</td><td class="n" data-k="out" data-l="ارسالی">${kilo(f.out)}</td><td data-k="state">${status(p)}</td></tr>`; }).join('')}</tbody></table>${pager(view.page, pages)}`;
  };
  draw();
  main.oninput = e => { if (e.target.matches('[data-q]')) { view.q = e.target.value; view.page = 0; draw(); } };
  main.onchange = e => { if (e.target.name === 'kind') view.kind = e.target.value; else if (e.target.matches('[data-show]')) view.show = e.target.value; else return; view.page = 0; draw(); };
  main.onclick = e => {
    const p = e.target.closest('[data-page]'), r = e.target.closest('[data-go]');
    if (p) { view.page = Number(p.dataset.page); draw(); scrollTo(0, 0); } else if (r && !e.target.closest('a')) location.hash = `#/${r.dataset.go}`;
  };
}

const names = { in: 'ورود', out: 'خروج', fix: 'اصلاح', back: 'مرجوعی', move: 'جابه‌جایی' };
const icons = { in: 'arrow-down-to-line', out: 'arrow-up-from-line', fix: 'pencil', back: 'undo-2', move: 'arrow-left-right' };
const seen = { slug: '', wh: '', kind: '', page: 0, photo: 0 };

export function productPage(main, slug) {
  const p = bySlug[slug];
  if (!p) { main.innerHTML = empty('این محصول پیدا نشد'); return; }
  if (seen.slug !== slug) Object.assign(seen, { slug, wh: '', kind: '', page: 0, photo: 0 });
  main.innerHTML = `<div class="head"><a class="back" href="#/products">${ic('chevron-right')}محصولات</a><div class="acts"><button type="button" class="btn soft" data-fix>${ic('clipboard-check')}اصلاح موجودی</button><button type="button" class="btn soft" data-copy>${ic('copy')}ثبت مشابه</button><a class="btn green" href="#/products/${slug}/edit">${ic('pencil')}ویرایش</a></div></div>
    <section class="card about"><div class="show"><div class="stagepic" data-stage></div>${p.gallery.length > 1 ? `<div class="thumbs">${p.gallery.map((r, i) => `<button type="button" data-photo="${i}" aria-label="عکس ${fa(i + 1)}">${frame(r, p.tone)}</button>`).join('')}</div>` : ''}</div>
      <div class="says"><div class="tags">${status(p)}<span class="chip">${kinds[p.kind]}</span></div><h1>${esc(p.name)}</h1><p class="codeline">کد ${code(p.code)}</p>${p.birds.length ? `<p><b>مناسب</b> ${p.birds.map(b => birds[b].name).join('، ')}</p>` : ''}${p.text ? `<p>${esc(p.text)}</p>` : ''}</div></section>
    <div class="cardhead stockhead"><h2>موجودی</h2>${seg('wh', { '': 'همه انبارها', ...warehouses }, seen.wh)}</div>
    <div class="three" data-three></div>
    <section class="card list"><div class="cardhead"><h2>بسته‌بندی‌ها</h2></div><div data-packs></div></section>
    <section class="card list" data-money></section>
    <section class="card list"><div class="cardhead"><h2>تراکنش‌ها</h2>${select('data-kind aria-label="نوع تراکنش"', [['', 'همه تراکنش‌ها'], ...Object.entries(names)], seen.kind)}</div><div data-ledger></div></section>`;
  const $ = s => main.querySelector(s);

  const stage = () => {
    const ref = p.gallery[seen.photo]; const box = $('[data-stage]');
    box.className = `stagepic ${p.tone}${isPack(ref) || !ref ? '' : ' fill'}`;
    box.innerHTML = src(ref) ? `<img src="${src(ref)}" alt="${esc(p.name)}">` : `${ic('camera')}<span>هنوز عکسی ندارد</span>`;
    main.querySelectorAll('[data-photo]').forEach((b, i) => b.setAttribute('aria-pressed', i === seen.photo));
  };
  const prices = () => {
    const c = costsNow()[slug]?.perKg, last = lastBuy(docs(), slug);
    $('[data-money]').innerHTML = `<div class="cardhead"><h2>قیمت‌ها</h2><button type="button" class="link" data-prices>${ic('pencil')}تغییر قیمت</button></div>
      <dl class="costs"><div><dt>تمام‌شده هر کیلو</dt><dd>${c ? `${num(Math.round(c))} تومان` : 'نامشخص'}</dd></div><div><dt>آخرین خرید هر کیلو</dt><dd>${last ? `<a href="#/${last.d.id}">${num(Math.round(last.l.perKg))} تومان</a>` : 'ندارد'}</dd></div>${last ? `<div><dt>تأمین‌کننده</dt><dd><a href="#/suppliers/${last.d.supplier}">${esc(last.d.party)}</a>، ${ago(last.d.at)}</dd></div>` : ''}</dl>
      <ul class="sellprices">${priceRows(p).map(([, name, g, perKg]) => `<li><b>${name}</b><span>${perKg ? `${num(Math.round(g ? perKg * g / 1000 : perKg))} تومان` : 'تعیین نشده'}<small>${g ? 'هر بسته' : 'هر کیلو'}</small></span>${marginText(perKg, c)}</li>`).join('')}</ul>`;
  };
  const draw = () => {
    const { rows, total } = figuresOf(slug, seen.wh ? [seen.wh] : whIds);
    const road = seen.wh ? 0 : onRoad(docs()).flatMap(d => d.lines).filter(l => l.slug === slug).reduce((s, l) => s + gramsOf(l.units, l.loose), 0);
    $('[data-three]').innerHTML = Object.entries(stocks).map(([k, [t, s]]) => `<div class="card ${k}"><h3>${t}</h3><p class="big">${figure(bigWeight(total[k]))}</p><small>${s}</small></div>`).join('') + (road ? `<a class="road" href="#/moves">${ic('truck')}${kilo(road)} بین دو انبار در راه است${ic('chevron-left')}</a>` : '');
    const cell = (x, size) => !x?.g ? '<span class="zero">۰</span>' : size ? `<b>${num(x.n)}</b><small>${kilo(x.g)}</small>` : `<b>${kilo(x.g)}</b>`;
    const line = (k, size) => { const r = rows.get(size); return `<tr${size && !k.on ? ' class="dim"' : ''}><td data-k="name"><span class="packcell">${frame(k.photo, p.tone)}<span><b>${size ? packName(size) : 'فله'}</b><small>${code(k.code)}</small></span></span></td>${Object.keys(stocks).map(f => `<td class="n" data-k="${f}" data-l="${stocks[f][0]}">${cell(r?.[f], size)}</td>`).join('')}<td data-k="state">${!size ? '<em class="chip">حضوری و تلفنی</em>' : !k.on ? '<em class="chip bad">غیرفعال</em>' : k.site ? '<em class="chip cash">در سایت</em>' : '<em class="chip">پنهان از سایت</em>'}</td></tr>`; };
    $('[data-packs]').innerHTML = `<table class="rows packlist"><thead><tr><th>بسته‌بندی</th>${Object.values(stocks).map(s => `<th>${s[0]}</th>`).join('')}<th>فروش</th></tr></thead><tbody>${[...p.packs].sort((a, b) => b.g - a.g).map(k => line(k, k.g)).join('')}${line(p.loose, LOOSE)}</tbody></table>`;

    const all = transactions(docs(), slug, seen.wh || null).filter(x => !seen.kind || kindOf(x.d) === seen.kind).reverse(), pages = Math.ceil(all.length / 12);
    seen.page = Math.max(0, Math.min(seen.page, pages - 1));
    $('[data-ledger]').innerHTML = !all.length ? empty('تراکنشی نیست') : `<table class="rows ledger"><thead><tr><th>نوع</th><th>بابت</th><th>مقدار</th><th>انبار</th><th>تغییر</th><th>مانده</th></tr></thead><tbody>${all.slice(seen.page * 12, (seen.page + 1) * 12).map(({ d, l, change, left }) => {
      const kind = kindOf(d), title = `${types[d.type].name}${d.type === 'open' ? '' : ` ${fa(d.no)}`}`;
      const what = d.type === 'pack' ? `${contents(l.units, l.loose)} به ${contents(l.made)}` : d.type === 'fix' && gramsOf(l.gone ?? [], l.goneLoose) ? contents(l.gone, l.goneLoose) : contents(l.units, l.loose);
      const bad = gramsOf(l.bad ?? [], l.badLoose ?? 0), ref = d.ref ?? (d.type === 'in' || d.type === 'out' ? d.id : null);
      const sub = bad ? `${contents(l.bad, l.badLoose)} ضایعات، ${d.party}` : d.party ?? (d.type === 'fix' && d.reason ? reasons[d.reason] : null) ?? d.note ?? (d.type === 'move' ? (d.received ? 'رسیده' : 'در راه') : d.type === 'pack' ? `افت ${weight(l.waste)}` : '');
      return `<tr><td data-k="kind"><span class="tx ${kind}">${ic(icons[kind])}${names[kind]}</span></td><td data-k="for">${ref ? `<a href="#/${ref}">${title}</a>` : title}<small>${esc(sub)}${sub ? '، ' : ''}${ago(d.at)} ${time(d.at)}</small></td><td data-k="what">${bad && !change ? 'فقط ضایعات' : d.type === 'fix' && !change && !gramsOf(l.units, l.loose) ? 'فقط قیمت' : what}</td><td data-k="wh">${d.type === 'move' ? `${warehouses[d.wh]} به ${warehouses[d.to]}` : warehouses[d.wh]}</td><td class="n" data-k="change"><b class="${change > 0 ? 'plus' : change < 0 ? 'minus' : ''}">${change ? `<bdi dir="ltr">${change > 0 ? '+' : '−'}${num(Math.abs(change) / 1000)}</bdi> کیلو` : 'بدون تغییر'}</b></td><td class="n" data-k="left" data-l="مانده">${kilo(left)}</td></tr>`; }).join('')}</tbody></table>${pager(seen.page, pages)}`;
  };
  stage(); draw(); prices();
  main.onchange = e => { if (e.target.name === 'wh') seen.wh = e.target.value; else if (e.target.matches('[data-kind]')) seen.kind = e.target.value; else return; seen.page = 0; draw(); };
  main.onclick = async e => {
    const b = e.target.closest('[data-page]'), f = e.target.closest('[data-photo]');
    if (b) { seen.page = Number(b.dataset.page); draw(); }
    if (f) { seen.photo = Number(f.dataset.photo); stage(); }
    if (e.target.closest('[data-fix]')) { startFix(slug, seen.wh); location.hash = '#/fixes/new'; }
    if (e.target.closest('[data-prices]') && await editPrices(slug, costsNow()[slug]?.perKg)) productPage(main, slug);
    if (e.target.closest('[data-copy]')) { copyProduct(p); location.hash = '#/products/new'; }
  };
}
