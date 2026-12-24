// Markup used both by the page generator and in the browser.
import { BAG, pictureVersion, birds, kinds, isBulk } from './catalog.js';
import { cost } from './engine.js';
import { num, toman, packName, packRange } from './format.js';
import { href, productRoute } from './routes.js';

export const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const shot = (c, slug, kind, small = false) => `${c.root}assets/img/p/${slug}-${kind}${small ? '-s' : ''}.webp?v=${pictureVersion}`;
/** Picture of one pack: the big bag, or the small pouch. Other makers' goods have only the plain bag. */
export const packShot = (c, p, bag) => shot(c, p.slug, bag || p.brand ? 'bag' : 'pack', true);
export const packPrice = (p, k) => cost(k.g, k.perKg ?? p.perKg.bag);

/** Cards show the price of a kilo at the bag price, the lowest without a large order, so products can be compared. */
export const card = (c, p, lazy = true) => `<article class="card" data-slug="${p.slug}">
  <a class="cover" href="${href(productRoute(p.slug), c)}" aria-label="${p.name}"></a>
  <div class="pic ${p.tone}"><img class="sack" src="${shot(c, p.slug, 'bag')}" width="740" height="900" alt=""${lazy ? ' loading="lazy"' : ''}><img class="alt" src="${shot(c, p.slug, 'mac')}" width="800" height="800" alt="" loading="lazy"></div>
  <div class="info"><h3>${p.name}</h3><p>${p.use}</p>
    <div class="buyrow"><div><small>کیلویی${p.packs.some(k => (k.perKg ?? p.perKg.bag) !== p.perKg.bag) ? ' از' : ''}</small><b>${num(p.perKg.bag)} <span>تومان</span></b></div><button class="plus" type="button" data-sheet="${p.slug}" aria-label="انتخاب بسته ${p.name}">${ic('plus')}</button></div><div class="sizes">${packRange(p.packs.map(k => k.g))}</div></div>
</article>`;

export const step = (attrs, value = 0, label = 'تعداد') => `<div class="step"><button type="button" data-step="1" aria-label="بیشتر">${ic('plus')}</button><input ${attrs} inputmode="numeric" autocomplete="off" value="${num(value)}" aria-label="${label}"><button type="button" data-step="-1" aria-label="کمتر">${ic('minus')}</button></div>`;

/** Every pack size of one product, each with its own count, and a free weight for large loads. */
export const orderBox = (c, p) => `<form class="order" data-order-box="${p.slug}" novalidate>
  <ul class="packs">${p.packs.map(k => `<li data-pack="${k.g}"><img src="${packShot(c, p, k.g === BAG)}" width="150" height="200" alt="" style="--s:${k.g === BAG ? 1 : k.g >= 5000 ? .92 : k.g >= 1000 ? .82 : k.g >= 500 ? .7 : .58}">
    <div><b>${packName(k.g)}</b><span>${toman(packPrice(p, k))}</span></div>${step(`data-n="${k.g}"`, 0, `تعداد ${packName(k.g)}`)}</li>`).join('')}
    ${isBulk(p) ? `<li class="byw"><div><b>سفارش به وزن</b><span>کیسه‌های کامل</span></div>
      <div class="amount"><input data-weight inputmode="decimal" autocomplete="off" placeholder="۰" aria-label="وزن دلخواه"><div class="units" role="radiogroup" aria-label="واحد">${[['kg', 'کیلو'], ['t', 'تن']].map(([v, t], i) => `<label><input type="radio" name="unit" value="${v}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div></div></li>` : ''}</ul>
  <p class="msg" data-msg aria-live="polite"></p>
  <div class="bar"><div aria-live="polite"><strong data-total></strong><span data-sum></span></div><button class="btn y" type="submit">افزودن به سبد</button></div>
</form>`;

export const kindName = p => kinds[p.kind];
export const birdNames = p => p.birds.map(b => birds[b].name).join('، ');
