// A return or a correction of one confirmed invoice. Each is a document of its own, linked to the invoice by `ref`:
//   back/in-N   goods go back to the supplier
//   fix/in-N    a purchase was recorded wrongly
//   back/out-N  goods come back from a customer; sound ones are available again, damaged ones are waste
import { docById, docs, bySlug, warehouses, freeNow, record, can, mine } from './data.js';
import { gramsOf, cost, weightOf, plausible, isBag } from './core.js';
import { standing, fixLine, extraPerKg } from './buying-core.js';
import { paidShare } from './orders-core.js';
import { amount, typed, typedInt, kilo, money, num, fa, packName, contents, changes, esc, toast, empty, field, goodRow, goodsCard, formPage } from './ui.js';

const texts = {
  supplier: ['مرجوعی به تأمین‌کننده', 'مبلغ برگشتی', 'مثلاً رطوبت بار', 'ثبت مرجوعی', 'مرجوعی ثبت شد و موجودی کم شد'],
  fix: ['اصلاح فاکتور خرید', 'تغییر مبلغ', 'مثلاً اشتباه در شمارش', 'ثبت اصلاح', 'اصلاح ثبت شد'],
  customer: ['مرجوعی از مشتری', 'مبلغ برگشتی', 'مثلاً پاره شدن بسته', 'ثبت مرجوعی', 'مرجوعی ثبت شد'],
};

export function amend(main, arg) {
  const [act, id] = arg.split('/'), d = docById(id), how = act === 'fix' ? 'fix' : id.startsWith('out') ? 'customer' : 'supplier', fix = how === 'fix', sale = how === 'customer';
  if (!d || !mine(d) || !can(sale ? 'out' : 'in') || (!sale && !can('cost'))) { main.innerHTML = empty('این فاکتور پیدا نشد'); return; }
  const [title, sumName, hint, button, done] = texts[how], was = standing(docs(), d), share = sale ? paidShare(d) : 1;
  const none = l => l.units.map(u => ({ ...u, n: 0, g: 0 }));
  const st = was.map(l => fix ? { units: l.units.map(u => ({ ...u })), loose: l.loose, perKg: l.perKg } : { units: none(l), loose: 0, bad: none(l), badLoose: 0 });
  const have = (l, u) => freeNow(d.wh, l.slug).units.find(x => x.size === u.size)?.n ?? 0;
  let note = '';

  const fields = l => {
    const list = l.units.filter(u => u.n > 0), loose = fix ? !l.size : l.loose > 0;
    // Bags are counted and weighed. Until a weight is typed, a return uses the average of this invoice.
    const one = (u, tag, text, n, unitText) => field(`${packName(u.size)}${text}`, amount(`data-u="${u.size}"${tag}`, n, unitText, `${packName(u.size)}${text}`)) + (isBag(u.size) ? field(`وزن کل${text}`, amount(`data-w="${u.size}"${tag}`, fix ? u.g / 1000 : 0, 'کیلو', `وزن کل${text}`)) : '');
    if (sale) return list.map(u => one(u, '', '، سالم', 0, `از ${num(u.n)}`) + one(u, ' data-bad', '، ضایعات', 0, `از ${num(u.n)}`)).join('')
      + (loose ? field('فله، سالم', amount('data-loose', 0, `از ${kilo(l.loose)}`, 'فله سالم به کیلو')) + field('فله، ضایعات', amount('data-loose data-bad', 0, `از ${kilo(l.loose)}`, 'فله ضایعات به کیلو')) : '');
    return list.map(u => one(u, '', '', fix ? u.n : 0, fix ? 'عدد' : `از ${num(Math.min(u.n, have(l, u)))}`)).join('')
      + (loose ? field('فله', amount('data-loose', fix ? l.loose / 1000 : 0, fix ? 'کیلو' : `از ${kilo(Math.min(l.loose, freeNow(d.wh, l.slug).loose))}`, 'وزن فله به کیلو')) : '')
      + (fix ? field('قیمت خرید هر کیلو', amount('data-price', Math.round(l.perKg), 'تومان', 'قیمت خرید هر کیلو')) : '');
  };
  main.innerHTML = formPage({ back: [id, `فاکتور ${sale ? 'فروش' : 'خرید'} ${fa(d.no)}`], title, sub: `${esc(d.party)}، ${warehouses[d.wh]}`, cards: goodsCard('', d.wh),
    sum: [['وزن', 'data-g'], ...(sale ? [['ضایعات', 'data-b']] : []), [sumName, 'data-m']], extra: `${field('علت', `<input data-note autocomplete="off" placeholder="${hint}">`)}<p class="hint">${sale ? 'کالای سالم به موجودی در دسترس برمی‌گردد. ضایعات به موجودی اضافه نمی‌شود.' : 'خود فاکتور تغییر نمی‌کند. این سند به آن وصل می‌شود.'}</p>`, save: button });
  const $ = s => main.querySelector(s), list = $('[data-lines]');
  $('[data-find]').remove();
  list.innerHTML = was.map((l, i) => goodRow(i, l.slug, { drop: false, fields: fields(l) || '<p class="hint">همه این ردیف قبلاً برگشته است.</p>' })).join('');
  const signed = (g, f) => `<bdi>${g > 0 ? 'اضافه ' : g < 0 ? 'کم ' : ''}${f(Math.abs(g))}</bdi>`;

  // One result per line: { line } to record, { wrong } when it cannot be, or {} when untouched.
  const work = () => was.map((l, i) => {
    const x = st[i], all = [...x.units, ...(x.bad ?? [])];
    if (all.some(u => !Number.isInteger(u.n) || u.n < 0 || !(u.g >= 0)) || !(x.loose >= 0) || !((x.badLoose ?? 0) >= 0) || (fix && !(x.perKg > 0))) return { wrong: 'عددها را درست بنویسید.' };
    if (fix) {
      const line = fixLine(i, l, x, extraPerKg(d)); if (!line) return {};
      if (x.units.some(u => u.n && !plausible(u.size, u.n, u.g))) return { wrong: 'وزن با تعداد کیسه‌ها جور نیست.' };
      if (line.units.some(u => -u.n > have(l, u)) || -line.loose > freeNow(d.wh, l.slug).loose) return { wrong: 'این مقدار دیگر در دسترس نیست و نمی‌شود کم کرد.' };
      const g = gramsOf(line.units, line.loose);
      return { g, m: line.total, line, text: changes(line.units, line.loose) || 'فقط قیمت' };
    }
    const g = gramsOf(all, x.loose + x.badLoose); if (!g) return {};
    const over = x.units.some((u, k) => u.n + x.bad[k].n > l.units[k].n) || x.loose + x.badLoose > l.loose;
    if (all.some(u => u.n && !plausible(u.size, u.n, u.g))) return { wrong: 'وزن با تعداد کیسه‌ها جور نیست.' };
    if (over || g > gramsOf(l.units, l.loose)) return { wrong: 'بیشتر از مقدار این فاکتور است.' };
    if (!sale && (x.units.some(u => u.n > have(l, u)) || x.loose > freeNow(d.wh, l.slug).loose)) return { wrong: 'بیشتر از موجودی در دسترس است.' };
    const clean = list => list.filter(u => u.n).map(({ own, ...u }) => u), units = clean(x.units), bad = clean(x.bad), b = gramsOf(bad, x.badLoose), m = Math.round(cost(g, l.perKg) * share);
    return { g, b, m, line: { slug: l.slug, line: i, units, loose: x.loose, ...(sale ? { bad, badLoose: x.badLoose } : {}), perKg: l.perKg, total: m }, text: [contents(units, x.loose), contents(bad, x.badLoose)].map((t, k) => (k ? bad.length || x.badLoose : units.length || x.loose) ? `${t}${k ? ' ضایعات' : ''}` : '').filter(Boolean).join('، ') };
  });
  const sync = () => {
    const w = work(), sum = k => w.reduce((s, x) => s + (x[k] ?? 0), 0);
    w.forEach((x, i) => { const p = list.children[i].querySelector('[data-plan]'); p.innerHTML = x.wrong ?? x.text ?? 'بدون تغییر'; p.classList.toggle('bad', !!x.wrong); });
    $('[data-g]').innerHTML = fix ? signed(sum('g'), kilo) : kilo(sum('g')); $('[data-m]').innerHTML = fix ? signed(sum('m'), money) : money(sum('m'));
    if (sale) $('[data-b]').textContent = kilo(sum('b'));
    return w;
  };
  sync();
  main.oninput = e => {
    const el = e.target, i = el.closest('[data-i]')?.dataset.i, x = st[i], bad = 'bad' in el.dataset; $('[data-msg]').textContent = '';
    if (el.matches('[data-note]')) { note = el.value; return; }
    if (!x) return;
    const size = Number(el.dataset.u ?? el.dataset.w), u = size && (bad ? x.bad : x.units).find(u => u.size === size);
    if (el.dataset.w) { u.own = el.value.trim() !== ''; u.g = Math.round(typed(el) * 1000); }
    else if (el.dataset.u) u.n = typedInt(el);
    if (u && !u.own) {
      // For a correction the invoice's own average fills in; nobody has to weigh what is only miscounted.
      const from = was[i].units.find(k => k.size === size); u.g = u.n > 0 ? isBag(size) ? weightOf(from, u.n) : u.n * size : 0;
      const box = el.closest('[data-i]').querySelector(`[data-w="${size}"]${bad ? '[data-bad]' : ':not([data-bad])'}`); if (box && box !== el) box.value = u.g ? num(u.g / 1000) : ''; else if (box) box.placeholder = num(u.g / 1000);
    }
    if (el.matches('[data-loose]')) x[bad ? 'badLoose' : 'loose'] = Math.round(typed(el) * 1000);
    else if (el.matches('[data-price]')) x.perKg = typed(el) === Math.round(was[i].perKg) ? was[i].perKg : typed(el);
    sync();
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), msg = $('[data-msg]'), wrong = w.findIndex(x => x.wrong);
    if (wrong >= 0) { msg.textContent = `${bySlug[was[wrong].slug]?.name}: ${w[wrong].wrong}`; list.children[wrong].querySelector('input')?.focus(); return; }
    const lines = w.filter(x => x.line).map(x => x.line);
    if (!lines.length) { msg.textContent = 'هنوز چیزی تغییر نکرده است.'; list.querySelector('input')?.focus(); return; }
    if (!note.trim()) { msg.textContent = 'علت را بنویسید.'; $('[data-note]').focus(); return; }
    const who = sale ? { customer: d.customer } : { supplier: d.supplier };
    if (!record({ type: fix ? 'fix' : 'back', ...(fix ? {} : { dir: sale ? 'in' : 'out' }), ref: id, wh: d.wh, ...who, party: d.party, at: Date.now(), note: note.trim(), lines })) { msg.textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    toast(done); location.hash = `#/${id}`;
  };
}
