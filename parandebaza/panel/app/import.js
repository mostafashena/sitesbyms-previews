// Products from an Excel file: download the sheet, fill it in, upload it, look at what will change, then confirm.
import { products, docs, orders, kinds, birds, importProducts } from './data.js';
import { readXlsx, readCsv, writeXlsx } from './xlsx.js';
import { readSheet, sheetOf } from './import-core.js';
import { ic, num, fa, esc, packName, mainCell, section, table, stats, head, seg, pager, toast } from './ui.js';

const PER = 25, states = { new: ['تازه', 'cash'], change: ['تغییر می‌کند', 'later'], same: ['بدون تغییر', ''], bad: ['خطا', 'bad'] };
let f = null; // { name, plan, tab, page }: the file being looked at
export const dropImport = () => { f = null; };
const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); };
const sample = () => writeXlsx([...sheetOf([], kinds, birds, [200, 500, 1000, 5000, 50_000]), ['', 'ارزن سفید نمونه', '', Object.values(kinds)[0], Object.values(birds).slice(0, 2).join('، '), 6000, 13_000, 24_000, '', 20_000, 22_000, 19_000, 500, 'این ردیف نمونه است. پاکش کنید و محصول خودتان را بنویسید.']], 'محصولات');

export function importPage(main) {
  const p = f?.plan, count = s => p.rows.filter(r => r.status === s).length, good = p?.rows.filter(r => r.status === 'new' || r.status === 'change') ?? [];
  main.innerHTML = `${head({ back: ['products', 'محصولات'], title: 'ورود محصولات از اکسل', sub: 'محصول تازه اضافه می‌شود و محصولی که کدش در پنل هست، به‌روز می‌شود. تا تأیید نکنید چیزی عوض نمی‌شود.' })}
    ${!p ? `<div class="threeways"><section class="card"><i>${fa(1)}</i><h2>فایل را بگیرید</h2><p>برای محصول‌های تازه، فایل خالی را پر کنید. برای تغییر قیمت یا مشخصات، محصول‌های فعلی را بگیرید.</p><button type="button" class="btn green" data-sample>${ic('download')}فایل خالی با یک نمونه</button><button type="button" class="btn soft" data-export>${ic('file-spreadsheet')}محصول‌های فعلی</button></section>
      <section class="card"><i>${fa(2)}</i><h2>پر کنید</h2><p>هر ردیف یک محصول است. قیمت بسته‌های کوچک برای هر بسته و قیمت کیسه، فله و عمده برای هر کیلو است.</p><p>خانه خالی یعنی «نداریم» یا «عوض نشود». خط تیره یعنی «داریم، ولی هنوز قیمت ندارد».</p></section>
      <section class="card"><i>${fa(3)}</i><h2>فایل را بدهید</h2><label class="drop" data-drop>${ic('upload')}<b>انتخاب فایل</b><small>اکسل (xlsx) یا CSV</small><input type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" data-file></label><p class="msg" role="alert" data-msg></p></section></div>
      <p class="hint">موجودی انبار با این فایل وارد نمی‌شود و فقط از «ورود کالا» می‌آید. عکس‌ها را هم بعد در صفحه هر محصول بگذارید؛ محصول تازه تا عکس نداشته باشد در سایت نیست.</p>`
    : `${stats([['تازه', [num(count('new')), 'محصول']], ['تغییر می‌کند', [num(count('change')), 'محصول']], ['بدون تغییر', [num(count('same')), 'محصول']], ['خطا', [num(count('bad')), 'ردیف'], count('bad') ? 'این ردیف‌ها ثبت نمی‌شود' : '']])}
      ${p.unknown.length ? `<div class="notice">${ic('circle-alert')}این ستون‌ها شناخته نشد و کنار گذاشته می‌شود: ${esc(p.unknown.join('، '))}</div>` : ''}
      ${section(esc(f.name), `<div class="filters">${seg('tab', { '': 'همه', new: 'تازه', change: 'تغییر', bad: 'خطا' }, f.tab)}</div><div data-list></div>`, `<button type="button" class="link" data-again>${ic('upload')}فایل دیگر</button>`)}
      <div class="manybar"><b>${good.length ? `${num(good.length)} محصول آماده ثبت است` : 'چیزی برای ثبت نیست'}</b><span><button type="button" class="btn yellow" data-save${good.length ? '' : ' disabled'}>${ic('check')}ثبت محصول‌ها</button></span></div>`}`;
  const $ = s => main.querySelector(s);
  const draw = () => {
    const list = p.rows.filter(r => !f.tab || r.status === f.tab), pages = Math.ceil(list.length / PER); f.page = Math.max(0, Math.min(f.page, pages - 1));
    $('[data-list]').innerHTML = list.length ? table([['محصول'], ['ردیف فایل', 'n'], ['بسته‌بندی', 'wide'], ['وضعیت', 'state'], ['توضیح', 'wide']], list.slice(f.page * PER, (f.page + 1) * PER).map(r => ({ cells: [mainCell(esc(r.p.name || 'بدون نام'), r.status === 'bad' && !r.old ? '' : `${fa(esc(r.p.code))}${p.kinds[r.p.kind] ? `، ${esc(p.kinds[r.p.kind])}` : ''}`), num(r.line), r.p.packs.map(k => packName(k.g)).join('، '), `<em class="chip ${states[r.status][1]}">${states[r.status][0]}</em>`, r.notes.length ? `<span class="${r.status === 'bad' ? 'wrong' : ''}">${r.notes.map(esc).join(r.status === 'bad' ? ' ' : '، ')}</span>` : ''] }))) + pager(f.page, pages) : '<p class="hint">ردیفی نیست.</p>';
  };
  if (p) draw();
  const open = async file => {
    const msg = $('[data-msg]'), stop = t => { msg.textContent = t; }; if (!file) return; stop('');
    if (file.size > 8e6) return stop('فایل خیلی بزرگ است. تا ۸ مگابایت قبول می‌شود.');
    let rows;
    try { rows = /\.csv$/i.test(file.name) ? readCsv(await file.text()) : await readXlsx(await file.arrayBuffer()); } catch { return stop('این فایل خوانده نشد. در اکسل با «Save As» و پسوند xlsx ذخیره‌اش کنید.'); }
    if (rows.length > 5000) return stop('فایل بیشتر از ۵٬۰۰۰ ردیف دارد. آن را چند قسمت کنید.');
    const plan = readSheet(rows, { products, docs: [...docs(), ...orders()], kinds, birds });
    if (plan.error) return stop(plan.error);
    f = { name: file.name, plan, tab: '', page: 0 }; importPage(main); scrollTo(0, 0);
  };
  main.onchange = e => { if (e.target.matches('[data-file]')) open(e.target.files[0]); if (e.target.name === 'tab') { f.tab = e.target.value; f.page = 0; draw(); } };
  main.onclick = e => {
    const hit = s => e.target.closest(s);
    if (hit('[data-sample]')) save(sample(), 'محصولات-نمونه.xlsx');
    if (hit('[data-export]')) save(writeXlsx(sheetOf(products, kinds, birds), 'محصولات'), 'محصولات.xlsx');
    if (hit('[data-again]')) { f = null; importPage(main); }
    if (hit('[data-page]')) { f.page = Number(hit('[data-page]').dataset.page); draw(); }
    if (hit('[data-save]')) { importProducts(good.map(r => r.p), p); f = null; toast(`${num(good.length)} محصول ثبت شد`); location.hash = '#/products'; }
  };
  const drop = $('[data-drop]');
  if (drop) { drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); open(e.dataTransfer.files[0]); }; }
}
