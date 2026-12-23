// Turning rows of a sheet into products. No DOM in here.
//
//  - The first row with a "name" column is the heading. Columns may come in any order; unknown ones are ignored and reported.
//  - A row with the code of a product changes that product; without a code, the name is used. Anything else is a new product.
//  - An empty cell leaves a product as it is. A dash in a price column adds the pack without a price.
//  - Stock is never imported: it only comes from documents.
import { LOOSE, isBag } from './core.js';
import { problems, withCodes, nextCode } from './products-core.js';
import { latin, num, packName, readAmount, weight } from '../../assets/format.js';
import { plain } from '../../assets/search.js';

const fold = s => plain(latin(s ?? '')).trim();
const fields = { name: ['نام محصول', 'نام', 'محصول'], code: ['کد', 'کد محصول'], brand: ['برند', 'مارک'], kind: ['دسته', 'دسته بندی'], birds: ['مناسب برای', 'پرنده', 'پرنده ها'], text: ['توضیح', 'توضیحات'], min: ['حداقل موجودی', 'حداقل موجودی کیلو'] };
const known = new Map(Object.entries(fields).flatMap(([k, names]) => names.map(n => [fold(n), k])));
/** What a heading means: a field, { price: 'loose' | 'wholesale' | grams }, or null. */
export function columnOf(title) {
  const t = fold(title), field = known.get(t);
  if (field) return field;
  if (t.includes(fold('عمده'))) return { price: 'wholesale' };
  if (t.includes(fold('فله'))) return { price: 'loose' };
  const size = latin(title ?? '').toLowerCase().replace(/[٫/]/g, '.').match(/(\d+(?:\.\d+)?)\s*(گرم|کیلو|kg|g)/);
  return size ? { price: Math.round(Number(size[1]) * (/^(گرم|g)$/.test(size[2]) ? 1 : 1000)) } : null;
}

const packTitle = g => isBag(g) ? `قیمت هر کیلو، ${packName(g)}` : `قیمت ${packName(g)}`;
/** The sheet to fill in: headings, then a row for each product. Prices are as in the panel: per pack, or per kilo for bags and loose goods. */
export function sheetOf(products, kinds, birds, sizes = [...new Set(products.flatMap(p => p.packs.map(k => k.g)))].sort((a, b) => a - b)) {
  const price = (perKg, g) => perKg ? Math.round(g && !isBag(g) ? perKg * g / 1000 : perKg) : '-';
  return [['کد', 'نام محصول', 'برند', 'دسته', 'مناسب برای', ...sizes.map(packTitle), 'قیمت هر کیلو فله', 'قیمت هر کیلو عمده', 'حداقل موجودی', 'توضیح'],
    ...products.map(p => [p.code, p.name, p.brand ?? '', kinds[p.kind] ?? '', p.birds.map(b => birds[b]).join('، '), ...sizes.map(g => { const k = p.packs.find(k => k.g === g); return k ? price(k.perKg, g) : ''; }), p.loose.perKg && p.loose.on !== false ? price(p.loose.perKg) : '', p.wholesale ? price(p.wholesale) : '', p.min ? p.min / 1000 : '', p.text ?? ''])];
}

/**
 * Works out what a sheet would do, without doing it. Gives { rows, kinds, birds, unknown, error }:
 * `rows` are { line, status: 'new' | 'change' | 'same' | 'bad', p, old, notes }, `kinds` and `birds` the lists with the new names added.
 */
export function readSheet(sheet, { products, docs, kinds, birds, id = i => `i${Date.now().toString(36)}${i}` }) {
  const at = sheet.slice(0, 15).findIndex(r => r.some(c => known.get(fold(c)) === 'name'));
  if (at < 0) return { error: 'ستون «نام محصول» پیدا نشد. از فایل نمونه استفاده کنید.' };
  const heads = sheet[at].map(columnOf), unknown = sheet[at].filter((t, i) => t.trim() && !heads[i]);
  const twice = heads.find((h, i) => h && heads.findIndex(x => JSON.stringify(x) === JSON.stringify(h)) < i);
  if (twice) return { error: `ستون «${sheet[at][heads.lastIndexOf(twice)] || sheet[at].find((t, i) => JSON.stringify(heads[i]) === JSON.stringify(twice))}» دو بار آمده است.` };
  const lists = { kinds: { ...kinds }, birds: { ...birds } }, all = [...products], rows = [], seen = new Map();
  const named = (which, name) => { const hit = Object.entries(lists[which]).find(([, n]) => fold(n) === fold(name)); if (hit) return hit[0]; const key = `${which[0]}${id(Object.keys(lists[which]).length)}`; lists[which][key] = name.trim(); return key; };

  sheet.slice(at + 1).forEach((r, n) => {
    if (!r.some(c => c.trim())) return;
    const line = at + n + 2, notes = [], bad = [], get = k => { const i = heads.indexOf(k); return i < 0 ? '' : (r[i] ?? '').trim(); };
    const code = latin(get('code')), name = get('name').replace(/\s+/g, ' ');
    const old = (code ? products.find(p => fold(p.code) === fold(code)) : products.find(p => fold(p.name) === fold(name))) ?? null;
    const p = old ? structuredClone(old) : { slug: `p${id(n)}`, code: code || nextCode(all), name: '', brand: '', kind: '', birds: [], text: '', use: '', contents: '', tone: 'green', active: true, site: false, gallery: [], packs: [], loose: { code: '', photo: null } };
    if (name) p.name = name;
    if (get('brand')) p.brand = get('brand');
    if (get('text')) p.text = get('text');
    if (get('min')) { const m = readAmount(get('min')); if (m >= 0) p.min = Math.round(m * 1000); else bad.push('حداقل موجودی عدد نیست.'); }
    heads.forEach((h, i) => {
      const cell = (r[i] ?? '').trim(); if (!h?.price || !cell) return;
      const g = typeof h.price === 'number' ? h.price : LOOSE, none = /^[-–—ـ]+$/.test(cell), typed = none ? 0 : readAmount(cell.replace(/تومان/, '')), title = sheet[at][i].trim();
      if (!none && !(typed > 0)) { bad.push(`«${title}» عدد نیست.`); return; }
      const now = g && !isBag(g) ? typed / g * 1000 : typed, was = h.price === 'loose' ? p.loose : h.price === 'wholesale' ? { perKg: p.wholesale } : p.packs.find(k => k.g === g);
      // The same price as shown must not change the stored one, which may carry a fraction.
      const shown = was?.perKg ? Math.round(g && !isBag(g) ? was.perKg * g / 1000 : was.perKg) : 0, same = was && (none || shown === typed);
      if (same && (was.on ?? true)) return;
      if (h.price === 'loose') Object.assign(p.loose, { perKg: now, on: true }); else if (h.price === 'wholesale') p.wholesale = now;
      else if (was) { was.on = true; if (!same) was.perKg = now; }
      else { p.packs.push({ g, code: '', photo: p.gallery[0] ?? null, on: true, site: !!old?.site, ...(now ? { perKg: now } : {}) }); if (old) notes.push(`${packName(g)} اضافه می‌شود`); }
      if (old && !same && was) notes.push(`${h.price === 'loose' ? 'فله' : h.price === 'wholesale' ? 'عمده' : weight(g)}: ${shown ? `از ${num(shown)}` : 'بی‌قیمت'} به ${num(typed)}`);
    });
    // Categories and birds are only added for rows that will be saved.
    const kind = get('kind');
    if (!old && !kind) bad.push('دسته را بنویسید.');
    const birdsHere = get('birds').split(/[،,;؛\n]/).map(x => x.trim()).filter(Boolean);
    const first = seen.get(p.slug) ?? (name && seen.get(fold(name)));
    if (first) bad.push(`تکرار ردیف ${first} است.`); else { seen.set(p.slug, line); if (name) seen.set(fold(name), line); }
    const full = withCodes({ ...p, kind: p.kind || 'x' });
    if (!first) bad.push(...problems(full, all, docs, old).map(x => x[1]));
    if (bad.length) { rows.push({ line, status: 'bad', p: full, old, notes: [...new Set(bad)] }); return; }
    if (kind) full.kind = named('kinds', kind);
    if (birdsHere.length) full.birds = [...new Set(birdsHere.map(b => named('birds', b)))];
    if (old) {
      if (full.name !== old.name) notes.unshift(`نام: ${full.name}`);
      for (const [k, t] of [['brand', 'برند'], ['kind', 'دسته'], ['birds', '«مناسب برای»'], ['text', 'توضیح'], ['min', 'حداقل موجودی']]) if (JSON.stringify(full[k]) !== JSON.stringify(old[k])) notes.push(`${t} عوض می‌شود`);
      all[all.findIndex(x => x.slug === old.slug)] = full;
    } else all.push(full);
    rows.push({ line, status: !old ? 'new' : notes.length ? 'change' : 'same', p: full, old, notes });
  });
  return rows.length ? { rows, unknown, ...lists } : { error: 'فایل ردیفی برای خواندن ندارد.' };
}
