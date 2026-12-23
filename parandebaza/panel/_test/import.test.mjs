import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readXlsx, writeXlsx, readCsv } from '../app/xlsx.js';
import { columnOf, readSheet, sheetOf } from '../app/import-core.js';
import { seed } from '../app/seed.js';

const s = seed(Date.parse('2026-12-23T12:00:00Z')), products = s.products.slice(0, 20), base = { products, docs: s.docs, kinds: s.kinds, birds: s.birds, id: i => `t${i}` };

test('a written sheet reads back the same', async () => {
  const rows = [['کد', 'نام & <نشان>', 'قیمت'], ['101', 'ارزن "سفید"', 19_000.5], ['', '', ''], ['102', '', 3]];
  assert.deepEqual(await readXlsx(await writeXlsx(rows, 'محصولات').arrayBuffer()), [['کد', 'نام & <نشان>', 'قیمت'], ['101', 'ارزن "سفید"', '19000.5'], [], ['102', '', '3']]);
  await assert.rejects(readXlsx(new TextEncoder().encode('این فایل اکسل نیست و خیلی هم کوتاه نیست').buffer));
});

test('csv with quotes and semicolons', () => {
  assert.deepEqual(readCsv('\ufeffنام;کد\r\n"الف;""ب""";1'), [['نام', 'کد'], ['الف;"ب"', '1']]);
});

test('headings are understood in any wording', () => {
  assert.equal(columnOf('نام محصول'), 'name');
  assert.deepEqual(['قیمت بسته ۵۰۰ گرمی', 'قیمت بسته ۲٫۵ کیلویی', 'قیمت هر کیلو، کیسه ۵۰ کیلویی', 'قیمت هر کیلو فله', 'عمده از ۵۰۰ کیلو'].map(t => columnOf(t).price), [500, 2500, 50_000, 'loose', 'wholesale']);
  assert.equal(columnOf('رنگ'), null);
});

test('the sheet of present products changes nothing', async () => {
  const back = readSheet(await readXlsx(await writeXlsx(sheetOf(products, s.kinds, s.birds), 'x').arrayBuffer()), base);
  assert.deepEqual(back.rows.filter(r => r.status !== 'same').map(r => [r.p.name, r.notes]), []);
  assert.equal(back.rows.length, products.length);
});

test('new, changed and wrong rows are told apart, and the wrong ones add no category', () => {
  const r = readSheet([['فهرست بهار'], ['کد', 'نام', 'دسته', 'مناسب برای', 'قیمت بسته ۵۰۰ گرمی', 'قیمت هر کیلو، کیسه ۵۰ کیلویی', 'انبار'],
    ['101', '', '', '', '۱۵٬۰۰۰', '', ''], ['', 'شاهدانه', 'دانه‌ها', 'قناری، طوطی برزیلی', '20000', '-', ''], ['', 'کنجد', 'روغنی', '', 'گران', '', ''], ['101', '', '', '', '1', '', ''], ['', 'کتان', '', '', '5', '', '']], base);
  assert.deepEqual(r.rows.map(x => [x.line, x.status]), [[3, 'change'], [4, 'new'], [5, 'bad'], [6, 'bad'], [7, 'bad']]);
  assert.equal(r.rows[0].p.packs.find(k => k.g === 500).perKg, 30_000);
  const p = r.rows[1].p;
  assert.deepEqual(p.packs.map(k => [k.g, k.perKg]), [[500, 40_000], [50_000, undefined]]); assert.equal(p.birds.length, 2); assert.equal(r.kinds[p.kind], 'دانه‌ها'); assert.equal(p.site, false);
  assert.ok(!Object.values(r.kinds).includes('روغنی')); assert.deepEqual(r.unknown, ['انبار']);
  assert.ok(readSheet([['a', 'b']], base).error);
});
