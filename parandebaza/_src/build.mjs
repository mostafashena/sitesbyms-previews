// Writes the static pages. No dependencies: node _src/build.mjs [preview-dir]
// With preview-dir, also writes a single-page version whose links are #names, for hosts that show one document.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { products } from '../assets/catalog.js';
import { pathOf, productRoute, articleRoute } from '../assets/routes.js';
import { articles } from './articles.mjs';
import { legal } from './legal.mjs';
import * as t from './templates.mjs';

const src = dirname(fileURLToPath(import.meta.url)), out = join(src, '..');
const sprite = `<svg hidden xmlns="http://www.w3.org/2000/svg">${readdirSync(join(src, 'icons')).filter(f => f.endsWith('.svg')).map(f => {
  const s = readFileSync(join(src, 'icons', f), 'utf8');
  return `<symbol id="i-${f.slice(0, -4)}" viewBox="0 0 24 24">${s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s+/g, ' ').trim()}</symbol>`;
}).join('')}</svg>`;

const site = 'پرنده بازا';
const pages = [
  ['home', `${site}، ارزن، غلات و خوراک پرندگان`, 'خرید ارزن، گندم و ذرت، حبوبات، مخلوط کبوتر و عروس هلندی و خوراک مرغ، از بسته ۲۰۰ گرمی تا بار چند تنی.', t.home],
  ['products', `محصولات | ${site}`, 'ارزن، غلات، حبوبات، مخلوط پرندگان و خوراک مرغ در بسته‌بندی‌های مختلف.', t.list],
  ...products.map(p => [productRoute(p.slug), `${p.name} | ${site}`, `${p.name}، مناسب ${p.use}.`, c => t.product(c, p)]),
  ['cart', `سبد خرید | ${site}`, 'سبد خرید پرنده بازا', t.cart],
  ['checkout', `تکمیل خرید | ${site}`, 'تکمیل خرید از پرنده بازا', t.checkout],
  ['failed', `پرداخت ناموفق | ${site}`, 'پرداخت انجام نشد', t.failed],
  ['invoice', `فاکتور | ${site}`, 'فاکتور سفارش', t.invoice],
  ['magazine', `مجله | ${site}`, 'خواندنی‌های کوتاه درباره انتخاب، خرید و نگهداری دان.', t.magazine],
  ...articles.map(a => [articleRoute(a.slug), `${a.title} | ${site}`, a.lead, c => t.article(c, a)]),
  ['about', `درباره ما | ${site}`, 'پرنده بازا، مرکز تخصصی ارزن و دان مرغ.', t.about],
  ['contact', `تماس با ما | ${site}`, 'تلفن، واتساپ، بله، تلگرام، نشانی و ساعت کار پرنده بازا.', t.contactPage],
  ['faq', `سوال‌های پرتکرار | ${site}`, 'پاسخ سوال‌های رایج درباره سفارش، وزن، ارسال و برگشت کالا.', t.faqPage],
  ...Object.entries(legal).map(([key, p]) => [key, `${p.title} | ${site}`, p.lead, c => t.legalPage(c, key)]),
  ['credits', `منبع عکس‌ها | ${site}`, 'منبع و مجوز عکس‌های سایت', t.creditsPage],
];

const shell = (c, { title, desc, active, main, extra = '' }) => `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-root="${c.root}" data-page="${active}"${c.preview ? ' data-preview' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${c.preview ? '<meta name="claude:search" content="Persian online store for millet and chicken feed. Browse products, search by name or bird, order several pack sizes at once, and go through cart, a timed test checkout and an invoice. Bold green and yellow brand look with product photos and birds.">\n' : ''}<meta name="description" content="${desc}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#00572D">
<link rel="icon" href="${c.root}assets/img/app-icon-green.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${c.root}assets/img/icon-180.png">
<link rel="preload" href="${c.root}assets/fonts/vazirmatn.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${c.root}assets/store.css">
</head>
<body>
${sprite}
${t.header(c, active)}
<main id="main" tabindex="-1">${main}</main>
${t.footer(c)}
${t.overlays()}
<div class="toast" data-toast role="status"></div>
${extra}<script type="module" src="${c.root}assets/app.js"></script>
</body>
</html>
`;

for (const [name, title, desc, view] of pages) {
  const path = pathOf(name), root = '../'.repeat(path.split('/').length - 1) || './';
  const file = join(out, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, shell({ root }, { title, desc, active: name, main: view({ root }) }));
}

// The host never deletes files, so pages of products that are gone are overwritten with a redirect.
for (const slug of readdirSync(join(out, 'products'))) {
  const file = join(out, 'products', slug, 'index.html');
  if (existsSync(file) && !products.some(p => p.slug === slug)) writeFileSync(file, '<!DOCTYPE html>\n<html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=../"><title>محصولات</title><a href="../">دیدن محصولات</a></html>\n');
}

const preview = process.argv[2];
if (preview) {
  const c = { root: './', preview: true };
  mkdirSync(preview, { recursive: true });
  cpSync(join(out, 'assets'), join(preview, 'assets'), { recursive: true });
  const extra = pages.map(([n, title, , view]) => `<template data-view="${n}" data-title="${title}">${view(c)}</template>\n`).join('');
  writeFileSync(join(preview, 'index.html'), shell(c, { title: 'فروشگاه پرنده بازا', desc: pages[0][2], active: 'home', main: pages[0][3](c), extra }));
}
console.log(`${pages.length} pages${preview ? ' + preview' : ''}`);
