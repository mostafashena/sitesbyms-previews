// New product and edit: details, photo gallery, sizes with their own photo.
import { products, bySlug, kinds, birds, docs, sizesUsed, productUsed, saveProduct, setActive, removeProduct } from './data.js';
import { problems, nextCode } from './products-core.js';
import { editNames } from './names.js';
import { addPhoto, src, isPack } from './images.js';
import { ic, weight, packName, select, amount, frame, typed, num, fa, esc, dialog, ask, toast, empty, head } from './ui.js';

const COMMON = [500, 1_000, 5_000, 10_000, 25_000, 40_000, 50_000];
let draft = null; // { key, p }: kept while the panel is open, so leaving the page does not lose the entry
export const dropDraft = () => { draft = null; };

const fresh = () => ({ slug: `p${Date.now().toString(36)}`, code: nextCode(products), name: '', brand: '', kind: Object.keys(kinds)[0], birds: [], text: '', use: '', contents: '', tone: 'green', active: true, site: true, gallery: [], packs: [], loose: { code: '', photo: null, on: true } });
/** Starts a new product from another one: a second variety or grade usually shares everything but its name and stock. */
export function copyProduct(from) {
  const p = structuredClone(from), n = fresh();
  delete p.perKg;
  draft = { key: 'new', p: { ...p, slug: n.slug, code: n.code, active: true, packs: p.packs.filter(k => k.on).map(({ perKg, ...k }) => ({ ...k, code: '' })), loose: { ...p.loose, code: '' } } };
}

export function productForm(main, slug) {
  const old = slug === 'new' ? null : bySlug[slug];
  if (slug !== 'new' && !old) { main.innerHTML = empty('این محصول پیدا نشد'); return; }
  if (draft?.key !== slug) draft = { key: slug, p: old ? structuredClone(old) : fresh() };
  const p = draft.p, locked = old ? sizesUsed(slug) : new Set(), used = !!old && productUsed(slug);
  let sample = null; // size chosen in the site preview

  main.innerHTML = `<form class="entry product" novalidate>${head({ back: old ? [`products/${slug}`, esc(old.name)] : ['products', 'محصولات'], title: old ? 'ویرایش محصول' : 'محصول تازه' })}
    <div class="cols"><div>
      <section class="card" data-s="name code min"><h2>مشخصات</h2><div class="fields spec">
        <label class="f wide">نام محصول<input data-f="name" value="${esc(p.name)}" autocomplete="off" placeholder="مثلاً گندم درجه ۲"></label>
        <label class="f">کد<input data-f="code" value="${esc(p.code)}" autocomplete="off" dir="ltr"></label>
        <label class="f">برند<input data-f="brand" value="${esc(p.brand)}" autocomplete="off" placeholder="اگر برند دیگری است"></label>
        <div class="f">دسته<span class="withbtn"><span data-kinds></span><button type="button" class="icon" data-names="kinds" aria-label="افزودن و ویرایش دسته‌ها" title="افزودن و ویرایش دسته‌ها">${ic('plus')}</button></span></div>
        <label class="f">حداقل موجودی${amount('data-min', (p.min ?? 0) / 1000, 'کیلو', 'حداقل موجودی به کیلو')}</label><p class="hint minhint">اگر موجودی در دسترس همه انبارها از این کمتر شود، در داشبورد هشدار می‌آید. خالی یعنی بدون هشدار.</p>
        <fieldset class="f all"><legend>مناسب برای</legend><div class="picksome" data-birds></div></fieldset>
        <label class="f all">توضیح<textarea data-f="text" rows="3">${esc(p.text)}</textarea></label></div><p class="msg" data-e="name code min"></p></section>
      <section class="card"><h2>عکس‌ها</h2><p class="hint">عکس اول، کاور محصول است. برای تغییر ترتیب، عکس را بکشید.</p>
        <ul class="gallery" data-gallery></ul><input type="file" accept="image/*" multiple hidden data-file><p class="msg" data-e="gallery"></p></section>
      <section class="card"><h2>بسته‌بندی‌ها</h2><p class="hint">هر بسته‌بندی کد، عکس و موجودی خودش را دارد.</p>
        <ul class="sizes" data-packs></ul><div class="quick" data-quick></div><p class="msg" data-e="packs"></p></section>
    </div>
    <aside class="side2"><section class="card preview"><h2>در سایت</h2><div data-preview></div>
        <label class="switch"><span>نمایش در سایت</span><input type="checkbox" role="switch" data-site${p.site ? ' checked' : ''}></label></section>
      <section class="card bill"><p class="hint">${old ? 'موجودی با ویرایش محصول تغییر نمی‌کند.' : 'محصول با موجودی صفر ساخته می‌شود. موجودی با ورود کالا ثبت می‌شود.'}</p><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit">${old ? 'ذخیره تغییرها' : 'ساختن محصول'}</button>
        ${old ? `<button type="button" class="btn soft wide" data-active>${old.active ? 'غیرفعال کردن محصول' : 'فعال کردن محصول'}</button>${used ? '<p class="hint">این محصول تراکنش دارد و حذف نمی‌شود.</p>' : `<button type="button" class="btn soft bad wide" data-remove>${ic('trash-2')}حذف محصول</button>`}` : ''}</section></aside></div></form>`;

  const $ = s => main.querySelector(s), gal = $('[data-gallery]'), packs = $('[data-packs]'), file = $('[data-file]');
  const drawNames = () => {
    if (!kinds[p.kind]) [p.kind] = Object.keys(kinds);
    p.birds = p.birds.filter(b => birds[b]);
    $('[data-kinds]').innerHTML = select('data-kind aria-label="دسته"', Object.entries(kinds).map(([k, n]) => [k, esc(n)]), p.kind);
    $('[data-birds]').innerHTML = Object.entries(birds).map(([k, n]) => `<label><input type="checkbox" data-bird="${k}"${p.birds.includes(k) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('') + `<button type="button" class="new" data-names="birds">${ic('plus')}مورد تازه</button>`;
  };
  drawNames();
  const clear = () => { main.querySelectorAll('.msg').forEach(m => { m.textContent = ''; }); };

  const drawPreview = () => {
    const list = p.packs.filter(k => k.on && k.site && k.g > 0).sort((a, b) => a.g - b.g);
    if (!list.some(k => k.g === sample)) sample = null;
    const ref = list.find(k => k.g === sample)?.photo ?? p.gallery[0];
    $('[data-preview]').innerHTML = `<div class="shelf${p.site && p.active ? '' : ' off'}"><div class="stagepic ${p.tone}${isPack(ref) || !ref ? '' : ' fill'}">${src(ref) ? `<img src="${src(ref)}" alt="">` : ic('camera')}</div><b>${esc(p.name) || 'نام محصول'}</b>${list.length ? `<div class="picksome">${list.map(k => `<button type="button" data-sample="${k.g}" aria-pressed="${k.g === sample}">${weight(k.g)}</button>`).join('')}</div>` : ''}</div>`;
  };
  const drawGallery = () => {
    gal.innerHTML = p.gallery.map((r, i) => `<li data-r="${esc(r)}">${frame(r, p.tone)}<em>کاور</em><button type="button" class="grip" data-grip aria-label="جابه‌جایی عکس ${fa(i + 1)}، با کلیدهای چپ و راست">${ic('grip-vertical')}</button><button type="button" class="off" data-drop aria-label="برداشتن عکس ${fa(i + 1)}">${ic('x')}</button></li>`).join('') + `<li class="new"><button type="button" data-upload>${ic('image-plus')}افزودن عکس</button></li>`;
    drawPreview();
  };
  const drawPacks = () => {
    packs.innerHTML = p.packs.map((k, i) => { const big = k.unit ? k.unit === 'kg' : !k.g || k.g >= 1000, lock = locked.has(k.g) && !k.fresh; return `<li data-i="${i}"${k.on ? '' : ' class="dim"'}><button type="button" class="photo" data-photo aria-label="عکس این بسته‌بندی">${frame(k.photo, p.tone)}</button>
        <div class="f">وزن${lock ? `<span class="fixed">${packName(k.g)}</span>` : `<span class="qty"><span class="amount"><input data-w inputmode="decimal" autocomplete="off" value="${k.g ? num(big ? k.g / 1000 : k.g) : ''}" placeholder="۰" aria-label="وزن"></span>${select('data-u aria-label="واحد وزن"', [['kg', 'کیلو'], ['g', 'گرم']], big ? 'kg' : 'g')}</span>`}</div>
        <label class="f">کد<input data-c value="${esc(k.code)}" placeholder="خودکار" autocomplete="off" dir="ltr"></label>
        <label class="switch"><span>در سایت</span><input type="checkbox" role="switch" data-ps${k.site ? ' checked' : ''}${k.on ? '' : ' disabled'}></label>
        ${lock ? `<button type="button" class="link" data-on>${k.on ? 'غیرفعال کردن' : 'فعال کردن'}</button>` : `<button type="button" class="icon" data-del aria-label="حذف بسته‌بندی">${ic('trash-2')}</button>`}</li>`; }).join('')
      + `<li class="loose" data-i="loose"><button type="button" class="photo" data-photo aria-label="عکس فله">${frame(p.loose.photo, p.tone)}</button><div class="f">وزن<span class="fixed">فله</span></div><label class="f">کد<input data-c value="${esc(p.loose.code)}" placeholder="خودکار" autocomplete="off" dir="ltr"></label><label class="switch"><span>فروش فله</span><input type="checkbox" role="switch" data-loose-on${p.loose.on === false ? '' : ' checked'}></label><small>حضوری و تلفنی</small></li>`;
    $('[data-quick]').innerHTML = COMMON.filter(g => !p.packs.some(k => k.g === g)).map(g => `<button type="button" data-add="${g}">${ic('plus')}${weight(g)}</button>`).join('') + `<button type="button" data-add="0">${ic('plus')}وزن دیگر</button>`;
    drawPreview();
  };
  drawGallery(); drawPacks();

  const packAt = el => { const i = el.closest('[data-i]')?.dataset.i; return i === 'loose' ? p.loose : p.packs[i]; };
  // Reads the chosen files one after another, so a phone does not decode ten large photos at once.
  const upload = async files => {
    const got = []; let bad = 0;
    for (const f of files) { try { got.push(await addPhoto(f)); } catch { bad++; } }
    if (bad) toast(`${fa(bad)} فایل خوانده نشد. عکس JPG، PNG یا WebP انتخاب کنید.`, true);
    return got;
  };
  const addToGallery = async files => { const box = gal.querySelector('.new button'); box.disabled = true; box.lastChild.textContent = 'در حال آماده کردن'; p.gallery.push(...await upload(files)); if (gal.isConnected) { clear(); drawGallery(); } };
  file.onchange = () => { const f = [...file.files]; file.value = ''; if (f.length) addToGallery(f); };
  gal.ondragover = e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); gal.classList.add('over'); } };
  gal.ondragleave = () => gal.classList.remove('over');
  gal.ondrop = e => { e.preventDefault(); gal.classList.remove('over'); if (e.dataTransfer.files.length) addToGallery([...e.dataTransfer.files]); };

  const choosePhoto = pack => {
    const d = dialog('photos', `<header><h2>عکس ${pack === p.loose ? 'فله' : pack.g ? packName(pack.g) : 'بسته‌بندی'}</h2><button type="button" class="icon" data-close aria-label="بستن">${ic('x')}</button></header><div class="grid">${[...new Set([pack.photo, ...p.gallery, ...p.packs.map(k => k.photo)])].filter(Boolean).map(r => `<button type="button" data-r="${esc(r)}" aria-pressed="${r === pack.photo}" aria-label="انتخاب این عکس">${frame(r, p.tone)}</button>`).join('')}<label class="new">${ic('image-plus')}عکس تازه<input type="file" accept="image/*"></label></div>`);
    const set = ref => { pack.photo = ref; if (d.open) d.close(); if (main.contains(packs)) drawPacks(); };
    d.addEventListener('click', e => { if (e.target.closest('[data-close]')) d.close(); const b = e.target.closest('[data-r]'); if (b) set(b.dataset.r); });
    d.querySelector('input').onchange = async e => { const [ref] = await upload([...e.target.files]); if (ref) set(ref); };
  };

  /* order of photos: drag with a mouse or by the handle on a touch screen, or use the arrow keys on the handle */
  let held = null;
  const readOrder = () => { p.gallery = [...gal.querySelectorAll('[data-r]')].map(li => li.dataset.r); };
  gal.onpointerdown = e => {
    const li = e.target.closest('[data-r]');
    if (!li || e.button || e.target.closest('[data-drop]') || (e.pointerType !== 'mouse' && !e.target.closest('[data-grip]'))) return;
    if (e.pointerType === 'mouse' && !e.target.closest('[data-grip]')) e.preventDefault();
    held = li; gal.setPointerCapture(e.pointerId); li.classList.add('held');
  };
  gal.onpointermove = e => {
    if (!held) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-gallery] [data-r]');
    if (!over || over === held) return;
    // Move only once the pointer is past the middle of the other photo, so photos do not flicker back and forth.
    const items = [...gal.children], forward = items.indexOf(over) > items.indexOf(held), r = over.getBoundingClientRect(), mid = r.left + r.width / 2;
    const sameRow = Math.abs(r.top - held.getBoundingClientRect().top) < 5;
    if (sameRow && (forward ? e.clientX > mid : e.clientX < mid)) return;
    if (forward) over.after(held); else over.before(held);
  };
  gal.onpointerup = gal.onpointercancel = () => { if (!held) return; held.classList.remove('held'); held = null; readOrder(); drawPreview(); };

  main.onkeydown = e => {
    if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault();
    if (!e.target.matches('[data-grip]') || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const i = [...gal.children].indexOf(e.target.closest('li')), to = i + (e.key === 'ArrowLeft' ? 1 : -1);
    if (to < 0 || to >= p.gallery.length) return;
    p.gallery.splice(to, 0, ...p.gallery.splice(i, 1)); drawGallery(); gal.children[to].querySelector('[data-grip]').focus();
  };
  main.oninput = e => {
    const el = e.target, k = packAt(el); clear();
    if (el.dataset.f) { p[el.dataset.f] = el.value; if (el.dataset.f === 'name') drawPreview(); }
    else if (el.matches('[data-w]')) { k.unit ??= el.closest('li').querySelector('[data-u]').value; const w = typed(el); k.g = Number.isNaN(w) ? NaN : Math.round(w * (k.unit === 'kg' ? 1000 : 1)); k.fresh = true; drawPreview(); }
    else if (el.matches('[data-min]')) p.min = Math.round(typed(el) * 1000);
    else if (el.matches('[data-c]')) k.code = el.value.trim();
  };
  main.onchange = e => {
    const el = e.target, k = packAt(el);
    if (el.matches('[data-kind]')) p.kind = el.value;
    if (el.dataset.bird) p.birds = Object.keys(birds).filter(b => main.querySelector(`[data-bird="${b}"]`).checked);
    if (el.matches('[data-site]')) { p.site = el.checked; clear(); drawPreview(); }
    if (el.matches('[data-loose-on]')) p.loose.on = el.checked;
    if (el.matches('[data-ps]')) { k.site = el.checked; drawPreview(); }
    if (el.matches('[data-u]')) { const w = typed(el.closest('li').querySelector('[data-w]')); k.unit = el.value; k.fresh = true; if (w) k.g = Math.round(w * (k.unit === 'kg' ? 1000 : 1)); drawPreview(); }
  };
  main.onclick = async e => {
    const hit = s => e.target.closest(s), k = packAt(e.target);
    if (hit('[data-names]')) { const which = hit('[data-names]').dataset.names, key = await editNames(which); if (typeof key === 'string') { if (which === 'kinds') p.kind = key; else p.birds.push(key); } drawNames(); return; }
    if (hit('[data-upload]')) return file.click();
    if (hit('[data-drop]')) { const i = [...gal.children].indexOf(hit('li')); p.gallery.splice(i, 1); clear(); drawGallery(); (gal.children[Math.min(i, p.gallery.length - 1)]?.querySelector('[data-drop]') ?? gal.querySelector('[data-upload]')).focus(); return; }
    if (hit('[data-photo]')) return choosePhoto(k);
    if (hit('[data-sample]')) { const g = Number(hit('[data-sample]').dataset.sample); sample = sample === g ? null : g; return drawPreview(); }
    if (hit('[data-add]')) { const g = Number(hit('[data-add]').dataset.add); p.packs.push({ g, code: '', photo: p.gallery[0] ?? null, on: true, site: true, fresh: true }); clear(); drawPacks(); const li = packs.children[p.packs.length - 1]; (g ? li.querySelector('[data-c]') : li.querySelector('[data-w]')).focus(); return; }
    if (hit('[data-del]')) { p.packs.splice(hit('[data-i]').dataset.i, 1); clear(); drawPacks(); $('[data-add]').focus(); return; }
    if (hit('[data-on]')) { const i = hit('[data-i]').dataset.i; k.on = !k.on; clear(); drawPacks(); packs.children[i].querySelector('[data-on]').focus(); return; }
    if (hit('[data-active]')) {
      if (old.active && !await ask('محصول غیرفعال شود؟', 'از سایت و فهرست انتخاب کالا کنار می‌رود. موجودی و تراکنش‌هایش می‌ماند و هر وقت بخواهید فعالش می‌کنید.', 'غیرفعال کردن')) return;
      setActive(slug, !old.active); draft = null; toast(old.active ? 'محصول غیرفعال شد' : 'محصول فعال شد'); location.hash = `#/products/${slug}`;
    }
    if (hit('[data-remove]') && await ask('محصول حذف شود؟', 'این محصول هنوز تراکنشی ندارد. مشخصات و عکس‌هایش پاک می‌شود.', 'حذف محصول')) { if (removeProduct(slug)) { draft = null; toast('محصول حذف شد'); location.hash = '#/products'; } }
  };
  main.onsubmit = e => {
    e.preventDefault(); clear();
    const bad = problems(p, products, docs(), old);
    if (bad.length) {
      for (const [field, text] of bad) { const m = [...main.querySelectorAll('[data-e]')].find(x => x.dataset.e.split(' ').includes(field)); if (!m.textContent) m.textContent = text; }
      $('[data-msg]').textContent = 'محصول ذخیره نشد. بخش‌های قرمز را درست کنید.';
      const f = bad[0][0], el = f === 'gallery' ? gal.querySelector('[data-upload]') : f === 'packs' ? packs.querySelector('input') : $(f === 'min' ? '[data-min]' : `[data-f="${f}"]`);
      el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); return;
    }
    const clean = saveProduct({ ...p, name: p.name.trim(), code: p.code.trim(), text: p.text.trim(), brand: (p.brand ?? '').trim(), use: p.birds.map(b => birds[b]).join('، '), packs: p.packs.map(({ unit, fresh, ...k }) => k) });
    draft = null; toast(old ? 'تغییرها ذخیره شد' : 'محصول ساخته شد'); location.hash = `#/products/${clean.slug}`;
  };
}
