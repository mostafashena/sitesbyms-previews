// The warehouse slip of a sale, for the storekeeper and the driver: what to load and where it goes, without any price.
import { orderById, docById, warehouses, bySlug, mine } from './data.js';
import { gramsOf, isBag, LOOSE } from './core.js';
import { byCount } from './orders-core.js';
import { ic, kilo, weight, num, fa, esc, contents, orderedText, fullDate, time, empty, head, root, toast } from './ui.js';

export function slip(main, id) {
  const o = orderById(id), d = o ?? docById(id);
  if (!d || !mine(d) || d.status === 'cancelled') { main.innerHTML = empty('این حواله پیدا نشد'); return; }
  const phone = d.phone ? `<bdi dir="ltr">${fa(esc(d.phone))}</bdi>` : '';
  const facts = [['مشتری', esc(d.party)], ['تلفن', phone], ['آدرس', esc(d.address)], ['انبار', warehouses[d.wh]], [o ? 'تاریخ سفارش' : 'تاریخ خروج', `${fullDate(d.at)}، ${time(d.at)}`]].filter(x => x[1]);
  // Before loading, the weight of the bags is still to be written by hand; after it, the slip shows what really left.
  const row = (l, i) => {
    const bags = l.units.filter(u => isBag(u.size)).reduce((s, u) => s + u.n, 0), exact = l.size === LOOSE;
    return `<tr><td>${fa(i + 1)}</td><td><b>${esc(bySlug[l.slug]?.name ?? 'محصول حذف‌شده')}</b><small>${o ? exact ? bags ? `${num(bags)} کیسه، و کم و زیادش با فله` : 'فله' : byCount(l) ? 'همه کیسه‌ها با هم وزن شود' : '' : contents(l.units, l.loose)}</small></td><td data-l="مقدار سفارش">${orderedText(l)}</td><td data-l="${o ? 'وزن باسکول' : 'وزن خروج'}">${o ? exact ? `دقیقاً ${weight(l.g)}` : byCount(l) ? '<span class="blankline"></span>' : kilo(l.g) : kilo(gramsOf(l.units, l.loose))}</td></tr>`;
  };
  const sum = d.lines.reduce((s, l) => s + (o ? l.g : gramsOf(l.units, l.loose)), 0);
  main.className = 'paper-page';
  main.innerHTML = `${head({ back: [id, `${o ? 'سفارش' : 'فاکتور'} ${fa(d.no)}`], title: 'حواله انبار', sub: 'برای انباردار و راننده، بدون قیمت', acts: `<button type="button" class="btn green" data-print>${ic('printer')}چاپ حواله</button>` })}
    <article class="paper slip"><header><img src="${root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا"><div><h2>حواله انبار</h2><p>شماره ${fa(d.no)}</p></div></header>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <table><thead><tr><th>ردیف</th><th>کالا</th><th>مقدار سفارش</th><th>${o ? 'وزن باسکول' : 'وزن خروج'}</th></tr></thead><tbody>${d.lines.map(row).join('')}</tbody></table>
      <footer><p>${esc(d.note)}</p><dl><div class="sum"><dt>وزن کل</dt><dd>${o?.lines.some(byCount) ? 'حدود ' : ''}${kilo(sum)}</dd></div></dl></footer>
      <div class="signs">${['انباردار', 'راننده و پلاک', 'تحویل‌گیرنده'].map(t => `<div>${t}</div>`).join('')}</div></article>`;
  main.onclick = e => { if (e.target.closest('[data-print]')) { if (root === './') toast('چاپ فقط در نسخه روی سایت کار می‌کند', true); else print(); } };
}
