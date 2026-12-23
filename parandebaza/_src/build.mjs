// Writes the static pages. No dependencies: node _src/build.mjs [preview-dir]
// With preview-dir, also writes a single-page version whose links are #names, for hosts that show one document.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { products } from '../assets/catalog.js';
import { pathOf, productRoute } from '../assets/routes.js';
import * as t from './templates.mjs';

const src = dirname(fileURLToPath(import.meta.url)), out = join(src, '..');
const sprite = `<svg hidden xmlns="http://www.w3.org/2000/svg">${readdirSync(join(src, 'icons')).filter(f => f.endsWith('.svg')).map(f => {
  const s = readFileSync(join(src, 'icons', f), 'utf8');
  return `<symbol id="i-${f.slice(0, -4)}" viewBox="0 0 24 24">${s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s+/g, ' ').trim()}</symbol>`;
}).join('')}</svg>`;

const site = 'پرنده بازا';
const pages = [
  ['home', `${site}، انواع ارزن و دان مرغ`, 'خرید ارزن و دان مرغ، کیسه‌ای یا به وزن دلخواه، از ۱۰۰ گرم تا چند تن.', t.home],
  ['products', `محصولات | ${site}`, 'ارزن سفید و قرمز، دان مرغ تخم‌گذار و گوشتی و دان جوجه.', t.list],
  ...products.map(p => [productRoute(p.slug), `${p.name} | ${site}`, `${p.name}، مناسب ${p.use}. خرید کیسه‌ای، بسته‌ای یا به وزن دلخواه.`, c => t.product(c, p)]),
  ['cart', `سبد خرید | ${site}`, 'سبد خرید پرنده بازا', t.cart],
  ['checkout', `تکمیل خرید | ${site}`, 'تکمیل خرید از پرنده بازا', t.checkout],
];

const shell = (c, { title, desc, active, main, extra = '' }) => `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-root="${c.root}" data-page="${active}"${c.preview ? ' data-preview' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${c.preview ? '<meta name="claude:search" content="Persian online store for millet and chicken feed. Browse products, buy by bag or by any weight from grams to tons, and go through cart and a test checkout. Bold green and yellow brand look with 3D sacks and a rooster.">\n' : ''}<meta name="description" content="${desc}">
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

const preview = process.argv[2];
if (preview) {
  const c = { root: './', preview: true };
  mkdirSync(preview, { recursive: true });
  cpSync(join(out, 'assets'), join(preview, 'assets'), { recursive: true });
  const extra = pages.map(([n, title, , view]) => `<template data-view="${n}" data-title="${title}">${view(c)}</template>\n`).join('');
  writeFileSync(join(preview, 'index.html'), shell(c, { title: 'فروشگاه پرنده بازا', desc: pages[0][2], active: 'home', main: pages[0][3](c), extra }));
}
console.log(`${pages.length} pages${preview ? ' + preview' : ''}`);
