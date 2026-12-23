// Adding, renaming and removing product categories and birds.
import { kinds, birds, saveNames, nameUsed } from './data.js';
import { plain } from '../../assets/search.js';
import { ic, esc, dialog, toast } from './ui.js';

const texts = { kinds: ['دسته‌های محصول', 'دسته تازه', 'مثلاً مکمل'], birds: ['پرنده‌ها و حیوان‌ها', 'مورد تازه', 'مثلاً طوطی'] };
/** Resolves to the key of a newly added name, true when something else changed, or false. */
export const editNames = which => new Promise(done => {
  const [title, one, hint] = texts[which], rows = Object.entries(which === 'kinds' ? kinds : birds); let result = false;
  const d = dialog('names', `<form novalidate><header><h2>${title}</h2><button type="button" class="icon" data-close aria-label="بستن">${ic('x')}</button></header><ul></ul><button type="button" class="link" data-add>${ic('plus')}${one}</button><p class="msg" role="alert"></p><button class="btn green wide" type="submit">ذخیره</button></form>`);
  const ul = d.querySelector('ul'), msg = d.querySelector('.msg');
  const draw = () => { ul.innerHTML = rows.map(([k, n], i) => { const used = k && nameUsed(which, k); return `<li data-i="${i}"><input value="${esc(n)}" placeholder="${hint}" aria-label="${one}" autocomplete="off">${used ? '<small>در محصولات هست</small>' : `<button type="button" class="icon" data-del aria-label="حذف ${esc(n)}">${ic('trash-2')}</button>`}</li>`; }).join(''); };
  const add = () => { rows.push([null, '']); draw(); ul.lastElementChild.querySelector('input').focus(); };
  draw(); add();
  d.oninput = e => { rows[e.target.closest('[data-i]').dataset.i][1] = e.target.value; msg.textContent = ''; };
  d.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) d.close();
    if (e.target.closest('[data-add]')) add();
    if (e.target.closest('[data-del]')) { rows.splice(e.target.closest('[data-i]').dataset.i, 1); draw(); }
  });
  d.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const list = rows.map(([k, n]) => [k, n.trim()]).filter(([k, n]) => k || n), names = list.map(x => plain(x[1]));
    if (names.some(n => !n)) { msg.textContent = 'نام را بنویسید.'; return; }
    if (new Set(names).size < names.length) { msg.textContent = 'دو نام یکسان است.'; return; }
    const before = new Set(Object.keys(which === 'kinds' ? kinds : birds));
    saveNames(which, list); result = Object.keys(which === 'kinds' ? kinds : birds).findLast(k => !before.has(k)) ?? true;
    toast('ذخیره شد'); d.close();
  };
  d.addEventListener('close', () => done(result));
});
