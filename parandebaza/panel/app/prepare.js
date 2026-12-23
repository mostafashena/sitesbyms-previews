// The storekeeper chooses the real bags of an order, completes the weight, and confirms the sending.
import { orderById, bySlug, warehouses, freeNow, sendOrder, mine } from './data.js';
import { gramsOf, unit, BAG_FROM } from './core.js';
import { pickAll, checkPick, orderedGrams } from './orders-core.js';
import { ic, amount, typed, typedInt, kilo, weight, num, fa, contents, packName, esc, toast, empty, ago, time, sources, field, goodRow, goodsCard, formPage } from './ui.js';

const key = u => `${u.size}:${u.w}`;

export function prepare(main, id) {
  const o = orderById(id);
  if (!o || o.status !== 'queue' || !mine(o)) { main.innerHTML = empty('این سفارش در صف ارسال نیست'); return; }
  let wh = o.wh, chosen = [];
  const free = slug => freeNow(wh, slug, id);
  const suggest = () => { chosen = pickAll(o.lines, free).map(x => ({ units: x.units, loose: x.loose })); };
  chosen = o.lines.map(l => ({ units: l.units.map(u => ({ ...u })), loose: l.loose }));

  main.innerHTML = formPage({ back: [id, `سفارش ${fa(o.no)}`], title: 'آماده‌سازی و ارسال', sub: `${esc(o.party)}، ${sources[o.source]}، ${ago(o.at)} ${time(o.at)}`, cards: goodsCard('ارسال از', wh, 'برای هر کالا، تعداد کیسه‌ها و بسته‌هایی را که واقعاً می‌فرستید بنویسید. وزن باید کامل باشد.'),
    sum: [['وزن سفارش', 'data-want'], ['وزن انتخاب‌شده', 'data-g']], extra: `<button type="button" class="btn soft wide" data-auto>${ic('rotate-ccw')}پیشنهاد خودکار</button>`, save: 'تأیید ارسال' });
  const $ = s => main.querySelector(s), ul = $('[data-lines]');
  $('[data-find]').remove(); $('[data-want]').textContent = kilo(o.lines.reduce((s, l) => s + orderedGrams(l), 0));

  const work = () => { const cells = {}; return o.lines.map((l, i) => checkPick(cells[l.slug] ??= free(l.slug), l, chosen[i])); };
  const sync = () => {
    const w = work();
    w.forEach((x, i) => {
      const li = ul.children[i], p = li.querySelector('[data-plan]'), fill = li.querySelector('[data-fill]');
      p.textContent = x.bad === 'number' ? 'عددها را درست بنویسید.' : x.bad ? 'بیشتر از موجودی در دسترس است.' : x.diff > 0 ? `${weight(x.diff)} کم است` : x.diff < 0 ? `${weight(-x.diff)} بیشتر از سفارش است` : `کامل است${x.opened.length ? `، با باز کردن ${contents(x.opened)}` : ''}`;
      p.classList.toggle('bad', !!(x.bad || x.diff));
      if (fill) fill.hidden = !(x.diff > 0) || !!x.bad;
    });
    $('[data-g]').textContent = kilo(w.reduce((s, x) => s + (x.bad === 'number' ? 0 : gramsOf(x.units, x.loose)), 0));
    return w;
  };
  const draw = () => {
    ul.innerHTML = o.lines.map((l, i) => {
      const c = free(l.slug), heavy = !l.size || l.size >= BAG_FROM, list = c.units.filter(u => heavy ? u.size >= BAG_FROM : u.size === l.size), n = u => chosen[i].units.find(x => key(x) === key(u))?.n ?? 0;
      return goodRow(i, l.slug, { drop: false, sub: `سفارش: ${l.size ? `${num(l.n)} ${packName(l.size)}` : kilo(l.g)}`,
        fields: list.map(u => field(packName(u.w), amount(`data-u="${key(u)}"`, n(u), `از ${num(u.n)}`, packName(u.w)))).join('') + (heavy ? field('فله', amount('data-loose', chosen[i].loose / 1000, `از ${kilo(c.loose)}`, 'وزن فله به کیلو')) : '') || `<p class="msg">این بسته در ${warehouses[wh]} نیست.</p>`,
        foot: heavy ? `<button type="button" class="link" data-fill hidden>${ic('scale')}تکمیل وزن با فله</button>` : '' }); }).join('');
    sync();
  };
  draw();
  main.oninput = e => {
    const el = e.target, i = el.closest('[data-i]')?.dataset.i; if (i === undefined) return; $('[data-msg]').textContent = '';
    if (el.dataset.u) { const [size, w] = el.dataset.u.split(':').map(Number), hit = chosen[i].units.find(u => key(u) === el.dataset.u); if (hit) hit.n = typedInt(el); else chosen[i].units.push(unit(size, w, typedInt(el))); }
    else chosen[i].loose = Math.round(typed(el) * 1000);
    sync();
  };
  main.onclick = e => {
    if (e.target.closest('[data-auto]')) { suggest(); draw(); $('[data-msg]').textContent = ''; }
    const b = e.target.closest('[data-fill]'); if (b) { const i = Number(b.closest('[data-i]').dataset.i); chosen[i].loose += work()[i].diff; draw(); ul.children[i].querySelector('[data-loose]').focus(); }
  };
  main.onchange = e => { if (e.target.matches('[data-wh]')) { wh = e.target.value; suggest(); draw(); } };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), bad = w.findIndex(x => x.bad || x.diff);
    if (bad >= 0) { $('[data-msg]').textContent = `وزن ${bySlug[o.lines[bad].slug].name} باید درست برابر سفارش باشد.`; ul.children[bad].querySelector('input')?.focus(); return; }
    if (!sendOrder(id, wh, o.lines.map((l, i) => ({ ...l, units: w[i].units, loose: w[i].loose, opened: w[i].opened })))) { $('[data-msg]').textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    toast('ارسال تأیید شد و خروج در دفتر محصول نشست'); location.hash = `#/${id}`;
  };
}
