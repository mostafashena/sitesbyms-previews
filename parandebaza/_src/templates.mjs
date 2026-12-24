import { products, birds, kinds, kindShots, sizes, credits, bySlug, isBulk, BAG, WHOLESALE } from '../assets/catalog.js';
import { num, toman, weight, packName } from '../assets/format.js';
import { href, productRoute, articleRoute } from '../assets/routes.js';
import { ic, card, shot, orderBox, kindName, birdNames, packPrice } from '../assets/views.js';
import { articles } from './articles.mjs';
import { descriptions } from './descriptions.mjs';
import { contact, channels } from '../assets/contact.js';
import { legal, faq, updated } from './legal.mjs';
import { existsSync } from 'node:fs';

const photo = (c, n) => `${c.root}assets/img/b/${n}.webp`;
const link = (c, name, label, sub) => `<a href="${href(name, { ...c, sub })}">${label}</a>`;

export function header(c, active) {
  const nav = [['products', 'محصولات'], ['home', 'خرید عمده', 'wholesale'], ['magazine', 'مجله'], ['about', 'درباره ما'], ['contact', 'تماس با ما']].map(([n, t, sub]) =>
    `<a href="${href(n, { ...c, sub })}"${active === n && !sub ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<a class="skip" href="#main">رفتن به محتوا</a>
<header class="top"><div class="wrap">
  <a class="logo" href="${href('home', c)}" aria-label="پرنده بازا، صفحه اصلی"><img src="${c.root}assets/img/logo-horizontal-on-green.svg" alt="" width="200" height="72"></a>
  <nav class="nav" aria-label="منوی اصلی">${nav}</nav>
  <button class="tool find-open" type="button" data-find aria-label="جست‌وجوی محصول">${ic('search')}<span>جست‌وجوی محصول</span></button>
  <a class="tool" href="${href('cart', c)}" aria-label="سبد خرید">${ic('shopping-bag')}<b data-cart-count hidden></b></a>
  <details class="menu"><summary class="tool" aria-label="منو">${ic('menu')}${ic('x')}</summary><nav aria-label="منوی موبایل">${link(c, 'home', 'خانه')}${nav}</nav></details>
</div></header>`;
}

const finder = (id, label) => `<div class="finder" data-finder><label class="vh" for="${id}">${label}</label>${ic('search')}
  <input id="${id}" type="search" role="combobox" aria-expanded="false" aria-controls="${id}-l" aria-autocomplete="list" autocomplete="off" placeholder="نام محصول یا پرنده"><ul id="${id}-l" role="listbox" aria-label="محصولات" hidden></ul></div>`;

const channel = (h, cls = '') => `<a class="chan ${h.key} ${cls}" href="${h.url}" data-chan${h.key === 'phone' ? '' : ' target="_blank" rel="noopener"'}><i>${ic(h.icon)}</i><span><b>${h.name}</b><small dir="ltr">${h.value}</small></span></a>`;

export const overlays = () => `<dialog class="findbox" data-findbox aria-label="جست‌وجوی محصول"><button class="tool" type="button" data-close aria-label="بستن">${ic('x')}</button>${finder('find-all', 'جست‌وجوی محصول')}</dialog>
<dialog class="sheet" data-sheetbox aria-labelledby="sheet-t"></dialog>
<details class="talk" data-talk><summary aria-label="راه‌های تماس">${ic('message-circle')}${ic('x')}</summary><div>${channels.map(h => channel(h, 'small')).join('')}</div></details>`;

export const footer = c => `<footer class="foot"><div class="wrap">
  <div class="call"><img src="${c.root}assets/img/pallet.webp?v=2" alt="" loading="lazy"><div><h2>سفارش و مشاوره</h2><a class="tel" href="${channels[0].url}" data-chan dir="ltr">${contact.phoneText}</a><p>${contact.address}</p></div>
   <ul>${channels.map(h => `<li><a class="${h.key}" href="${h.url}" data-chan${h.key === 'phone' ? '' : ' target="_blank" rel="noopener"'}>${ic(h.icon)}<span>${h.key === 'phone' ? 'تماس' : h.name}</span></a></li>`).join('')}</ul></div>
  <div class="brand"><img src="${c.root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="236" height="85" loading="lazy"><p>مرکز تخصصی ارزن و دان مرغ</p><p class="reach"><a href="${channels[0].url}" data-chan dir="ltr">${contact.phoneText}</a><span>${contact.address}</span></p></div>
  <nav class="goods" aria-label="محصولات"><h2>محصولات</h2>${Object.entries(kinds).map(([k, t]) => link(c, 'products', t, k)).join('')}${link(c, 'products', 'همه محصولات')}</nav>
  <nav aria-label="راهنمای خرید"><h2>راهنمای خرید</h2>${link(c, 'faq', 'سوال‌های پرتکرار')}${link(c, 'shipping', 'ارسال و مرجوعی')}${link(c, 'terms', 'قوانین خرید')}${link(c, 'privacy', 'حریم خصوصی')}</nav>
  <nav aria-label="پرنده بازا"><h2>پرنده بازا</h2>${link(c, 'about', 'درباره ما')}${link(c, 'contact', 'تماس با ما')}${link(c, 'magazine', 'مجله')}${link(c, 'credits', 'منبع عکس‌ها')}</nav>
  <div class="trust"><h2>نماد اعتماد</h2><div>${ic('shield')}<b>اینماد</b><small>پس از دریافت کد مشتری</small></div></div>
  <p class="note">نسخه اولیه برای بررسی. قیمت‌ها، موجودی و اطلاعات تماس نمونه است و سفارش واقعی ثبت نمی‌شود.</p>
</div></footer>`;

const story = (c, a, big) => `<article class="story${big ? ' big' : ''}"><a href="${href(articleRoute(a.slug), c)}"><div class="ph"><img src="${photo(c, a.cover)}" alt="" loading="lazy" style="object-position:${a.at}"></div><div><small>${a.topic}، ${num(a.min)} دقیقه</small><h3>${a.title}</h3>${big ? `<p>${a.lead}</p>` : ''}</div></a></article>`;
const inKind = k => products.filter(p => p.kind === k).length;
const count = b => products.filter(p => p.birds.includes(b)).length;

export const home = c => `
<section class="hero">
  <div class="stage" aria-hidden="true"><i class="sun"></i><picture><source media="(max-width:860px)" srcset="${c.root}assets/img/hero-m.webp?v=2"><img src="${c.root}assets/img/hero.webp?v=2" alt="" fetchpriority="high"></picture></div>
  <div class="wrap"><div class="say"><h1>ارزن، غلات و خوراک پرندگان</h1><p>از بسته ۲۰۰ گرمی تا بار چند تنی.</p>
  ${finder('find-home', 'دنبال چه محصولی هستید؟')}</div></div>
</section>
<section class="kinds"><div class="wrap">
  <h2>دسته‌بندی محصولات</h2>
  <ul>${Object.entries(kinds).map(([k, t]) => `<li><a href="${href('products', { ...c, sub: k })}"><img src="${shot(c, kindShots[k], 'bowl')}" alt="" width="900" height="900" loading="lazy"><b>${t}</b><small>${num(inKind(k))} محصول</small></a></li>`).join('')}</ul>
</div></section>
<section class="birds"><div class="wrap">
  <h2>خوراک مناسب برای</h2>
  <div class="mosaic">${Object.entries(birds).map(([k, b]) => `<a href="${href('products', { ...c, sub: k })}"><img src="${photo(c, b.photo)}" alt="" loading="lazy" style="object-position:${b.at}"><span><b>${b.name}</b><small>${num(count(k))} محصول</small></span></a>`).join('')}</div>
</div></section>
<section class="range"><div class="wrap">
  <div class="head"><h2>محصولات</h2><a class="more" href="${href('products', c)}">همه محصولات ${ic('arrow-left')}</a></div>
  <div class="grid">${['pigeon-mix', 'foreign-millet', 'gohardaneh-layer', 'cockatiel-mix', 'corn', 'sehramiz-pigeon', 'hemp-seed', 'gohardaneh-starter'].map(s => card(c, bySlug[s])).join('')}</div>
</div></section>
<section class="whole" id="wholesale"><div class="wrap">
  <img src="${c.root}assets/img/pallet.webp?v=2" alt="پالت کیسه‌های پرنده بازا" width="1100" height="900" loading="lazy">
  <div><h2>خرید عمده</h2><p>کیسه، بسته کوچک و سفارش وزنی را در یک بار جمع کنید. قیمت با وزن هر محصول حساب می‌شود.</p>
  <dl><div><dt>از ${weight(BAG)}</dt><dd>قیمت کیسه</dd></div><div><dt>از ${weight(WHOLESALE)}</dt><dd>۵٪ کمتر از قیمت کیسه</dd></div></dl>
  <a class="btn y" href="${href('products', { ...c, sub: 'bag' })}">انتخاب محصول ${ic('arrow-left')}</a></div>
</div></section>
<section class="mag"><div class="wrap">
  <div class="head"><h2>مجله</h2><a class="more" href="${href('magazine', c)}">همه مطلب‌ها ${ic('arrow-left')}</a></div>
  <div class="stories">${articles.map((a, i) => story(c, a, !i)).join('')}</div>
</div></section>`;

const facet = (name, title, options) => `<fieldset><legend>${title}</legend>${options.map(([v, t, n]) => `<label><input type="checkbox" name="${name}" value="${v}"><span>${t}</span><small>${num(n)}</small></label>`).join('')}</fieldset>`;

export const list = c => `
<section class="plp"><div class="wrap">
  <h1>محصولات</h1>
  <div class="tools"><label class="find">${ic('search')}<span class="vh">جست‌وجو در محصولات</span><input id="find" type="search" placeholder="نام محصول یا پرنده" autocomplete="off"></label>
    <button class="btn w filter-open" type="button" data-filters>${ic('sliders-horizontal')}فیلتر<b data-filter-count hidden></b></button>
    <label class="sel"><span class="vh">ترتیب</span><select id="sort"><option value="">پیش‌فرض</option><option value="up">ارزان‌ترین</option><option value="down">گران‌ترین</option></select></label></div>
  <div class="cols">
    <form class="facets" data-facets><div class="fhead"><h2>فیلتر</h2><button class="tool" type="button" data-filters aria-label="بستن فیلتر">${ic('x')}</button></div>
      ${facet('bird', 'مناسب برای', Object.entries(birds).map(([k, b]) => [k, b.name, count(k)]))}
      ${facet('kind', 'نوع', Object.entries(kinds).map(([k, t]) => [k, t, inKind(k)]))}
      ${facet('size', 'بسته‌بندی', Object.entries(sizes).map(([k, [t, ok]]) => [k, t, products.filter(p => p.packs.some(x => ok(x.g))).length]))}
      <button class="btn y wide" type="button" data-filters>دیدن محصولات</button></form>
    <div><div class="state"><p data-count aria-live="polite">${num(products.length)} محصول</p><div class="active" data-active></div></div>
      <div class="grid" data-grid>${products.map((p, i) => card(c, p, i > 3)).join('')}</div>
      <button class="btn g loadmore" type="button" data-more hidden>محصولات بیشتر</button>
      <div class="empty" data-none hidden><h2>محصولی پیدا نشد</h2><p>عبارت دیگری بنویسید یا فیلترها را بردارید.</p><button class="btn y" type="button" data-reset>نمایش همه</button></div></div>
  </div>
</div></section>`;

export const product = (c, p) => {
  const ready = ([k]) => k !== 'bowl' || existsSync(new URL(`../assets/img/p/${p.slug}-bowl.webp`, import.meta.url));
  const own = !p.brand; // other brands get a plain bag without our logo, and no small pack of ours
  const views = [['bag', p.tone, `کیسه ${p.name}`], ['bowl', 'full', `${p.name} در کاسه`], own && ['pack', p.tone, `بسته ${p.name}`], ['mac', 'full', `${p.name} از نزدیک`], ['photo', 'full', birdNames(p)]].filter(v => v && ready(v));
  const src = (k, s) => k === 'photo' ? photo(c, p.photo) : shot(c, p.slug, k, s);
  const related = products.filter(o => o !== p).map(o => [o.birds.filter(b => p.birds.includes(b)).length * 2 + (o.kind === p.kind), o]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
  const d = descriptions[p.slug];
  const read = [...new Set([...articles.filter(a => a.product.includes(p.slug)), ...articles])].slice(0, 2);
  return `
<section class="pdp" data-product="${p.slug}"><div class="wrap">
  <nav class="crumb" aria-label="مسیر">${link(c, 'home', 'خانه')}${link(c, 'products', 'محصولات')}<span aria-current="page">${p.name}</span></nav>
  <div class="cols">
    <div class="gallery" data-gallery role="group" aria-label="عکس‌های ${p.name}">
      <div class="rail" data-rail tabindex="0">${views.map(([k, t, alt], i) => `<figure class="${t} ${k}"><img src="${src(k)}" alt="${alt}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></figure>`).join('')}</div>
      <button class="arrow prev" type="button" data-go="-1" aria-label="عکس قبلی">${ic('chevron-right')}</button><button class="arrow next" type="button" data-go="1" aria-label="عکس بعدی">${ic('chevron-left')}</button>
      <div class="thumbs">${views.map(([k, t, alt], i) => `<button type="button" class="${t} ${k}" data-thumb="${i}" aria-label="${alt}"${i ? '' : ' aria-current="true"'}><img src="${src(k, true)}" alt="" loading="lazy"></button>`).join('')}</div>
    </div>
    <div class="buy"><h1>${p.name}</h1><p class="use">${p.use}</p><p class="desc">${p.text}</p>
      ${orderBox(c, p)}</div>
  </div>
  <div class="facts"><div class="about"><h2>توضیحات</h2>${d.about.map(t => `<p>${t}</p>`).join('')}<h3>روش مصرف</h3><p>${d.use}</p><h3>نگهداری</h3><p>${d.store}</p></div>
    <aside><h2>مشخصات</h2><dl>${p.brand ? `<div><dt>برند</dt><dd>${p.brand}</dd></div>` : ''}<div><dt>محتوا</dt><dd>${p.contents}</dd></div><div><dt>مناسب</dt><dd>${birdNames(p)}</dd></div><div><dt>نوع</dt><dd>${kindName(p)}</dd></div><div><dt>بسته‌ها</dt><dd>${p.packs.map(k => weight(k.g)).join('، ')}</dd></div></dl>
    ${isBulk(p) ? `<h2>قیمت هر کیلو</h2><ol class="tiers">${[['bag', 'از ۵۰ کیلو'], ['wholesale', 'از ۵۰۰ کیلو']].map(([k, t]) => `<li data-tier="${k}"><span>${t}</span><b>${toman(p.perKg[k])}</b></li>`).join('')}</ol><p>برای کیسه و سفارش وزنی. ${p.packs.length > 1 ? 'بسته‌های کوچک قیمت خودشان را دارند.' : ''}</p>` : ''}</aside></div>
  <div class="head"><h2>محصولات نزدیک</h2></div>
  <div class="grid">${related.map(o => card(c, o)).join('')}</div>
  <div class="head second"><h2>از مجله</h2></div>
  <div class="stories two">${read.map(a => story(c, a)).join('')}</div>
</div></section>`;
};

export const cart = () => `
<section class="cart"><div class="wrap"><h1>سبد خرید</h1><div data-cart><p class="wait">در حال خواندن سبد خرید…</p></div></div></section>`;

const provinces = 'آذربایجان شرقی،آذربایجان غربی،اردبیل،اصفهان،البرز،ایلام،بوشهر،تهران،چهارمحال و بختیاری،خراسان جنوبی،خراسان رضوی،خراسان شمالی،خوزستان،زنجان،سمنان،سیستان و بلوچستان،فارس،قزوین،قم،کردستان،کرمان،کرمانشاه،کهگیلویه و بویراحمد،گلستان،گیلان،لرستان،مازندران،مرکزی،هرمزگان،همدان،یزد'.split('،');
const field = (id, label, attrs, cls = '') => `<div class="fld ${cls}"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs} aria-describedby="${id}-e"><p class="err" id="${id}-e"></p></div>`;
const hold = `<div class="hold" data-hold hidden>${ic('lock-keyhole')}<p><b>موجودی برای شما نگه داشته شده</b><span>تا پایان این زمان به خریدار دیگری فروخته نمی‌شود.</span></p><time data-clock role="timer"></time><i data-hold-bar></i></div>`;

export const checkout = c => `
<section class="check"><div class="wrap" data-checkout><h1>تکمیل خرید</h1>${hold}<div class="cols">
  <form data-order novalidate>
    <fieldset><legend>گیرنده</legend><div class="two">
      ${field('name', 'نام و نام خانوادگی', 'autocomplete="name"')}
      ${field('mobile', 'شماره موبایل', 'autocomplete="tel" inputmode="tel" dir="ltr" placeholder="۰۹۱۲ ۰۰۰ ۰۰۰۰"')}</div></fieldset>
    <fieldset><legend>روش تحویل</legend><div class="opts">
      ${[['freight', 'truck', 'باربری', 'به همه شهرها، کرایه با باربری'], ['city', 'map-pin', 'ارسال شهری', 'پیک یا وانت، داخل شهر'], ['pickup', 'store', 'تحویل از انبار', 'خودتان تحویل می‌گیرید']].map(([v, i, t, d], n) => `<label><input type="radio" name="ship" value="${v}"${n ? '' : ' checked'}><span>${ic(i)}<b>${t}</b><small>${d}</small><em data-ship-price="${v}"></em></span></label>`).join('')}</div></fieldset>
    <fieldset data-address><legend>نشانی</legend><div class="two">
      <div class="fld"><label for="province-b">استان</label><input type="hidden" name="province"><button class="pickbtn" type="button" id="province-b" aria-haspopup="dialog" aria-describedby="province-e">انتخاب استان</button><p class="err" id="province-e"></p></div>
      ${field('city', 'شهر', 'autocomplete="address-level2"')}
      ${field('address', 'نشانی کامل', 'autocomplete="street-address"', 'wide')}
      ${field('postal', 'کد پستی، اختیاری', 'autocomplete="postal-code" inputmode="numeric" dir="ltr" maxlength="12"')}</div></fieldset>
    <fieldset><legend>پرداخت</legend><p class="payline">${ic('credit-card')}پرداخت اینترنتی با کارت بانکی</p><p class="agree">با پرداخت، ${link(c, 'terms', 'قوانین خرید')} و ${link(c, 'shipping', 'شرایط ارسال و مرجوعی')} را می‌پذیرید.</p></fieldset>
    <p class="msg bad" data-form-msg role="alert"></p>
    <button class="btn y wide" type="submit">پرداخت <span data-pay></span></button>
  </form>
  <aside class="sum" data-summary></aside>
</div></div>
<dialog class="pick" data-pick aria-labelledby="pick-t"><div class="pickhead"><h2 id="pick-t" tabindex="-1">انتخاب استان</h2><button class="tool" type="button" data-close aria-label="بستن">${ic('x')}</button>
  <label class="find">${ic('search')}<span class="vh">جست‌وجوی استان</span><input type="search" placeholder="نام استان" autocomplete="off" enterkeyhint="done"></label></div>
  <ul>${provinces.map(p => `<li><button type="button" data-province="${p}">${p}</button></li>`).join('')}</ul><p class="none" hidden>استانی با این نام پیدا نشد.</p></dialog>
<dialog class="gate" data-gate aria-labelledby="gate-t"><h2 id="gate-t">درگاه پرداخت آزمایشی</h2><p>این صفحه جای درگاه بانک است. پولی جابه‌جا نمی‌شود.</p><strong data-gate-total></strong><p class="left">${ic('clock')}<time data-clock></time></p>
  <button class="btn y wide" type="button" data-pay-ok>پرداخت موفق</button><button class="btn red wide" type="button" data-pay-fail>پرداخت ناموفق</button><button class="btn g wide" type="button" data-pay-late>تمام شدن ۱۵ دقیقه</button><button class="btn plain wide" type="button" data-cancel>انصراف</button></dialog>
</section>`;

export const failed = () => `<section class="result"><div class="wrap" data-failed>${hold}<div class="box"></div></div></section>`;
export const invoice = () => `<section class="result"><div class="wrap" data-invoice></div></section>`;

export const magazine = c => `<section class="mag page"><div class="wrap"><h1>مجله</h1><p class="sub">خواندنی‌های کوتاه درباره انتخاب، خرید و نگهداری دان.</p><div class="stories">${articles.map((a, i) => story(c, a, !i)).join('')}</div></div></section>`;

export const article = (c, a) => `<article class="post"><div class="wrap">
  <nav class="crumb" aria-label="مسیر">${link(c, 'home', 'خانه')}${link(c, 'magazine', 'مجله')}<span aria-current="page">${a.topic}</span></nav>
  <h1>${a.title}</h1><p class="lead">${a.lead}</p>
  <img class="hero-ph" src="${photo(c, a.cover)}" alt="" style="object-position:${a.at}">
  <div class="body">${a.body}<p class="src">منبع: ${a.sources.map(([t, u]) => `<a href="${u}" rel="noopener" target="_blank" dir="ltr">${t}</a>`).join('، ')}</p></div>
  <div class="head"><h2>محصولات این مطلب</h2></div><div class="grid">${a.product.map(s => card(c, bySlug[s])).join('')}</div>
  <div class="head second"><h2>مطلب‌های دیگر</h2></div><div class="stories three">${articles.filter(o => o !== a).map(o => story(c, o)).join('')}</div>
</div></article>`;

export const creditsPage = () => `<section class="post"><div class="wrap"><h1>منبع عکس‌ها</h1><p class="lead">این عکس‌ها با مجوز <span dir="ltr">CC BY 2.0</span> استفاده و برای سایت برش داده شده‌اند. عکس کیسه‌ها، بسته‌ها و دانه‌ها تصویر سه‌بعدی نمونه است.</p>
  <ul class="credits">${credits.map(([t, a, u]) => `<li><span>${t}</span><a href="${u}" target="_blank" rel="noopener" dir="ltr">${a.replace('&', '&amp;')}</a></li>`).join('')}</ul></div></section>`;
export { packPrice };

/* ---------- information pages ---------- */
const crumbs = (c, t) => `<nav class="crumb" aria-label="مسیر">${link(c, 'home', 'خانه')}<span aria-current="page">${t}</span></nav>`;
const askUs = (c, title = 'جواب سوالتان را پیدا نکردید؟') => `<div class="askus"><h2>${title}</h2><div>${channels.map(h => channel(h, 'small')).join('')}</div></div>`;

export const about = c => `<section class="info-page"><div class="wrap">${crumbs(c, 'درباره ما')}
  <figure class="front"><img src="${c.root}assets/img/store-front.webp" alt="نمای فروشگاه پرنده بازا" width="1500" height="780" fetchpriority="high"><figcaption>تصویر نمونه فروشگاه</figcaption></figure>
  <div class="intro"><h1>درباره پرنده بازا</h1><div><p>پرنده بازا مرکز تخصصی ارزن و دان مرغ است. از پرنده خانگی شما تا مرغداری و پرنده‌فروشی، خوراک خوب و تازه را با خیال راحت از ما بخرید.</p></div></div>
  <ul class="values">${[['user', 'مشتری‌مداری', 'رضایت شما برای ما از هر فروشی مهم‌تر است.'], ['shield', 'تضمین کیفیت', 'دان تمیز، تازه و سالم به دستتان می‌رسد.'], ['message-circle', 'مشاوره تخصصی', 'کمک می‌کنیم خوراک مناسب پرنده‌تان را پیدا کنید.'], ['truck', 'ارسال سریع', 'سفارش شما را زود آماده و به همه شهرها می‌فرستیم.']].map(([i, t, p]) => `<li>${ic(i)}<h3>${t}</h3><p>${p}</p></li>`).join('')}</ul>
  <div class="head second"><h2>چه می‌فروشیم</h2></div>
  <div class="sells">${['millet', 'mix', 'feed'].map(k => [k, kindShots[k]]).map(([k, s]) => `<a href="${href('products', { ...c, sub: k })}"><img src="${shot(c, s, 'bowl')}" alt="" width="900" height="900" loading="lazy"><b>${kinds[k]}</b></a>`).join('')}</div>
  ${askUs(c, 'برای خرید عمده یا مشاوره')}
</div></section>`;

const sampleMap = `<svg viewBox="0 0 640 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="640" height="420" fill="#E9E1CE"/><path d="M0 330C120 300 170 360 300 330S520 250 640 280V420H0Z" fill="#CFE0D2"/><rect x="430" y="36" width="150" height="96" rx="14" fill="#CFE0D2"/><g fill="none" stroke="#fff" stroke-linecap="round"><path d="M-20 210H660M210-20V440" stroke-width="26"/><path d="M-20 90 660 150M400-20 470 440M90-20V440M-20 300 420 260" stroke-width="12"/></g><g fill="#DDD3BB"><rect x="116" y="112" width="66" height="70" rx="8"/><rect x="246" y="128" width="58" height="52" rx="8"/><rect x="318" y="134" width="74" height="46" rx="8"/><rect x="246" y="236" width="80" height="22" rx="8"/><rect x="116" y="236" width="60" height="36" rx="8"/></g></svg>`;

export const contactPage = c => `<section class="info-page"><div class="wrap">${crumbs(c, 'تماس با ما')}
  <div class="reachus"><div class="talkbox"><h1>تماس با ما</h1><p>برای سفارش تلفنی، خرید عمده، فله یا پیگیری سفارش.</p><p class="opened" data-open hidden></p>
    <div class="chans">${channels.map(h => channel(h)).join('')}</div></div>
   <div class="place"><div class="map">${sampleMap}<span class="pin">${ic('map-pin')}</span></div>
    <div class="addr"><div><h2>فروشگاه و انبار</h2><p>${contact.address}</p></div><a class="btn g" href="${contact.map}" data-chan target="_blank" rel="noopener">${ic('navigation')}مسیریابی</a></div></div></div>
  <div class="cards3"><div><h2>ساعت کار</h2><dl>${contact.hours.map(h => `<div><dt>${h.name}</dt><dd>${h.from ? `${num(h.from)} تا ${num(h.to)}` : 'تعطیل'}</dd></div>`).join('')}</dl></div>
   <div><h2>شکایت و پیگیری</h2><p>شماره سفارش را همراه عکس بفرستید تا زودتر رسیدگی کنیم.</p><a class="mail" href="mailto:${contact.email}" data-chan dir="ltr">${ic('mail')}${contact.email}</a>${link(c, 'shipping', 'شرایط ارسال و مرجوعی')}</div>
   <div><h2>مشخصات فروشنده</h2><p>نام حقوقی، شناسه ملی و کد پستی پیش از راه‌اندازی اینجا نوشته می‌شود.</p></div></div>
</div></section>`;

const helpNav = (c, active) => `<nav class="helpnav" aria-label="راهنمای خرید">${[['faq', 'سوال‌های پرتکرار'], ['shipping', 'ارسال و مرجوعی'], ['terms', 'قوانین خرید'], ['privacy', 'حریم خصوصی']].map(([n, t]) => `<a href="${href(n, c)}"${n === active ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;

export const legalPage = (c, key) => {
  const p = legal[key];
  return `<section class="info-page"><div class="wrap">${crumbs(c, p.title)}${helpNav(c, key)}
  <h1>${p.title}</h1><p class="sub">${p.lead}</p>
  <ul class="points">${p.points.map(([i, t]) => `<li>${ic(i)}<b>${t}</b></li>`).join('')}</ul>
  <div class="paper"><nav class="toc" aria-label="بخش‌های این صفحه">${p.parts.map(([id, t]) => link(c, key, t, id)).join('')}</nav>
   <div class="text">${p.parts.map(([id, t, html]) => `<section id="${id}"><h2>${t}</h2>${html}</section>`).join('')}<p class="date">آخرین تغییر: ${updated}</p></div></div>
  ${askUs(c, 'سوالی دارید؟')}</div></section>`;
};

export const faqPage = c => `<section class="info-page"><div class="wrap">${crumbs(c, 'سوال‌های پرتکرار')}${helpNav(c, 'faq')}
  <h1>سوال‌های پرتکرار</h1>
  ${faq.map(([group, list]) => `<div class="qa"><h2>${group}</h2><div>${list.map(([q, a, more]) => `<details><summary>${q}${ic('plus')}</summary><p>${a}</p>${more ? `<a class="more" href="${href(more[0], c)}">${more[1]} ${ic('arrow-left')}</a>` : ''}</details>`).join('')}</div></div>`).join('')}
  ${askUs(c)}</div></section>`;
