// Today's prices as pictures, to send to customers in a messenger. Drawn on a canvas; long lists become several pictures.
import { products, bySlug, kinds } from './data.js';
import { isBag } from './core.js';
import { WHOLESALE } from './seed.js';
import { shownPrice } from './prices.js';
import { ic, seg, num, fa, fullDate, packName, weight, root, esc, empty, field, section, formPage, toast } from './ui.js';

const W = 1080, ROW = 68, TOP = 250, HEAD = 74, GROUP = 62, FOOT = 110, SHOWN = 22;
let f = null;
export const startPriceList = slugs => { f = { slugs, show: 'big', note: '' }; };
export const dropPriceList = () => { f = null; };

/** Price columns: [title, price of a product as shown]. Bags, wholesale and loose are per kilo, small packs per pack. */
function columns(list) {
  if (f.show === 'small') {
    const sizes = [...new Set(list.flatMap(p => p.packs.filter(k => k.on && !isBag(k.g)).map(k => k.g)))].map(g => [g, list.filter(p => p.packs.some(k => k.on && k.g === g)).length]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).sort((a, b) => a - b);
    return sizes.map(g => [weight(g), p => shownPrice(g, p.packs.find(k => k.on && k.g === g)?.perKg)]);
  }
  return [['کیسه، هر کیلو', p => shownPrice(0, p.packs.filter(k => k.on && isBag(k.g) && k.perKg).sort((a, b) => b.g - a.g)[0]?.perKg)], [`عمده از ${weight(WHOLESALE)}`, p => p.packs.some(k => k.on && isBag(k.g)) ? shownPrice(0, p.wholesale) : 0]];
}
let logo;
const image = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

/** One picture. `rows` are products and category names; the frame grows with them. */
function paint(rows, cols, page, pages) {
  const h = TOP + HEAD + rows.reduce((s, r) => s + (typeof r === 'string' ? GROUP : ROW), 0) + FOOT, scale = 1.5, c = document.createElement('canvas');
  c.width = W * scale; c.height = h * scale;
  const x = c.getContext('2d'), M = 54, colW = cols.length > 2 ? 150 : 215, at = i => M + colW * (cols.length - 1 - i) + colW / 2;
  const text = (s, px, py, size, color, weight = 400, align = 'right', max) => { x.font = `${weight} ${size}px "Yekan Bakh", Vazirmatn, Tahoma, sans-serif`; x.fillStyle = color; x.textAlign = align; x.fillText(s, px, py, max); };
  x.scale(scale, scale); x.direction = 'rtl'; x.textBaseline = 'middle';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, h);
  x.fillStyle = '#00572D'; x.fillRect(0, 0, W, TOP - 30); x.fillStyle = '#F4B400'; x.fillRect(0, TOP - 30, W, 8);
  text('لیست قیمت', W - M, 84, 50, '#fff', 600); text(fullDate(Date.now()), W - M, 148, 28, '#D5E6DB');
  if (logo) { const lh = 128, lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, M, 46, lw, lh); }
  let y = TOP + HEAD / 2 - 6;
  text('محصول', W - M, y, 25, '#53615A', 500); cols.forEach(([t], i) => text(t, at(i), y, 25, '#53615A', 500, 'center', colW - 12));
  y = TOP + HEAD - 12;
  rows.forEach((r, i) => {
    if (typeof r === 'string') { x.fillStyle = '#E9F0EA'; x.beginPath(); x.roundRect(M - 20, y + 6, W - 2 * M + 40, GROUP - 12, 12); x.fill(); text(r, W - M, y + GROUP / 2 + 1, 27, '#00572D', 600); y += GROUP; return; }
    text(r.name, W - M, y + ROW / 2, 30, '#10231A', 500, 'right', W - 2 * M - colW * cols.length - 16);
    cols.forEach(([, price], k) => { const v = price(r); text(v ? num(v) : '۔', at(k), y + ROW / 2, 31, v ? '#10231A' : '#A9B3AC', 600, 'center', colW - 12); });
    y += ROW;
    if (rows[i + 1] && typeof rows[i + 1] !== 'string') { x.fillStyle = '#E7E3D8'; x.fillRect(M, y - 1, W - 2 * M, 1.5); }
  });
  x.fillStyle = '#F4F3EE'; x.fillRect(0, h - FOOT + 20, W, FOOT - 20);
  text(['قیمت‌ها به تومان', f.note.trim()].filter(Boolean).join('، '), W - M, h - 45, 26, '#53615A', 500, 'right', W - 2 * M - (pages > 1 ? 130 : 0));
  if (pages > 1) text(`${fa(page)} از ${fa(pages)}`, M, h - 45, 26, '#53615A', 500, 'left');
  return new Promise(done => c.toBlob(done, 'image/png'));
}

/** Splits the products by category into pictures; a category that goes on repeats its name. */
function sheets(list) {
  const out = []; let now = [], n = 0;
  for (const [key, name] of Object.entries(kinds)) {
    const mine = list.filter(p => p.kind === key); if (!mine.length) continue;
    if (now.length && n > SHOWN - 3) { out.push(now); now = []; n = 0; }
    now.push(name);
    for (const p of mine) { if (n >= SHOWN) { out.push(now); now = [name]; n = 0; } now.push(p); n++; }
  }
  if (now.length) out.push(now);
  return out;
}

export function priceList(main) {
  f ??= { slugs: products.filter(p => p.active).map(p => p.slug), show: 'big', note: '' };
  main.innerHTML = formPage({ back: ['products', 'محصولات'], title: 'لیست قیمت', sub: 'عکس قیمت‌های امروز را بسازید و برای مشتری‌ها بفرستید.', cards: section('عکس', '<div class="shots" data-shots></div>'),
    sum: [['محصول', 'data-n'], ['عکس', 'data-p']], extra: `<div class="f"><span>قیمت‌ها</span>${seg('show', { big: 'کیسه و عمده', small: 'بسته‌ها' }, f.show)}</div>${field('توضیح زیر عکس', `<input data-note maxlength="60" placeholder="مثلاً تلفن سفارش" autocomplete="off" value="${esc(f.note)}">`)}<p class="hint">فقط محصول‌هایی می‌آید که قیمت دارد. برای لیست کوتاه‌تر، در صفحه محصولات فیلتر کنید یا چند محصول را تیک بزنید.</p>`, save: `${ic('share')}فرستادن`, after: `<button type="button" class="btn soft wide" data-save>${ic('download')}ذخیره عکس</button>` });
  const $ = s => main.querySelector(s); let files = [], turn = 0, wait;
  const buttons = on => main.querySelectorAll('[data-submit],[data-save]').forEach(b => { b.disabled = !on; });
  const draw = async () => {
    const mine = ++turn; buttons(false);
    const all = f.slugs.map(s => bySlug[s]).filter(Boolean), cols = columns(all), list = all.filter(p => cols.some(c => c[1](p)));
    $('[data-n]').textContent = num(list.length);
    if (!list.length) { files = []; $('[data-p]').textContent = '۰'; $('[data-shots]').innerHTML = empty('قیمتی برای نمایش نیست', 'محصول دیگری انتخاب کنید یا نوع قیمت را عوض کنید.'); return; }
    logo ??= await image(`${root}assets/img/logo-horizontal-on-green.svg`);
    await Promise.all([400, 500, 600].map(w => document.fonts.load(`${w} 30px Vazirmatn`, 'قیمت'))).catch(() => {});
    const parts = sheets(list), blobs = [];
    for (const [i, rows] of parts.entries()) { blobs.push(await paint(rows, cols, i + 1, parts.length)); if (mine !== turn || !main.contains($('[data-shots]'))) return; }
    files = blobs.map((b, i) => new File([b], `price-list${blobs.length > 1 ? `-${i + 1}` : ''}.png`, { type: 'image/png' }));
    $('[data-shots]').querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
    $('[data-shots]').innerHTML = files.map((x, i) => `<img src="${URL.createObjectURL(x)}" alt="لیست قیمت، عکس ${fa(i + 1)}">`).join('');
    $('[data-p]').textContent = num(files.length); buttons(true);
  };
  const keep = () => files.forEach((x, i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(x); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); }, i * 350));
  draw();
  main.oninput = e => { if (e.target.matches('[data-note]')) { f.note = e.target.value; clearTimeout(wait); wait = setTimeout(draw, 400); } };
  main.onchange = e => { if (e.target.name === 'show') { f.show = e.target.value; draw(); } };
  main.onclick = e => { if (e.target.closest('[data-save]')) keep(); };
  main.onsubmit = async e => {
    e.preventDefault(); if (!files.length) return;
    if (!navigator.canShare?.({ files })) { keep(); toast('عکس ذخیره شد. از همان‌جا برای مشتری بفرستید.'); return; }
    try { await navigator.share({ files }); } catch (x) { if (x.name !== 'AbortError') { keep(); toast('عکس ذخیره شد. از همان‌جا برای مشتری بفرستید.'); } }
  };
}
