// Transfers between warehouses, and repacking bags into small packs.
import { bySlug, warehouses, whIds, freeNow, byDate, record, receive } from './data.js';
import { gramsOf, countOf, docGrams, unit, BAG_FROM } from './core.js';
import { ic, whSelect, select, amount, typed, typedInt, kilo, weight, num, fa, pic, contents, packName, choose, toast, empty, pager, ago, time, esc } from './ui.js';

const PER = 15;
let movePage = 0, packPage = 0;

export function moves(main) {
  const all = byDate(['move']), pages = Math.ceil(all.length / PER); movePage = Math.max(0, Math.min(movePage, pages - 1));
  main.innerHTML = `<div class="head"><div><h1>جابه‌جایی</h1><p>بین انبارها، با وزن و تعداد</p></div><a class="btn green" href="#/moves/new">${ic('plus')}جابه‌جایی تازه</a></div>
    <ul class="trips">${all.slice(movePage * PER, (movePage + 1) * PER).map(d => `<li class="card${d.received ? '' : ' wait'}">
      <div class="way"><b>${warehouses[d.wh]}</b><i>${ic('truck')}</i><b>${warehouses[d.to]}</b></div>
      <div class="load">${d.lines.map(l => `<p>${pic(l.slug)}<span><b>${esc(bySlug[l.slug].name)}، ${kilo(gramsOf(l.units, l.loose))}</b><small>${contents(l.units, l.loose)}</small></span></p>`).join('')}</div>
      <div class="state"><small>ارسال ${ago(d.at)}، ${time(d.at)}</small>${d.received ? `<span class="chip cash">${ic('check')}رسید ${ago(d.received)}</span>` : `<button type="button" class="btn yellow" data-got="${d.id}">تأیید رسید</button>`}</div></li>`).join('') || empty('هنوز جابه‌جایی ثبت نشده')}</ul>${pager(movePage, pages)}`;
  main.onclick = e => {
    const g = e.target.closest('[data-got]'), p = e.target.closest('[data-page]');
    if (g) { receive(g.dataset.got); toast('رسید ثبت شد و کالا به موجودی انبار مقصد رفت'); moves(main); }
    if (p) { movePage = Number(p.dataset.page); moves(main); scrollTo(0, 0); }
  };
}

let trip;
export function moveForm(main) {
  trip ??= { wh: 'main', to: 'shop', lines: [] };
  const f = trip, cell = l => freeNow(f.wh, l.slug);
  const key = u => `${u.size}:${u.w}`;
  const read = l => ({ units: cell(l).units.map(u => unit(u.size, u.w, l.n[key(u)] || 0)).filter(u => u.n), loose: Math.round((l.loose || 0) * 1000) });
  const wrong = l => cell(l).units.some(u => { const n = l.n[key(u)] ?? 0; return !(n >= 0) || n > u.n; }) || !(l.loose >= 0) || Math.round(l.loose * 1000) > cell(l).loose;
  main.innerHTML = `<form class="entry" novalidate><div class="head"><div><a class="back" href="#/moves">${ic('chevron-right')}جابه‌جایی‌ها</a><h1>جابه‌جایی تازه</h1></div></div>
    <div class="cols"><div><section class="card fields two"><label class="f">از${whSelect('data-from', f.wh)}</label><label class="f">به${whSelect('data-to', f.to)}</label></section>
      <section class="card goods"><ul class="moving" data-lines></ul><button type="button" class="add" data-add>${ic('plus')}افزودن کالا</button></section></div>
    <aside class="card bill"><h2>بار</h2><dl><div><dt>وزن</dt><dd data-g></dd></div><div><dt>کیسه و بسته</dt><dd data-n></dd></div></dl><p class="hint">کالا تا تأیید رسید، در راه حساب می‌شود.</p><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit">ثبت خروج بار</button></aside></div></form>`;
  const $ = s => main.querySelector(s), ul = $('[data-lines]');
  const sync = () => {
    f.lines.forEach((l, i) => { const r = read(l), p = ul.children[i].querySelector('[data-plan]'); p.textContent = wrong(l) ? 'بیشتر از موجودی این انبار است، یا عدد درست نیست.' : kilo(gramsOf(r.units, r.loose)); p.classList.toggle('bad', wrong(l)); });
    const all = f.lines.map(read);
    $('[data-g]').textContent = kilo(all.reduce((s, r) => s + gramsOf(r.units, r.loose), 0)); $('[data-n]').textContent = num(all.reduce((s, r) => s + countOf(r.units), 0));
  };
  const draw = () => {
    ul.innerHTML = f.lines.map((l, i) => { const c = cell(l); return `<li data-i="${i}">${pic(l.slug)}<div class="what"><b>${esc(bySlug[l.slug].name)}</b><small data-plan></small></div><button type="button" class="icon" data-del aria-label="حذف ${esc(bySlug[l.slug].name)}">${ic('trash-2')}</button>
      <div class="picks">${[...c.units].sort((a, b) => b.size - a.size || b.w - a.w).map(u => `<label class="f">${packName(u.w)}${amount(`data-u="${key(u)}"`, l.n[key(u)], `از ${num(u.n)}`, packName(u.w))}</label>`).join('')}<label class="f">فله${amount('data-loose', l.loose, `از ${kilo(c.loose)}`, 'وزن فله به کیلو')}</label></div></li>`; }).join('');
    ul.hidden = !f.lines.length; sync();
  };
  draw();
  const add = async () => { const slug = await choose(f.wh, f.lines.map(l => l.slug)); if (!slug) return $('[data-add]').focus(); f.lines.push({ slug, n: {}, loose: 0 }); draw(); ul.lastElementChild.querySelector('input').focus(); };
  main.onclick = e => { if (e.target.closest('[data-add]')) return add(); if (e.target.closest('[data-del]')) { f.lines.splice(e.target.closest('[data-i]').dataset.i, 1); draw(); $('[data-add]').focus(); } };
  main.oninput = e => { const l = f.lines[e.target.closest('[data-i]')?.dataset.i]; if (!l) return; $('[data-msg]').textContent = ''; if (e.target.dataset.u) l.n[e.target.dataset.u] = typedInt(e.target); else l.loose = typed(e.target); sync(); };
  main.onchange = e => {
    if (e.target.matches('[data-from]')) { const old = f.wh; f.wh = e.target.value; if (f.to === f.wh) f.to = old; f.lines.forEach(l => { l.n = {}; l.loose = 0; }); moveForm(main); $('[data-from]').focus(); }
    if (e.target.matches('[data-to]')) { const old = f.to; f.to = e.target.value; if (f.to === f.wh) { f.wh = old; f.lines.forEach(l => { l.n = {}; l.loose = 0; }); } moveForm(main); $('[data-to]').focus(); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault();
    const lines = f.lines.map(l => ({ slug: l.slug, ...read(l) })), msg = $('[data-msg]');
    if (!lines.length) { msg.textContent = 'دست‌کم یک کالا اضافه کنید.'; return $('[data-add]').focus(); }
    const i = f.lines.findIndex((l, k) => wrong(l) || !gramsOf(lines[k].units, lines[k].loose));
    if (i >= 0) { msg.textContent = `تعداد یا وزن ${bySlug[f.lines[i].slug].name} را درست کنید.`; return ul.children[i].querySelector('input').focus(); }
    if (!record({ type: 'move', wh: f.wh, to: f.to, at: Date.now(), received: null, lines })) { msg.textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    trip = null; toast('بار از انبار خارج شد و منتظر رسید است'); location.hash = '#/moves';
  };
}

export function packs(main) {
  const all = byDate(['pack']), pages = Math.ceil(all.length / PER); packPage = Math.max(0, Math.min(packPage, pages - 1));
  main.innerHTML = `<div class="head"><div><h1>بسته‌بندی</h1><p>باز کردن کیسه و پر کردن بسته، با افت وزن</p></div><a class="btn green" href="#/packs/new">${ic('plus')}بسته‌بندی تازه</a></div>
    <ul class="trips">${all.slice(packPage * PER, (packPage + 1) * PER).map(d => d.lines.map(l => `<li class="card">
      <div class="load"><p>${pic(l.slug)}<span><b>${esc(bySlug[l.slug].name)}</b><small>${warehouses[d.wh]}، ${ago(d.at)} ${time(d.at)}</small></span></p></div>
      <div class="turn"><span>${contents(l.units, l.loose)}</span>${ic('arrow-left')}<span><b>${contents(l.made)}</b>${l.madeLoose ? `<small>${weight(l.madeLoose)} برگشت به فله</small>` : ''}</span></div>
      <div class="state">${l.waste ? `<span class="chip bad">افت ${weight(l.waste)}</span>` : '<span class="chip cash">بدون افت</span>'}</div></li>`).join('')).join('') || empty('هنوز بسته‌بندی ثبت نشده')}</ul>${pager(packPage, pages)}`;
  main.onclick = e => { const p = e.target.closest('[data-page]'); if (p) { packPage = Number(p.dataset.page); packs(main); scrollTo(0, 0); } };
}

let job;
export const dropMoves = () => { trip = job = null; };
export function packForm(main) {
  job ??= { wh: 'shop', slug: null, from: null, n: 1, size: null, made: 0, waste: 0 };
  const f = job, c = f.slug && freeNow(f.wh, f.slug);
  const bags = c ? c.units.filter(u => u.size >= BAG_FROM && u.n) : [];
  const sources = c ? [...bags.map(u => [`${u.size}:${u.w}`, `${packName(u.w)} (${num(u.n)} موجود)`]), ...(c.loose ? [['loose', `فله (${kilo(c.loose)} موجود)`]] : [])] : [];
  if (!sources.some(s => s[0] === f.from)) f.from = sources[0]?.[0] ?? null;
  const sizes = f.slug ? bySlug[f.slug].packs.filter(k => k.on).map(k => k.g).filter(g => g < BAG_FROM) : [];
  if (!sizes.includes(f.size)) f.size = sizes.at(-1) ?? null;
  const u = bags.find(x => `${x.size}:${x.w}` === f.from), loose = f.from === 'loose';
  const sum = () => {
    const taken = Math.round(loose ? f.n * 1000 : u ? u.w * f.n : 0), made = f.size * f.made, waste = Math.round(f.waste * 1000), left = taken - made - waste;
    const bad = !(f.n > 0) || (!loose && !Number.isInteger(f.n)) ? 'مقدار برداشت را بنویسید.' : (loose ? taken > c.loose : f.n > u.n) ? 'برداشت از موجودی بیشتر است.' : !(f.made > 0) ? 'تعداد بسته‌های پر شده را بنویسید.' : !(f.waste >= 0) ? 'افت را با عدد بنویسید.' : left < 0 ? `${weight(-left)} بیشتر از برداشت است.` : '';
    return { taken, made, waste, left, bad };
  };
  main.innerHTML = `<form class="entry" novalidate><div class="head"><div><a class="back" href="#/packs">${ic('chevron-right')}بسته‌بندی‌ها</a><h1>بسته‌بندی تازه</h1></div></div>
    <div class="cols"><section class="card fields pack"><label class="f">انبار${whSelect('data-wh', f.wh)}</label>
      <div class="f">کالا<button type="button" class="field-btn" data-choose>${f.slug ? `<span>${esc(bySlug[f.slug].name)}</span>` : '<span class="ph">انتخاب کالا</span>'}${ic('chevron-down')}</button></div>
      ${!f.slug ? '' : !sources.length ? `<p class="msg wide">کیسه یا فله این کالا در ${warehouses[f.wh]} نیست.</p>` : `<label class="f">برداشت از${select('data-from', sources, f.from)}</label><label class="f">${loose ? 'وزن برداشت' : 'تعداد کیسه'}${amount('data-n', f.n, loose ? 'کیلو' : 'کیسه', 'مقدار برداشت')}</label>
      <label class="f">پر کردن در${select('data-size', sizes.map(g => [g, packName(g)]), f.size)}</label><label class="f">تعداد پر شده${amount('data-made', f.made, 'بسته', 'تعداد بسته پر شده')}</label>
      <label class="f">افت${amount('data-waste', f.waste, 'کیلو', 'افت وزن')}</label>`}</section>
    <aside class="card bill"><h2>حساب وزن</h2><dl><div><dt>برداشت</dt><dd data-taken>۰</dd></div><div><dt>بسته‌ها</dt><dd data-packed>۰</dd></div><div><dt>افت</dt><dd data-lost>۰</dd></div><div><dt>برگشت به فله</dt><dd data-left>۰</dd></div></dl><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit"${sources.length ? '' : ' disabled'}>ثبت بسته‌بندی</button></aside></div></form>`;
  const $ = s => main.querySelector(s);
  const sync = () => { if (!sources.length) return; const s = sum(), show = (k, g) => { $(`[data-${k}]`).textContent = g > 0 ? weight(g) : '۰'; }; show('taken', s.taken); show('packed', s.made); show('lost', s.waste); show('left', s.left); $('[data-msg]').textContent = s.left < 0 ? s.bad : ''; };
  sync();
  main.onclick = async e => { if (e.target.closest('[data-choose]')) { const slug = await choose(f.wh); if (slug) { Object.assign(f, { slug, from: null, size: null, n: 1, made: 0, waste: 0 }); packForm(main); } $('[data-choose]').focus(); } };
  main.oninput = e => { const el = e.target; if (el.matches('[data-n]')) f.n = typed(el); else if (el.matches('[data-made]')) f.made = typedInt(el); else if (el.matches('[data-waste]')) f.waste = typed(el); else return; sync(); };
  main.onchange = e => {
    const el = e.target, k = ['wh', 'from', 'size'].find(x => el.matches(`[data-${x}]`)); if (!k) return;
    f[k] = k === 'size' ? Number(el.value) : el.value; packForm(main); $(`[data-${k}]`)?.focus();
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault();
    const s = sum(); if (s.bad) { $('[data-msg]').textContent = s.bad; return $(s.bad.includes('برداشت') ? '[data-n]' : '[data-made]').focus(); }
    const ok = record({ type: 'pack', wh: f.wh, at: Date.now(), lines: [{ slug: f.slug, units: loose ? [] : [unit(u.size, u.w, f.n)], loose: loose ? s.taken : 0, made: [unit(f.size, f.size, f.made)], madeLoose: s.left, waste: s.waste }] });
    if (!ok) { $('[data-msg]').textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    job = null; toast('بسته‌بندی ثبت شد و موجودی به‌روز است'); location.hash = '#/packs';
  };
}
