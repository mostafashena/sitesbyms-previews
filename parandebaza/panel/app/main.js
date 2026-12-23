// Sign-in, frame and routes.
import { ic, root, toast, ask, esc, fullDate } from './ui.js';
import { me, signIn, signOut, reset } from './data.js';
import { dashboard } from './dashboard.js';
import { invoices, invoice } from './invoices.js';
import { invoiceForm } from './invoice-form.js';
import { stockPage, productPage } from './stock.js';
import { moves, moveForm, packs, packForm } from './moves.js';

const app = document.getElementById('app');
const menu = [
  ['', 'layout-dashboard', 'داشبورد'],
  ['in', 'arrow-down-to-line', 'فاکتورهای خرید'],
  ['out', 'arrow-up-from-line', 'فاکتورهای فروش'],
  ['stock', 'warehouse', 'انبار'],
  ['moves', 'arrow-left-right', 'جابه‌جایی'],
  ['packs', 'package-open', 'بسته‌بندی'],
];
// address -> [title, page, menu item]
const routes = [
  [/^$/, 'داشبورد', dashboard, ''],
  [/^(in)$/, 'فاکتورهای خرید', invoices, 'in'], [/^(out)$/, 'فاکتورهای فروش', invoices, 'out'],
  [/^(in)\/new$/, 'ورود کالا', invoiceForm, 'in'], [/^(out)\/new$/, 'خروج کالا', invoiceForm, 'out'],
  [/^((?:in|out)-\d+)$/, 'فاکتور', invoice, null],
  [/^stock$/, 'انبار', stockPage, 'stock'], [/^stock\/([\w-]+)$/, 'کالا', productPage, 'stock'],
  [/^moves$/, 'جابه‌جایی بین انبارها', moves, 'moves'], [/^moves\/new$/, 'جابه‌جایی تازه', moveForm, 'moves'],
  [/^packs$/, 'بسته‌بندی', packs, 'packs'], [/^packs\/new$/, 'بسته‌بندی تازه', packForm, 'packs'],
];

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
    <aside aria-hidden="true"><i></i><img src="${root}assets/img/p/yellow-millet-sack.webp" alt=""><img src="${root}assets/img/p/layer-feed-sack.webp" alt=""><img src="${root}assets/img/p/red-millet-sack.webp" alt=""></aside>`;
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
      <nav aria-label="بخش‌ها">${menu.map(([r, i, t]) => `<a href="#/${r}" data-r="${r}">${ic(i)}${t}</a>`).join('')}</nav>
      <div class="me"><span>${name.slice(0, 1)}</span><div><b>${name}</b><small>مدیر</small></div><button type="button" class="icon" data-out aria-label="خروج از حساب" title="خروج از حساب">${ic('log-out')}</button></div>
      <button type="button" class="again" data-reset>${ic('rotate-ccw')}بازگرداندن داده‌های نمونه</button></aside>
    <div class="body"><header class="bar"><button type="button" class="icon burger" aria-label="منو" aria-expanded="false">${ic('menu')}</button><a class="mark" href="#/" aria-label="داشبورد"><img src="${root === './' ? 'panel/' : ''}app/img/mark.svg" alt="" width="44" height="44"></a><p data-title></p>
      <div class="fast"><a class="btn green" href="#/in/new">${ic('arrow-down-to-line')}<span>ورود کالا</span></a><a class="btn yellow" href="#/out/new">${ic('arrow-up-from-line')}<span>خروج کالا</span></a></div></header>
      <main id="main" tabindex="-1"></main></div><div class="shade" hidden></div>`;
  const side = app.querySelector('.side'), burger = app.querySelector('.burger'), shade = app.querySelector('.shade');
  const open = on => { side.classList.toggle('on', on); shade.hidden = !on; burger.setAttribute('aria-expanded', on); if (on) side.querySelector('nav a').focus(); };
  burger.onclick = () => open(true);
  shade.onclick = () => open(false);
  side.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  side.addEventListener('keydown', e => { if (e.key === 'Escape' && !shade.hidden) { open(false); burger.focus(); } });
  app.querySelector('.skip').onclick = e => { e.preventDefault(); document.getElementById('main').focus(); };
  app.querySelector('[data-out]').onclick = () => { signOut(); draw(); };
  app.querySelector('[data-reset]').onclick = async () => {
    if (await ask('داده‌های نمونه برگردد؟', 'همه فاکتورها و جابه‌جایی‌هایی که در این مرورگر ثبت کرده‌اید پاک می‌شود.', 'پاک کردن و برگرداندن')) { reset(); location.hash = '#/'; draw(); toast('داده‌های نمونه برگشت'); }
  };
}

let shown = null;
function draw() {
  if (!me()) { shown = null; return login(); }
  frame();
  const path = location.hash.replace(/^#\/?/, '');
  const hit = routes.find(r => r[0].test(path));
  if (!hit) { location.replace('#/'); return; }
  const [re, title, page, item] = hit, arg = path.match(re)[1];
  const main = document.getElementById('main');
  main.onclick = main.oninput = main.onchange = main.onsubmit = main.onkeydown = null;
  main.className = '';
  const on = item ?? arg.split('-')[0];
  for (const a of app.querySelectorAll('.side nav a')) a.toggleAttribute('aria-current', a.dataset.r === on);
  app.querySelector('[data-title]').textContent = fullDate(Date.now());
  document.title = `${title} | پنل پرنده بازا`;
  page(main, arg);
  if (shown !== null && shown !== path) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  shown = path;
}
addEventListener('hashchange', draw);
draw();
