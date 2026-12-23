import { products, filters, BAG } from '../assets/catalog.js';
import { num, toman, weight, packName } from '../assets/format.js';
import { cost } from '../assets/engine.js';
import { href, productRoute } from '../assets/routes.js';

export const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const bagPrice = p => cost(BAG, p.perKg.bag);
const sack = (c, p, { small, lazy = true, alt = '' } = {}) =>
  `<img class="sack" src="${c.root}assets/img/${p.slug}${small ? '-s' : ''}.webp" width="618" height="934" alt="${alt}"${lazy ? ' loading="lazy"' : ''}>`;

export function header(c, active) {
  const link = (name, label, sub) => `<a href="${href(name, { ...c, sub })}"${active === name && !sub ? ' aria-current="page"' : ''}>${label}</a>`;
  const nav = link('home', 'خانه') + link('products', 'محصولات') + link('home', 'سفارش وزنی', 'order') + link('home', 'خرید عمده', 'wholesale');
  return `<a class="skip" href="#main">رفتن به محتوا</a>
<header class="top"><div class="wrap">
  <a class="logo" href="${href('home', c)}" aria-label="پرنده بازا، صفحهٔ اصلی"><img src="${c.root}assets/img/logo-horizontal-on-green.svg" alt="" width="200" height="72"></a>
  <nav class="nav" aria-label="منوی اصلی">${nav}</nav>
  <a class="cartlink" href="${href('cart', c)}">${ic('shopping-bag')}<span>سبد خرید</span><b data-cart-count hidden></b></a>
  <details class="menu"><summary aria-label="منو">${ic('menu')}${ic('x')}</summary><nav aria-label="منوی موبایل">${nav}</nav></details>
</div></header>`;
}

export const footer = c => `<footer class="foot"><div class="wrap">
  <div><img src="${c.root}assets/img/logo-horizontal-on-green.svg" alt="پرنده بازا" width="236" height="85" loading="lazy"><p>مرکز تخصصی ارزن و دان مرغ</p></div>
  <nav aria-label="محصولات">${products.map(p => `<a href="${href(productRoute(p.slug), c)}">${p.name}</a>`).join('')}</nav>
  <nav aria-label="خرید"><a href="${href('products', c)}">همهٔ محصولات</a><a href="${href('home', { ...c, sub: 'order' })}">سفارش وزنی</a><a href="${href('home', { ...c, sub: 'wholesale' })}">خرید عمده</a><a href="${href('cart', c)}">سبد خرید</a></nav>
  <p class="note">نسخهٔ اولیه برای بررسی. قیمت‌ها، موجودی و توضیح محصولات نمونه است و سفارش واقعی ثبت نمی‌شود.<span dir="ltr">Rooster photo: Mark Peters Photography, CC BY 2.0, edited</span></p>
</div></footer>`;

const panel = (c, p) => `<article class="panel ${p.tone}">
  <a class="cover" href="${href(productRoute(p.slug), c)}" aria-label="${p.name}"></a>
  <div class="txt"><h3>${p.name}</h3><p>${p.use}</p><div class="pr"><b>${num(p.perKg.bag)}</b>تومان، هر کیلو<br>در کیسهٔ ۵۰ کیلویی</div></div>
  ${sack(c, p)}
</article>`;

const birds = [
  ['مرغ عشق، فنچ و قناری', 'white-millet'], ['کبوتر', 'red-millet'], ['مرغ تخم‌گذار', 'layer-feed'],
  ['مرغ گوشتی', 'broiler-feed'], ['جوجه', 'chick-feed'],
];
const get = s => products.find(p => p.slug === s);

export const amountField = (id, value, unit) => `<div class="amount">
  <input id="${id}" name="amount" inputmode="decimal" autocomplete="off" value="${value}" aria-label="مقدار" aria-describedby="${id}-msg">
  <div class="units" role="radiogroup" aria-label="واحد">${[['g', 'گرم'], ['kg', 'کیلو'], ['t', 'تن']].map(([v, t]) =>
    `<label><input type="radio" name="${id}-unit" value="${v}"${v === unit ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
</div>`;

const oneTon = () => {
  const n = 18, s = i => `<i class="${i < n ? '' : 'light'}">${i < n ? '' : '<b>۴۹</b>'}</i>`;
  return `<div class="ton" role="img" aria-label="هجده کیسهٔ ۵۰ کیلویی، دو کیسهٔ ۴۹ کیلویی و دو کیلو برای کامل شدن وزن، در مجموع هزار کیلو">
    <div class="stack white-millet">${Array.from({ length: 20 }, (_, i) => s(i)).join('')}</div>
    <dl><div><dt>۱۸ کیسهٔ ۵۰ کیلویی</dt><dd>۹۰۰ کیلو</dd></div><div class="light"><dt>۲ کیسهٔ ۴۹ کیلویی</dt><dd>۹۸ کیلو</dd></div><div class="fill"><dt>برای کامل شدن وزن</dt><dd>۲ کیلو</dd></div><div class="sum"><dt>تحویل شما</dt><dd>۱٬۰۰۰ کیلو</dd></div></dl></div>`;
};

export const home = c => `
<section class="hero">
  <div class="stage" aria-hidden="true"><i class="sun"></i><picture><source media="(max-width:860px)" srcset="${c.root}assets/img/hero-m.webp"><img src="${c.root}assets/img/hero.webp" alt="" fetchpriority="high"></picture></div>
  <div class="wrap"><div class="say"><h1>انواع ارزن<br>و دان مرغ</h1><p>از ۱۰۰ گرم تا چند تن. کیسه‌ای بخرید یا وزن دلخواهتان را بنویسید.</p>
  <div class="acts"><a class="btn y" href="${href('products', c)}">دیدن محصولات ${ic('arrow-left')}</a><a class="btn line" href="${href('home', { ...c, sub: 'order' })}">سفارش وزنی</a></div></div></div>
</section>
<section class="quick" id="order"><div class="wrap"><form class="qform" data-quick novalidate>
  <h2>چقدر لازم دارید؟</h2>
  <div class="qrow">
    <label class="sel"><span class="vh">محصول</span><select id="q-product" name="slug">${products.map(p => `<option value="${p.slug}">${p.name}</option>`).join('')}</select></label>
    ${amountField('q-amount', '۱', 't')}
    <div class="qsum" aria-live="polite"><strong data-q-total></strong><span data-q-kg></span></div>
    <button class="btn y" type="submit">افزودن به سبد</button>
  </div>
  <p class="msg" id="q-amount-msg" data-q-msg aria-live="polite"></p>
</form></div></section>
<section class="range"><div class="wrap">
  <div class="head"><h2>محصولات</h2><a class="more" href="${href('products', c)}">همهٔ محصولات ${ic('arrow-left')}</a></div>
  <div class="bento">${products.map(p => panel(c, p)).join('')}</div>
</div></section>
<section class="birds"><div class="wrap">
  <h2>برای کدام پرنده؟</h2>
  <ul>${birds.map(([b, s]) => `<li><a href="${href(productRoute(s), c)}">${sack(c, get(s), { small: true })}<b>${b}</b><span>${get(s).name}</span>${ic('arrow-left')}</a></li>`).join('')}</ul>
</div></section>
<section class="promise"><div class="wrap">
  <div><h2>یک تن، یعنی ۱٬۰۰۰ کیلو</h2><p>وزن کیسه‌ها همیشه دقیقاً یکی نیست. ممکن است یکی ۵۰ کیلو باشد و دیگری ۴۹ کیلو. ما وزن واقعی را حساب می‌کنیم و اگر کم بود، کسری را به همان قیمت سفارش کامل می‌کنیم.</p><p>پیش از پرداخت می‌بینید سفارش از چه کیسه‌هایی تشکیل شده است.</p></div>
  ${oneTon()}
</div></section>
<section class="loose"><div class="wrap">
  <img src="${c.root}assets/img/loose.jpg" width="1020" height="1360" alt="کیسهٔ دان مرغ تخم‌گذار پرنده بازا کنار یک کاسه ارزن" loading="lazy">
  <div><h2>کم هم می‌فروشیم</h2><p>برای چند پرندهٔ خانگی لازم نیست کیسهٔ کامل بخرید. بستهٔ آماده بردارید یا همان مقداری را که می‌خواهید فله سفارش بدهید.</p>
  <ul>${get('white-millet').packs.filter(k => k.g < BAG).map(k => `<li><a href="${href('p-white-millet', c)}"><span>${packName(k.g)} ارزن سفید</span><b>${toman(cost(k.g, k.perKg))}</b></a></li>`).join('')}<li><a href="${href('p-white-millet', c)}"><span>فله، هر کیلو ارزن سفید</span><b>${toman(get('white-millet').perKg.loose)}</b></a></li></ul></div>
</div></section>
<section class="whole" id="wholesale"><div class="wrap">
  <div class="intro"><h2>خرید عمده</h2><p>قیمت هر کیلو با وزن سفارش تغییر می‌کند. کیسه‌ها و سفارش وزنی هر محصول با هم جمع می‌شوند.</p><img src="${c.root}assets/img/pallet.webp" alt="" loading="lazy"></div>
  <table><caption class="vh">قیمت هر کیلو به تومان</caption><thead><tr><th scope="col">هر کیلو، تومان</th><th scope="col">کمتر از ۵۰ کیلو</th><th scope="col">از ۵۰ کیلو</th><th scope="col">از ۵۰۰ کیلو</th></tr></thead>
  <tbody>${products.map(p => `<tr><th scope="row"><a href="${href(productRoute(p.slug), c)}">${p.name}</a></th><td>${num(p.perKg.loose)}</td><td>${num(p.perKg.bag)}</td><td>${num(p.perKg.wholesale)}</td></tr>`).join('')}</tbody></table>
</div></section>`;

export const list = c => `
<section class="plp"><div class="wrap">
  <h1>محصولات</h1>
  <div class="tools"><label class="find">${ic('search')}<span class="vh">جست‌وجو</span><input id="find" type="search" placeholder="نام محصول یا پرنده" autocomplete="off"></label>
  <label class="sel"><span class="vh">ترتیب</span><select id="sort"><option value="">ترتیب پیش‌فرض</option><option value="up">ارزان‌ترین</option><option value="down">گران‌ترین</option></select></label></div>
  <div class="chips" role="group" aria-label="فیلتر محصولات">${filters.map(([v, t], i) => `<button type="button" data-filter="${v}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
  <p class="count" data-count aria-live="polite">${num(products.length)} محصول</p>
  <div class="grid" data-grid>${products.map((p, i) => `<article class="card" data-slug="${p.slug}">
    <a class="cover" href="${href(productRoute(p.slug), c)}" aria-label="${p.name}"></a>
    <div class="pic ${p.tone}">${sack(c, p, { lazy: i > 2 })}</div>
    <div class="info"><h2>${p.name}</h2><p>${p.use}</p>
      <dl><div><dt>کیسهٔ ۵۰ کیلویی</dt><dd>${toman(bagPrice(p))}</dd></div><div><dt>${packName(p.packs[0].g)}</dt><dd>${toman(cost(p.packs[0].g, p.packs[0].perKg))}</dd></div></dl>
      <div class="go"><button class="btn y" type="button" data-add-bag="${p.slug}">افزودن ۱ کیسه</button><a class="btn g" href="${href(productRoute(p.slug), c)}">وزن دیگر</a></div></div>
  </article>`).join('')}<a class="tile" data-tile href="${href('home', { ...c, sub: 'order' })}">${ic('scale')}<h2>وزن دقیق را می‌دانید؟</h2><p>گرم، کیلو یا تن را بنویسید و همان لحظه مبلغ را ببینید.</p><b>سفارش وزنی ${ic('arrow-left')}</b></a></div>
  <div class="empty" data-none hidden><h2>محصولی پیدا نشد</h2><p>عبارت دیگری بنویسید یا فیلتر را بردارید.</p><button class="btn y" type="button" data-reset>نمایش همه</button></div>
</div></section>`;

export const product = (c, p) => `
<section class="pdp" data-product="${p.slug}"><div class="wrap">
  <nav class="crumb" aria-label="مسیر"><a href="${href('home', c)}">خانه</a><a href="${href('products', c)}">محصولات</a><span aria-current="page">${p.name}</span></nav>
  <div class="cols">
    <div class="show ${p.tone}"><i class="sun"></i>${sack(c, p, { lazy: false, alt: `کیسهٔ ${p.name} پرنده بازا` })}</div>
    <form class="buy" data-buy novalidate>
      <h1>${p.name}</h1><p class="use">${p.use}</p><p>${p.text}</p>
      <div class="tabs" role="radiogroup" aria-label="روش خرید">
        <label><input type="radio" name="mode" value="pack" checked><span>${ic('package')}کیسه و بسته</span></label>
        <label><input type="radio" name="mode" value="weight"><span>${ic('scale')}وزن دلخواه</span></label></div>
      <div data-mode="pack">
        <div class="packs" role="radiogroup" aria-label="اندازه">${p.packs.map(k => { const per = k.perKg ?? p.perKg.bag; return `<label><input type="radio" name="pack" value="${k.g}"${k.g === BAG ? ' checked' : ''}><span><b>${packName(k.g)}</b><em>${toman(cost(k.g, per))}</em><small>هر کیلو ${num(per)}</small></span></label>`; }).join('')}</div>
        <div class="qty"><span id="n-label">تعداد</span><div class="step"><button type="button" data-step="1" aria-label="یکی بیشتر">${ic('plus')}</button><input id="p-count" inputmode="numeric" autocomplete="off" value="۱" aria-labelledby="n-label"><button type="button" data-step="-1" aria-label="یکی کمتر">${ic('minus')}</button></div></div>
      </div>
      <div data-mode="weight" hidden>
        ${amountField('p-amount', '۵', 'kg')}
        <div class="presets">${[500, 5_000, 25_000, 100_000, 1e6].map(g => `<button type="button" data-g="${g}">${weight(g)}</button>`).join('')}</div>
      </div>
      <p class="msg" id="p-amount-msg" data-msg aria-live="polite"></p>
      <div class="load" data-load></div>
      <div class="bar"><div aria-live="polite"><strong data-total></strong><span data-per></span></div><button class="btn y" type="submit">افزودن به سبد</button></div>
    </form>
  </div>
  <div class="more-info">
    <div><h2>قیمت با وزن سفارش</h2><ol class="tiers">${[['loose', 'فله، کمتر از ۵۰ کیلو'], ['bag', 'از ۵۰ کیلو'], ['wholesale', 'از ۵۰۰ کیلو']].map(([k, t]) => `<li data-tier="${k}"><span>${t}</span><b>${num(p.perKg[k])}</b><small>تومان، هر کیلو</small></li>`).join('')}</ol></div>
    <div><h2>وزن سفارش کامل می‌رسد</h2><p>اگر وزن واقعی کیسه‌ای کمتر از ۵۰ کیلو باشد، کسری آن از فله و با همان قیمت هر کیلو جبران می‌شود.</p></div>
  </div>
  <div class="head"><h2>محصولات دیگر</h2><a class="more" href="${href('products', c)}">همه ${ic('arrow-left')}</a></div>
  <div class="bento three">${products.filter(o => o !== p).sort((a, b) => (b.kind === p.kind) - (a.kind === p.kind)).slice(0, 3).map(o => panel(c, o)).join('')}</div>
</div></section>`;

export const cart = c => `
<section class="cart"><div class="wrap"><h1>سبد خرید</h1><div data-cart><p class="wait">در حال خواندن سبد خرید…</p></div></div></section>`;

const provinces = 'آذربایجان شرقی،آذربایجان غربی،اردبیل،اصفهان،البرز،ایلام،بوشهر،تهران،چهارمحال و بختیاری،خراسان جنوبی،خراسان رضوی،خراسان شمالی،خوزستان،زنجان،سمنان،سیستان و بلوچستان،فارس،قزوین،قم،کردستان،کرمان،کرمانشاه،کهگیلویه و بویراحمد،گلستان،گیلان،لرستان،مازندران،مرکزی،هرمزگان،همدان،یزد'.split('،');
const field = (id, label, attrs, cls = '') => `<div class="fld ${cls}"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs} aria-describedby="${id}-e"><p class="err" id="${id}-e"></p></div>`;

export const checkout = c => `
<section class="check"><div class="wrap" data-checkout><h1>تکمیل خرید</h1><div class="cols">
  <form data-order novalidate>
    <fieldset><legend>گیرنده</legend><div class="two">
      ${field('name', 'نام و نام خانوادگی', 'autocomplete="name"')}
      ${field('mobile', 'شمارهٔ موبایل', 'autocomplete="tel" inputmode="tel" dir="ltr" placeholder="۰۹۱۲ ۰۰۰ ۰۰۰۰"')}</div></fieldset>
    <fieldset><legend>روش تحویل</legend><div class="opts">
      ${[['freight', 'truck', 'باربری', 'کرایه را در مقصد می‌پردازید'], ['city', 'map-pin', 'ارسال شهری', 'هزینه پیش از ارسال هماهنگ می‌شود'], ['pickup', 'store', 'تحویل از انبار', 'بدون هزینهٔ ارسال']].map(([v, i, t, d], n) => `<label><input type="radio" name="ship" value="${v}"${n ? '' : ' checked'}><span>${ic(i)}<b>${t}</b><small>${d}</small></span></label>`).join('')}</div></fieldset>
    <fieldset data-address><legend>نشانی</legend><div class="two">
      <div class="fld"><label for="province">استان</label><div class="sel"><select id="province" name="province" autocomplete="address-level1" aria-describedby="province-e"><option value="">انتخاب کنید</option>${provinces.map(p => `<option>${p}</option>`).join('')}</select></div><p class="err" id="province-e"></p></div>
      ${field('city', 'شهر', 'autocomplete="address-level2"')}
      ${field('address', 'نشانی کامل', 'autocomplete="street-address"', 'wide')}
      ${field('postal', 'کد پستی، اختیاری', 'autocomplete="postal-code" inputmode="numeric" dir="ltr" maxlength="12"')}</div></fieldset>
    <fieldset><legend>پرداخت</legend><p class="payline">${ic('credit-card')}پرداخت اینترنتی با کارت بانکی</p></fieldset>
    <p class="msg bad" data-form-msg role="alert"></p>
    <button class="btn y wide" type="submit">پرداخت <span data-pay></span></button>
  </form>
  <aside class="sum" data-summary></aside>
</div></div>
<dialog class="gate" data-gate aria-labelledby="gate-t"><h2 id="gate-t">درگاه پرداخت آزمایشی</h2><p>این صفحه جای درگاه بانک است. پولی جابه‌جا نمی‌شود.</p><strong data-gate-total></strong><button class="btn y wide" type="button" data-paid>پرداخت موفق</button><button class="btn g wide" type="button" data-cancel>انصراف از پرداخت</button></dialog>
</section>`;
