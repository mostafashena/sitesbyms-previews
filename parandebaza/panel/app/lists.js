// The list pages of documents: entry, exit, transfers, corrections and repacking. All use the same table.
import { docs, orders, byDate, docById, draftsNow, receive, warehouses, myWhs, mine, can, bySlug } from './data.js';
import { docGrams, gramsOf } from './core.js';
import { netTotal } from './buying-core.js';
import { late } from './orders-core.js';
import { latin } from '../../assets/format.js';
import { plain } from '../../assets/search.js';
import { cartBox } from './carts.js';
import { ic, DAY, dayStart, time, ago, kilo, weight, num, fa, esc, contents, types, sources, reasons, bigWeight, bigMoney, listPage, mainCell, toast } from './ui.js';

const chip = (t, c = '') => `<em class="chip ${c}">${t}</em>`;
const isDraft = d => d.id.startsWith('draft');
export const stateOf = d => isDraft(d) ? 'draft' : d.type === 'move' ? d.received ? 'done' : 'road' : d.status ?? 'done';
export function stateChip(d) {
  const s = stateOf(d);
  if (d.type === 'move') return s === 'road' ? chip(`${ic('truck')}در راه`, 'later') : chip('رسیده', 'cash');
  if (d.type === 'fix') return d.ref ? chip('اصلاح فاکتور') : chip(reasons[d.reason], d.reason === 'waste' ? 'bad' : '');
  if (s !== 'done') return { draft: chip('پیش‌نویس', 'later'), wait: chip('منتظر مشتری', 'later'), queue: chip('آماده‌سازی', 'blue'), cancelled: chip('لغو شده', 'bad') }[s];
  return docs().some(x => x.ref === d.id && x.type === 'back') ? chip('مرجوعی دارد') : chip(d.type === 'in' ? 'تأیید شده' : 'ارسال شده', 'cash');
}
export const route = d => `${warehouses[d.wh]} ${ic('arrow-left')} ${warehouses[d.to]}`;
export const fixChange = l => gramsOf(l.units, l.loose) - gramsOf(l.gone ?? [], l.goneLoose ?? 0);
export const signed = g => g ? `${g > 0 ? 'اضافه' : 'کم'} ${weight(Math.abs(g))}` : 'بدون تغییر وزن';
const names = d => d.lines.map(l => esc(bySlug[l.slug]?.name ?? 'محصول حذف‌شده'));
const goods = d => { const n = names(d); return n.slice(0, 2).join('، ') + (n.length > 2 ? ` و ${fa(n.length - 2)} کالای دیگر` : ''); };
const when = d => `${ago(d.at)}، ${time(d.at)}`;
const moneyOf = type => type !== 'in' || can('cost');

export const docCols = type => ({
  in: [['تأمین‌کننده'], ['کالاها', 'wide'], ['انبار'], ['تاریخ'], ['وضعیت', 'state'], ['وزن', 'n'], ...(moneyOf('in') ? [['مبلغ (تومان)', 'sum']] : [])],
  out: [['مشتری'], ['کالاها', 'wide'], ['فروش'], ['تاریخ'], ['وضعیت', 'state'], ['وزن', 'n'], ['مبلغ (تومان)', 'sum']],
  move: [['مسیر'], ['کالاها', 'wide'], ['فرستنده'], ['تاریخ ارسال'], ['وضعیت', 'state'], ['وزن', 'n'], ['رسید', 'act']],
  fix: [['کالا'], ['توضیح', 'wide'], ['انبار'], ['تاریخ'], ['دلیل', 'state'], ['تغییر', 'sum']],
  pack: [['کالا'], ['باز شده', 'wide'], ['انبار'], ['تاریخ'], ['ضایعات', 'state'], ['بسته پر شده', 'sum']],
}[type]);
export function docRow(type, d) {
  const draft = isDraft(d), go = draft ? `in/${d.id}` : d.id, no = `${types[type].name} ${fa(d.no)}`;
  const cells = {
    in: () => [mainCell(esc(d.party), draft ? 'بدون شماره' : no, go), goods(d), warehouses[d.wh], when(d), stateChip(d), draft ? '' : kilo(docGrams(d)), ...(moneyOf('in') ? [draft ? '' : num(netTotal(docs(), d))] : [])],
    out: () => [mainCell(esc(d.party), no, go), goods(d), sources[d.source], when(d), stateChip(d), kilo(docGrams(d)), num(netTotal(docs(), d))],
    move: () => [mainCell(`<span class="route">${route(d)}</span>`, no, go), goods(d), esc(d.by), when(d), stateChip(d), kilo(docGrams(d)), d.received ? `${ago(d.received)}، ${time(d.received)}` : mayReceive(d) ? `<button type="button" class="btn green small" data-got="${d.id}">تأیید رسید</button>` : `منتظر ${warehouses[d.to]}`],
    fix: () => [mainCell(goods(d), no, go), esc(d.note), warehouses[d.wh], when(d), stateChip(d), signed(d.lines.reduce((s, l) => s + fixChange(l), 0))],
    pack: () => { const waste = d.lines.reduce((s, l) => s + l.waste, 0); return [mainCell(goods(d), no, go), d.lines.map(l => contents(l.units, l.loose)).join('، '), warehouses[d.wh], when(d), waste ? chip(weight(waste), 'bad') : chip('ندارد', 'cash'), d.lines.map(l => contents(l.made)).join('، ')]; },
  };
  return { go, off: d.status === 'cancelled', cells: cells[type]() };
}
export const mayReceive = d => d.type === 'move' && !d.received && can('stock') && myWhs().includes(d.to);
export function confirmArrival(id) { receive(id); toast(`رسید ثبت شد و کالا به موجودی ${warehouses[docById(id).to]} اضافه شد`); }

const pages = {
  in: { perm: 'in', add: 'ثبت فاکتور خرید', tabs: { '': 'همه', draft: 'پیش‌نویس', done: 'تأیید شده' } },
  out: { perm: 'out', add: 'ثبت سفارش', tabs: { '': 'همه', queue: 'آماده‌سازی', wait: 'منتظر مشتری', done: 'ارسال شده', cancelled: 'لغو شده' } },
  move: { perm: 'stock', path: 'moves/new', add: 'جابه‌جایی تازه', tabs: { '': 'همه', road: 'در راه', done: 'رسیده' }, sub: 'بار با ثبت جابه‌جایی از انبار اول کم می‌شود و «در راه» است. وقتی انبار مقصد «تأیید رسید» را بزند، به موجودی آن اضافه می‌شود.' },
  fix: { perm: 'stock', path: 'fixes/new', add: 'اصلاح تازه', sub: 'وقتی شمارش انبار با دفتر فرق دارد، یا کالایی خراب شده است.' },
  pack: { perm: 'stock', path: 'packs/new', add: 'تبدیل تازه', sub: 'کیسه بزرگ را باز می‌کنید و بسته‌های کوچک پر می‌کنید. کیسه از موجودی کم و بسته‌ها اضافه می‌شود.' },
};
const views = Object.fromEntries(Object.keys(pages).map(k => [k, { days: '30' }]));
const newest = list => list.map((d, i) => [d, i]).sort((a, b) => b[0].at - a[0].at || b[1] - a[1]).map(x => x[0]);

export function docList(main, type) {
  const p = pages[type], v = views[type], now = Date.now(), whs = myWhs();
  const source = () => (type === 'in' ? [...draftsNow().map(d => ({ ...d, at: d.saved, party: d.person?.name || 'بدون تأمین‌کننده' })), ...byDate(['in'])] : type === 'out' ? newest([...byDate(['out']).reverse(), ...orders()]) : byDate([type])).filter(mine);
  const lateOnes = type === 'out' ? orders().filter(o => mine(o) && late(o, now)) : [], money = type === 'out' || type === 'in' && moneyOf('in');
  const draw = listPage(main, {
    view: v, title: types[type].list, sub: p.sub, tabs: p.tabs, hint: { in: 'تأمین‌کننده، کالا یا شماره', out: 'مشتری، کالا یا شماره' }[type] ?? 'کالا یا شماره',
    acts: can(p.perm) ? `<a class="btn green" href="#/${p.path ?? `${type}/new`}">${ic('plus')}${p.add}</a>` : '',
    top: (lateOnes.length ? `<button type="button" class="notice" data-late>${ic('circle-alert')}${fa(lateOnes.length)} سفارش بیش از ۲۴ ساعت منتظر مشتری است${ic('chevron-left')}</button>` : '') + (type === 'out' ? '<div data-carts></div>' : ''),
    selects: [['days', 'بازه', [['1', 'امروز'], ['7', '۷ روز'], ['30', '۳۰ روز'], ['0', 'همه زمان‌ها']]], ...(whs.length > 1 ? [['wh', 'انبار', [['', 'همه انبارها'], ...whs.map(w => [w, warehouses[w]])]]] : [])],
    cols: docCols(type), row: d => docRow(type, d),
    items: () => {
      const from = v.days === '0' ? 0 : dayStart(now) - (v.days - 1) * DAY, q = plain(latin(v.q)).split(' ').filter(Boolean);
      // Goods on the road and open orders stay in sight however old they are.
      return source().filter(d => (d.at >= from || ['road', 'wait', 'queue'].includes(stateOf(d))) && (!v.wh || d.wh === v.wh || d.to === v.wh) && (!v.tab || v.tab === stateOf(d)) && q.every(w => plain(latin(`${d.party ?? ''} ${names(d).join(' ')} ${d.no ?? ''} ${d.theirNo ?? ''} ${d.note ?? ''}`)).includes(w)));
    },
    count: all => { const good = all.filter(d => !['draft', 'cancelled'].includes(stateOf(d))); return [`${num(good.length)} ${money ? 'فاکتور' : 'مورد'}`, type === 'fix' || type === 'pack' ? '' : bigWeight(good.reduce((s, d) => s + docGrams(d), 0)).join(' '), money ? bigMoney(good.reduce((s, d) => s + netTotal(docs(), d), 0)).join(' ') : ''].filter(Boolean).join('، '); },
    click: e => {
      const got = e.target.closest('[data-got]');
      if (got) { confirmArrival(got.dataset.got); draw(); return true; }
      if (e.target.closest('[data-late]')) { v.tab = 'wait'; v.page = 0; docList(main, type); return true; }
      return false;
    },
  });
  if (type === 'out') cartBox(main.querySelector('[data-carts]'), draw);
}
