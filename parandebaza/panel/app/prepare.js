// The storekeeper loads an order and weighs it. An order by weight can only leave when it is exact: the page says how much
// loose stock to add or take off. Bags ordered by count are weighed together, and that weight goes on the invoice.
import { orderById, bySlug, warehouses, freeNow, sendOrder, mine } from './data.js';
import { cost, isBag, weightOf, LOOSE } from './core.js';
import { ship, pickAll, byCount, orderedGrams } from './orders-core.js';
import { weighField, weighInput, weighClick, syncWeigh, weighed } from './scale.js';
import { amount, typedInt, kilo, weight, num, fa, contents, orderedText, packName, esc, toast, empty, ago, time, sources, field, goodRow, goodsCard, formPage } from './ui.js';

const wrong = { number: 'عددها را درست بنویسید.', stock: 'بیشتر از موجودی در دسترس است.', odd: 'این وزن با تعداد کیسه‌ها جور نیست. دوباره وزن کنید.', many: 'کیسه زیاد است. یک کیسه کمتر بگذارید و کمبود را با فله کامل کنید.' };

export function prepare(main, id) {
  const o = orderById(id);
  if (!o || o.status !== 'queue' || !mine(o)) { main.innerHTML = empty('این سفارش در صف ارسال نیست'); return; }
  let wh = o.wh, st = [];
  const free = slug => freeNow(wh, slug, id), byWeight = l => l.size === LOOSE;
  /** What the chosen bags should weigh. */
  const about = (cell, bags) => cell.units.reduce((s, u) => s + (bags[u.size] > 0 ? weightOf(u, bags[u.size]) : 0), 0);
  /** Starts every line with the suggested number of bags and an empty scale. */
  const suggest = () => { const got = pickAll(o.lines, free); st = o.lines.map((l, i) => ({ bags: Object.fromEntries(got[i].units.map(u => [u.size, u.n])), parts: [0], about: got[i].units.reduce((s, u) => s + u.g, 0), done: '' })); };
  suggest();

  main.innerHTML = formPage({ back: [id, `سفارش ${fa(o.no)}`], title: 'آماده‌سازی و ارسال', sub: `${esc(o.party)}، ${sources[o.source]}، ${ago(o.at)} ${time(o.at)}`, cards: goodsCard('ارسال از', wh, 'همه کیسه‌های هر کالا را با هم وزن کنید. اگر یک‌جا نمی‌شود، چند بار وزن کنید تا پنل جمع بزند.'),
    sum: [['وزن سفارش', 'data-want'], ['وزن ارسال', 'data-g']], extra: '<p class="hint" data-left></p>', save: 'تأیید ارسال' });
  const $ = s => main.querySelector(s), ul = $('[data-lines]');
  $('[data-find]').remove();
  $('[data-want]').textContent = `${o.lines.some(byCount) ? 'حدود ' : ''}${kilo(o.lines.reduce((s, l) => s + (byCount(l) ? l.g : orderedGrams(l)), 0))}`;

  // `ready` means the line can leave. The storekeeper confirms the loose goods, and any change asks for it again.
  const work = () => {
    const cells = {};
    return o.lines.map((l, i) => {
      const s = st[i], x = ship(cells[l.slug] ??= free(l.slug), l, { bags: s.bags, g: weighed(s.parts) }), step = !x.bad && byWeight(l) && x.loose ? `${x.loose}` : '';
      return { ...x, step, ready: !x.bad && (!step || s.done === step) };
    });
  };
  const sync = () => {
    const w = work();
    w.forEach((x, i) => {
      const l = o.lines[i], s = st[i], li = ul.children[i], p = li.querySelector('[data-plan]'), todo = li.querySelector('[data-todo]'), any = Object.values(s.bags).some(n => n);
      syncWeigh(li, s.parts);
      p.classList.toggle('bad', !!wrong[x.bad]);
      p.textContent = wrong[x.bad] ?? (x.bad === 'empty' ? `وزن کیسه‌ها باید حدود ${kilo(s.about)} باشد. عدد باسکول را بنویسید.` : byCount(l) ? `همین ${kilo(x.g)} در فاکتور می‌آید.` : x.step ? '' : byWeight(l) ? `وزن دقیق است: ${weight(l.g)}` : 'آماده ارسال');
      if (!todo) return;
      todo.hidden = !x.step;
      if (x.step) {
        todo.querySelector('b').textContent = x.loose > 0 ? `${kilo(x.loose)} فله ${any ? 'اضافه' : 'وزن'} کنید` : `${kilo(-x.loose)} از کیسه‌ها بردارید و به فله برگردانید`;
        todo.querySelector('small').textContent = [x.opened.length ? `فله کافی نیست؛ ${contents(x.opened)} را باز کنید` : '', `با این کار بار دقیقاً ${weight(l.g)} می‌شود`].filter(Boolean).join('، ');
        todo.querySelector('input').checked = x.ready;
      }
    });
    const left = w.filter(x => !x.ready).length;
    $('[data-g]').textContent = kilo(w.reduce((s, x) => s + (x.ready ? x.g : 0), 0)); $('[data-left]').textContent = left ? `${num(left)} ردیف هنوز آماده نیست.` : 'همه ردیف‌ها آماده است.';
    return w;
  };
  const draw = () => {
    ul.innerHTML = o.lines.map((l, i) => {
      const c = free(l.slug), bags = c.units.filter(u => isBag(u.size) && u.n > 0), s = st[i];
      return goodRow(i, l.slug, { drop: false, sub: `سفارش: ${orderedText(l)}${byWeight(l) ? `، وزن دقیق ${weight(l.g)}` : byCount(l) ? '، با وزن واقعی' : ''}`,
        fields: (byWeight(l) ? bags.map(u => field(packName(u.size), amount(`data-n="${u.size}"`, s.bags[u.size] ?? 0, `از ${num(u.n)}`, packName(u.size)))).join('') : '') + (byWeight(l) && bags.length || byCount(l) ? weighField('وزن کل روی باسکول', s.parts) : ''),
        foot: byWeight(l) ? '<label class="todo-line" data-todo hidden><input type="checkbox" data-done><span><b></b><small></small></span></label>' : '' }); }).join('');
    sync();
  };
  draw();
  const at = el => el.closest('[data-i]')?.dataset.i;
  main.oninput = e => {
    const s = st[at(e.target)]; if (!s) return; $('[data-msg]').textContent = '';
    if (e.target.dataset.n) { s.bags[e.target.dataset.n] = typedInt(e.target); s.about = about(free(o.lines[at(e.target)].slug), s.bags); }
    else if (!weighInput(e, s.parts)) return;
    s.done = ''; sync();
  };
  main.onclick = e => { const s = st[at(e.target)]; if (s && weighClick(e, s.parts)) { s.done = ''; $('[data-msg]').textContent = ''; sync(); } };
  main.onchange = e => {
    if (e.target.matches('[data-wh]')) { wh = e.target.value; suggest(); draw(); }
    if (e.target.matches('[data-done]')) { const i = at(e.target); st[i].done = e.target.checked ? work()[i].step : ''; $('[data-msg]').textContent = ''; sync(); }
  };
  main.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); };
  main.onsubmit = e => {
    e.preventDefault();
    const w = sync(), i = w.findIndex(x => !x.ready), msg = $('[data-msg]');
    if (i >= 0) { const x = w[i], name = bySlug[o.lines[i].slug].name; msg.textContent = x.step ? `${name}: ${ul.children[i].querySelector('[data-todo] b').textContent} و تیک بزنید.` : `${name}: ${wrong[x.bad] ?? 'وزن روی باسکول را بنویسید.'}`; ul.children[i].querySelector(x.step ? '[data-done]' : '[data-weigh],[data-n]')?.focus(); return; }
    const lines = o.lines.map((l, i) => ({ ...l, units: w[i].units, loose: w[i].loose, opened: w[i].opened, g: w[i].g, total: byCount(l) ? cost(w[i].g, l.perKg) : l.total }));
    if (!sendOrder(id, wh, lines)) { msg.textContent = 'موجودی همین الان تغییر کرد. دوباره بررسی کنید.'; return; }
    toast('ارسال تأیید شد و کالا از موجودی کم شد'); location.hash = `#/${id}`;
  };
}
