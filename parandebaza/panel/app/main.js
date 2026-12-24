// Sign-in, frame and routes.
import { ic, root, toast, ask, esc, fullDate, empty } from './ui.js';
import { me, signIn, signOut, reset, can, products } from './data.js';
import { perms, roleText } from './access-core.js';
import { dashboard } from './dashboard.js';
import { docList } from './lists.js';
import { docPage } from './doc.js';
import { entryForm, copyEntry, dropEntry } from './entry-form.js';
import { saleForm, copySale, dropSale } from './sale-form.js';
import { stockForm, dropStockForms } from './stock-forms.js';
import { prepare } from './prepare.js';
import { amend } from './amend.js';
import { personList, personPage } from './people.js';
import { stockPage } from './stock.js';
import { productList, productPage, dropPicked } from './products.js';
import { bulkPrices, dropBulk } from './bulk.js';
import { todayPrices, dropToday } from './today.js';
import { importPage, dropImport } from './import.js';
import { priceList, dropPriceList } from './price-list.js';
import { slip } from './slip.js';
import { productForm, dropDraft } from './product-form.js';
import { userList, userForm } from './users.js';
import { ready, src, isPack } from './images.js';

const app = document.getElementById('app');
// [address, icon, name, needed permission]
const menu = [
  ['', 'layout-dashboard', 'داشبورد'], ['products', 'tag', 'محصولات'], ['stock', 'warehouse', 'انبار'], null,
  ['in', 'arrow-down-to-line', 'ورود کالا', 'in'], ['out', 'arrow-up-from-line', 'خروج کالا', ['out', 'send']], null,
  ['moves', 'arrow-left-right', 'جابه‌جایی', 'stock'], ['fixes', 'clipboard-check', 'اصلاح موجودی', 'stock'], ['packs', 'package-open', 'تبدیل کیسه به بسته', 'stock'], null,
  ['suppliers', 'handshake', 'تأمین‌کننده‌ها', 'in'], ['customers', 'users', 'مشتری‌ها', 'out'], ['users', 'shield-check', 'کاربران', 'users'],
];
const may = need => !need || [need].flat().some(can);
const list = type => main => docList(main, type), form = type => main => stockForm(main, type);
// address -> [title, page, menu item, needed permission]
const routes = [
  [/^$/, 'داشبورد', dashboard, ''],
  [/^products$/, 'محصولات', productList, 'products'], [/^products\/prices$/, 'تغییر گروهی قیمت', bulkPrices, 'products', 'products'], [/^products\/today$/, 'قیمت امروز', todayPrices, 'products', 'products'], [/^products\/import$/, 'ورود محصولات از اکسل', importPage, 'products', 'products'], [/^products\/price-list$/, 'لیست قیمت', priceList, 'products'],
  [/^products\/(new)$/, 'محصول تازه', productForm, 'products', 'products'],
  [/^products\/([\w-]+)\/edit$/, 'ویرایش محصول', productForm, 'products', 'products'], [/^products\/([\w-]+)$/, 'محصول', productPage, 'products'],
  [/^stock(?:\/(low))?$/, 'انبار', stockPage, 'stock'],
  [/^in$/, 'ورود کالا', list('in'), 'in', 'in'], [/^in\/(new|draft-\w+)$/, 'ثبت فاکتور خرید', entryForm, 'in', 'in'],
  [/^out$/, 'خروج کالا', list('out'), 'out', ['out', 'send']], [/^out\/new$/, 'ثبت سفارش', saleForm, 'out', 'out'],
  [/^slip\/(out-\d+)$/, 'حواله انبار', slip, 'out', ['out', 'send']], [/^prepare\/(out-\d+)$/, 'آماده‌سازی و ارسال', prepare, 'out', 'send'], [/^(back\/(?:in|out)-\d+|fix\/in-\d+)$/, 'مرجوعی و اصلاح', amend, null],
  [/^moves$/, 'جابه‌جایی', list('move'), 'moves', 'stock'], [/^moves\/new$/, 'جابه‌جایی تازه', form('move'), 'moves', 'stock'],
  [/^fixes$/, 'اصلاح موجودی', list('fix'), 'fixes', 'stock'], [/^fixes\/new$/, 'اصلاح تازه', form('fix'), 'fixes', 'stock'],
  [/^packs$/, 'تبدیل کیسه به بسته', list('pack'), 'packs', 'stock'], [/^packs\/new$/, 'تبدیل کیسه به بسته', form('pack'), 'packs', 'stock'],
  [/^((?:in|out|move|fix|pack|back)-\d+)$/, 'سند', docPage, null],
  [/^(suppliers)$/, 'تأمین‌کننده‌ها', personList, 'suppliers', 'in'], [/^(customers)$/, 'مشتری‌ها', personList, 'customers', 'out'],
  [/^(suppliers\/\w+)$/, 'تأمین‌کننده', personPage, 'suppliers', 'in'], [/^(customers\/\w+)$/, 'مشتری', personPage, 'customers', 'out'],
  [/^users$/, 'کاربران', userList, 'users', 'users'], [/^users\/(\w+)$/, 'کاربر', userForm, 'users', 'users'],
];
const sections = { in: 'in', out: 'out', move: 'moves', fix: 'fixes', pack: 'packs', back: '' };

/** Three bags of the shop's own products for the sign-in page, each from another category. */
const sacks = () => products.filter(p => p.active && !p.brand && isPack(p.gallery[0])).filter((p, i, all) => all.findIndex(x => x.kind === p.kind) === i).slice(0, 3).map(p => p.gallery[0]);
function login() {
  document.title = 'ورود به پنل | پرنده بازا';
  app.className = 'login';
  app.innerHTML = `<section class="gate"><form novalidate>
      <img src="${root}assets/img/logo-horizontal-color.svg" alt="پرنده بازا" width="220" height="80">
      <h1>ورود به پنل</h1>
      <label>نام کاربری<input name="user" autocomplete="username" autocapitalize="none" spellcheck="false" dir="ltr" required></label>
      <label>رمز عبور<span class="pass"><input name="pass" type="password" autocomplete="current-password" dir="ltr" required><button type="button" class="icon" aria-label="نمایش رمز" aria-pressed="false">${ic('eye')}</button></span></label>
      <p class="msg" role="alert"></p>
      <button class="btn green" type="submit">ورود</button>
      <small>نسخه نمایشی، با داده‌های نمونه</small>
    </form></section>
    <aside aria-hidden="true"><i></i>${sacks().map(r => `<img src="${src(r)}" alt="">`).join('')}</aside>`;
  const form = app.querySelector('form'), pass = form.pass, eye = form.querySelector('.icon'), msg = form.querySelector('.msg');
  if (matchMedia('(min-width:900px)').matches) form.user.focus();
  eye.onclick = () => { const on = pass.type === 'password'; pass.type = on ? 'text' : 'password'; eye.innerHTML = ic(on ? 'eye-off' : 'eye'); eye.setAttribute('aria-pressed', on); pass.focus(); };
  form.onsubmit = e => {
    e.preventDefault();
    if (!form.user.value.trim() || !pass.value) { msg.textContent = 'نام کاربری و رمز عبور را بنویسید.'; (form.user.value.trim() ? pass : form.user).focus(); return; }
    if (!signIn(form.user.value, pass.value)) { msg.textContent = 'نام کاربری یا رمز عبور درست نیست.'; pass.select(); return; }
    draw();
  };
}

function frame() {
  if (app.className === 'frame') return;
  const name = esc(me().name);
  app.className = 'frame';
  app.innerHTML = `<a class="skip" href="#main">رفتن به محتوا</a>
    <aside class="side"><a class="logo" href="#/"><img src="${root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="190" height="70"></a>
      <nav aria-label="بخش‌ها">${menu.map(x => !x ? '<hr>' : may(x[3]) ? `<a href="#/${x[0]}" data-r="${x[0]}">${ic(x[1])}${x[2]}</a>` : '').join('').replace(/(<hr>)+(?=<hr>|$)/g, '')}</nav>
      <div class="me"><span>${name.slice(0, 1)}</span><div><b>${name}</b><small>${me().owner ? 'مدیر' : roleText(me())}</small></div><button type="button" class="icon" data-out aria-label="خروج از حساب" title="خروج از حساب">${ic('log-out')}</button></div>
      ${can('users') ? `<button type="button" class="again" data-reset>${ic('rotate-ccw')}بازگرداندن داده‌های نمونه</button>` : ''}</aside>
    <div class="body"><header class="bar"><button type="button" class="icon burger" aria-label="منو" aria-expanded="false">${ic('menu')}</button><a class="mark" href="#/" aria-label="داشبورد"><img src="${root === './' ? 'panel/' : ''}app/img/mark.svg" alt="" width="44" height="44"></a><p data-title></p>
      <div class="fast">${can('in') ? `<a class="btn green" href="#/in/new">${ic('arrow-down-to-line')}<span>ورود کالا</span></a>` : ''}${can('out') ? `<a class="btn yellow" href="#/out/new">${ic('arrow-up-from-line')}<span>خروج کالا</span></a>` : ''}</div></header>
      <main id="main" tabindex="-1"></main></div><div class="shade" hidden></div>`;
  const side = app.querySelector('.side'), burger = app.querySelector('.burger'), shade = app.querySelector('.shade');
  const open = on => { side.classList.toggle('on', on); shade.hidden = !on; burger.setAttribute('aria-expanded', on); if (on) side.querySelector('nav a').focus(); };
  burger.onclick = () => open(true);
  shade.onclick = () => open(false);
  side.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  side.addEventListener('keydown', e => { if (e.key === 'Escape' && !shade.hidden) { open(false); burger.focus(); } });
  app.querySelector('.skip').onclick = e => { e.preventDefault(); document.getElementById('main').focus(); };
  app.querySelector('[data-out]').onclick = () => { signOut(); dropForms(); location.hash = '#/'; draw(); };
  const again = app.querySelector('[data-reset]');
  if (again) again.onclick = async () => {
    if (await ask('داده‌های نمونه برگردد؟', 'همه محصول‌ها، فاکتورها و سفارش‌هایی که در این مرورگر ثبت کرده‌اید پاک می‌شود.', 'پاک کردن و برگرداندن')) { reset(); dropForms(); location.hash = '#/'; draw(); toast('داده‌های نمونه برگشت'); }
  };
}

const dropForms = () => { dropDraft(); dropEntry(); dropSale(); dropStockForms(); dropBulk(); dropToday(); dropPicked(); dropImport(); dropPriceList(); };
// From a person's page, which the forms themselves import.
addEventListener('pb:repeat', e => { const d = e.detail; if (d.type === 'out') copySale(d); else copyEntry(d); location.hash = `#/${d.type}/new`; });
addEventListener('pb:user', () => { app.className = ''; });

let shown = null;
function draw() {
  if (!me()) { shown = null; return login(); }
  frame();
  const path = location.hash.replace(/^#\/?/, '');
  const hit = routes.find(r => r[0].test(path));
  if (!hit) { location.replace('#/'); return; }
  const [re, title, page, item, need] = hit, arg = path.match(re)[1];
  const main = document.getElementById('main');
  main.onclick = main.oninput = main.onchange = main.onsubmit = main.onkeydown = null;
  main.className = '';
  const on = item ?? sections[arg.match(/^(?:back|fix)\/(in|out)/)?.[1] ?? arg.split('-')[0]];
  for (const a of app.querySelectorAll('.side nav a')) a.toggleAttribute('aria-current', a.dataset.r === on);
  app.querySelector('[data-title]').textContent = fullDate(Date.now());
  document.title = `${title} | پنل پرنده بازا`;
  if (may(need)) page(main, arg); else main.innerHTML = empty('به این بخش دسترسی ندارید', `برای «${[need].flat().map(p => perms[p][0]).join('» یا «')}» از مدیر دسترسی بگیرید.`);
  if (shown !== null && shown !== path) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  shown = path;
}
addEventListener('hashchange', draw);
ready.then(draw);
