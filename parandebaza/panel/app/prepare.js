// The storekeeper chooses the real bags of an order, completes the weight, and confirms the sending.
import { orderById, bySlug, freeNow, sendOrder } from './data.js';
import { gramsOf, unit, BAG_FROM } from './core.js';
import { pickAll, checkPick, orderedGrams } from './orders-core.js';
import { ic, whSelect, amount, typed, typedInt, kilo, weight, num, fa, pic, contents, packName, esc, toast, empty, ago, time, sources } from './ui.js';

const key = u => `${u.size}:${u.w}`;

export function prepare(main, id) {
  const o = orderById(id);
  if (!o || o.status !== 'queue') { main.innerHTML = empty('این سفارش در صف ارسال نیست'); return; }
  let wh = o.wh, chosen;
  const free = slug => freeNow(wh, slug, id);
  const suggest = () => { chosen = pickAll(o.lines, free).map(x => ({ units: x.units, loose: x.loose })); };
  if (wh === o.wh) chosen = o.lines.map(l => ({ units: l.units.map(u => ({ ...u })), loose: l.loose }));

  main.innerHTML = `<form class="entry" novalidate><div class="head"><div><a class="back" href="#/${id}">${ic('chevron-right')}سفارش ${fa(o.no)}</a><h1>آماده‌سازی و ارسال</h1><p>${esc(o.party)}، ${sources[o.source]}، ${ago(o.at)} ${time(o.at)}</p></div></div>
    <div class="cols"><section class="card goods"><ul class="moving" data-lines></ul></section>
    <aside class="card bill"><h2>بار</h2><label class="f">ارسال از${whSelect('data-wh', wh)}</label><dl><div><dt>وزن سفارش</dt><dd>${kilo(o.lines.reduce((s, l) => s + orderedGrams(l), 0))}</dd></div><div><dt>وزن انتخاب‌شده</dt><dd data-g></dd></div></dl>
      <button type="button" class="btn soft wide" data-auto>${ic('rotate-ccw')}پیشنهاد خودکار</button><p class="msg" role="alert" data-msg></p><button class="btn green wide" type="submit">تأیید ارسال</button></aside></div></form>`;
  const $ = s => main.querySelector(s), ul = $('[data-lines]');

  const work = () => { const cells = {}; return o.lines.map((l, i) => checkPick(cells[l.slug] ??= free(l.slug), l, chosen[i])); };
  const sync = () => {
    const w = work();
    w.forEach((x, i) => {
      const li = ul.children[i], p = li.querySelector('[data-plan]'), fill = li.querySelector('[data-fill]');
      p.textContent = x.bad === 'number' ? 'عددها را درست بنویسید.' : x.bad ? 'بیشتر از موجودی در دسترس است.' : x.diff > 0 ? `${weight(x.diff)} کم است` : x.diff < 0 ? `${weight(-x.diff)} بیشتر از سفارش است` : `کامل است${x.opened.length ? `، با باز کردن ${contents(x.opened)}` : ''}`;
      p.className = x.bad || x.diff ? 'bad' : 'good';
      if (fill) fill.hidden = !(x.diff > 0) || !!x.bad;
    });
    $('[data-g]').textContent = kilo(w.reduce((s, x) => s + (x.bad === 'number' ? 0 : gramsOf(x.units, x.loose)), 0));
    return w;
  };
  const draw = () => {
    ul.innerHTML = o.lines.map((l, i) => {
      const c = free(l.slug), heavy = !l.size || l.size >= BAG_FROM, list = c.units.filter(u => heavy ? u.size >= BAG_FROM : u.size === l.size), n = u => chosen[i].units.find(x => key(x) === key(u))?.n ?? 0;
      return `<li data-i="${i}">${pic(l.slug)}<div class="what"><b>${esc(bySlug[l.slug].name)}</b><small>سفارش: ${l.size ? `${num(l.n)} ${packName(l.size)}` : kilo(l.g)}</small></div><small data-plan></small>
        <div class="picks">${list.map(u => `<label class="f">${packName(u.w)}${amount(`data-u="${key(u)}"`, n(u), `از ${num(u.n)}`, packName(u.w))}</label>`).join('')}${heavy ? `<label class="f">فله${amount('data-loose', chosen[i].loose / 1000, `از ${kilo(c.loose)}`, 'وزن فله به کیلو')}</label>` : ''}${!list.length && !heavy ? '<p class="msg">این بسته در این انبار نیست.</p>' : ''}</div>${heavy ? `<button type="button" class="link" data-fill hidden>${ic('scale')}تکمیل وزن با فله</button>` : ''}</li>`; }).join('');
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
