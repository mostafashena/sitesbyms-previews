// A return or a correction of one confirmed invoice. Each is a document of its own, linked to the invoice by `ref`:
//   back/in-N   goods go back to the supplier
//   fix/in-N    a purchase was recorded wrongly
//   back/out-N  goods come back from a customer; sound ones are available again, damaged ones are waste
import { docById, docs, bySlug, warehouses, freeNow, record, can, mine } from './data.js';
import { gramsOf, cost, BAG_FROM } from './core.js';
import { standing, fixLine, extraPerKg } from './buying-core.js';
import { paidShare } from './orders-core.js';
import { ic, amount, typed, typedInt, kilo, money, num, fa, packName, contents, esc, toast, empty, field, goodRow, goodsCard, formPage } from './ui.js';

const key = u => `${u.size}:${u.w}`;
const texts = {
  supplier: ['مرجوعی به تأمین‌کننده', 'مبلغ برگشتی', 'مثلاً رطوبت بار', 'ثبت مرجوعی', 'مرجوعی ثبت شد و موجودی کم شد'],
  fix: ['اصلاح فاکتور خرید', 'تغییر مبلغ', 'مثلاً اشتباه در شمارش', 'ثبت اصلاح', 'اصلاح ثبت شد'],
  customer: ['مرجوعی از مشتری', 'مبلغ برگشتی', 'مثلاً پاره شدن بسته', 'ثبت مرجوعی', 'مرجوعی ثبت شد'],
};

export function amend(main, arg) {
  const [act, id] = arg.split('/'), d = docById(id), how = act === 'fix' ? 'fix' : id.startsWith('out') ? 'customer' : 'supplier', fix = how === 'fix', sale = how === 'customer';
  if (!d || !mine(d) || !can(sale ? 'out' : 'in') || (!sale && !can('cost'))) { main.innerHTML = empty('این فاکتور پیدا نشد'); return; }
  const [title, sumName, hint, button, done] = texts[how], was = standing(docs(), d), share = sale ? paidShare(d) : 1;
  const none = l => l.units.map(u => ({ ...u, n: 0 }));
  const st = was.map(l => fix ? { units: l.units.map(u => ({ ...u })), loose: l.loose, perKg: l.perKg } : { units: none(l), loose: 0, bad: none(l), badLoose: 0 });
  const have = (l, u) => freeNow(d.wh, l.slug).units.find(x => key(x) === key(u))?.n ?? 0;
  let note = '';

  const fields = l => {
    const list = l.units.filter(u => u.n > 0), loose = fix ? !l.size : l.loose > 0;
    if (sale) return list.map(u => field(`${packName(u.w)}، سالم`, amount(`data-u="${key(u)}"`, 0, `از ${num(u.n)}`, `${packName(u.w)} سالم`)) + field(`${packName(u.w)}، ضایعات`, amount(`data-u="${key(u)}" data-bad`, 0, `از ${num(u.n)}`, `${packName(u.w)} ضایعات`))).join('')
      + (loose ? field('فله، سالم', amount('data-loose', 0, `از ${kilo(l.loose)}`, 'فله سالم به کیلو')) + field('فله، ضایعات', amount('data-loose data-bad', 0, `از ${kilo(l.loose)}`, 'فله ضایعات به کیلو')) : '');
    return list.map(u => field(packName(u.w), amount(`data-u="${key(u)}"`, fix ? u.n : 0, fix ? `ثبت‌شده ${num(u.n)}` : `از ${num(Math.min(u.n, have(l, u)))}`, packName(u.w)))).join('')
      + (loose ? field('فله', amount('data-loose', fix ? l.loose / 1000 : 0, fix ? 'کیلو' : `از ${kilo(Math.min(l.loose, freeNow(d.wh, l.slug).loose))}`, 'وزن فله به کیلو')) : '')
      + (fix ? field('قیمت خرید هر کیلو', amount('data-price', Math.round(l.perKg), 'تومان', 'قیمت خرید هر کیلو')) : '');
  };
  main.innerHTML = formPage({ back: [id, `فاکتور ${sale ? 'فروش' : 'خرید'} ${fa(d.no)}`], title, sub: `${esc(d.party)}، ${warehouses[d.wh]}`, cards: goodsCard('', d.wh),
    sum: [['وزن', 'data-g'], ...(sale ? [['ضایعات', 'data-b']] : []), [sumName, 'data-m']], extra: `${field('علت', `<input data-note autocomplete="off" placeholder="${hint}">`)}<p class="hint">${sale ? 'کالای سالم به موجودی در دسترس برمی‌گردد. ضایعات به موجودی اضافه نمی‌شود.' : 'خود فاکتور تغییر نمی‌کند. این سند به آن وصل می‌شود.'}</p>`, save: button });
  const $ = s => main.querySelector(s), list = $('[data-lines]');
  $('[data-find]').remove();
  list.innerHTML = was.map((l, i) => goodRow(i, l.slug, { drop: false, fields: fields(l) || '<p class="hint">همه این ردیف قبلاً برگشته است.</p>', foot: fix && l.size ? `<button type="button" class="link" data-odd>${ic('scale')}وزن دیگری هم هست</button>` : '' })).join('');
  const signed = (g, f) => `<bdi>${g > 0 ? 'اضافه ' : g < 0 ? 'کم ' : ''}${f(Math.abs(g))}</bdi>`;

  // One result per line: { line } to record, { wrong } when it cannot be, or {} when untouched.
  const work = () => was.map((l, i) => {
    const x = st[i], all = [...x.units, ...(x.bad ?? [])];
    if (all.some(u => !Number.isInteger(u.n) || u.n < 0 || !(u.w > 0)) || !(x.loose >= 0) || !((x.badLoose ?? 0) >= 0) || (fix && !(x.perKg > 0))) return { wrong: 'عددها را درست بنویسید.' };
    if (fix) {
      const line = fixLine(i, l, x, extraPerKg(d)); if (!line) return {};
      if (line.gone.some(u => u.n > have(l, u)) || line.goneLoose > freeNow(d.wh, l.slug).loose) return { wrong: 'این مقدار دیگر در دسترس نیست و نمی‌شود کم کرد.' };
      const g = gramsOf(line.units, line.loose) - gramsOf(line.gone, line.goneLoose);
      return { g, m: line.total, line, text: g ? signed(g, kilo) : 'فقط قیمت' };
    }
    const g = gramsOf(all, x.loose + x.badLoose); if (!g) return {};
    const over = x.units.some((u, k) => u.n + x.bad[k].n > l.units[k].n) || x.loose + x.badLoose > l.loose;
    if (over) return { wrong: 'بیشتر از مقدار این فاکتور است.' };
    if (!sale && (x.units.some(u => u.n > have(l, u)) || x.loose > freeNow(d.wh, l.slug).loose)) return { wrong: 'بیشتر از موجودی در دسترس است.' };
    const units = x.units.filter(u => u.n), bad = x.bad.filter(u => u.n), b = gramsOf(bad, x.badLoose), m = Math.round(cost(g, l.perKg) * share);
    return { g, b, m, line: { slug: l.slug, line: i, units, loose: x.loose, ...(sale ? { bad, badLoose: x.badLoose } : {}), perKg: l.perKg, total: m }, text: contents([...units, ...bad], x.loose + x.badLoose) };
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
    if (el.dataset.u) (bad ? x.bad : x.units).find(u => key(u) === el.dataset.u).n = typedInt(el);
    else if (el.dataset.new) { const u = x.units[el.dataset.new]; if (el.dataset.part === 'n') u.n = typedInt(el); else u.w = Math.round(typed(el) * 1000); }
    else if (el.matches('[data-loose]')) x[bad ? 'badLoose' : 'loose'] = Math.round(typed(el) * 1000);
    else if (el.matches('[data-price]')) x.perKg = typed(el) === Math.round(was[i].perKg) ? was[i].perKg : typed(el);
    sync();
  };
  main.onclick = e => {
    const b = e.target.closest('[data-odd]'); if (!b) return;
    const li = b.closest('[data-i]'), i = li.dataset.i, size = was[i].size, bag = size >= BAG_FROM, at = st[i].units.push({ size, w: bag ? size - 1000 : size, n: 0 }) - 1;
    b.insertAdjacentHTML('beforebegin', `<div class="odd">${amount(`data-new="${at}" data-part="n"`, 0, bag ? 'کیسه' : 'بسته', 'تعداد')}<span>با وزن</span>${amount(`data-new="${at}" data-part="w"`, st[i].units[at].w / 1000, 'کیلو', 'وزن واقعی')}</div>`);
    li.querySelector(`[data-new="${at}"]`).focus();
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
