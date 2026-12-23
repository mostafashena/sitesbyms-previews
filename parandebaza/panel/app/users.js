// Users: who they are, what they may do and in which warehouses. A demonstration: without a server it protects nothing.
import { users, saveUser, me, whIds, warehouses } from './data.js';
import { perms, roles, roleText, userProblem } from './access-core.js';
import { plain } from '../../assets/search.js';
import { ic, seg, num, fa, esc, empty, toast, listPage, mainCell, section, field, formPage } from './ui.js';

const view = {}, warn = `<p class="notice">${ic('circle-alert')}تا وقتی سرور نداریم، این بخش فقط نمایشی است. رمز واقعی وارد نکنید.</p>`;
export function userList(main) {
  listPage(main, {
    view, title: 'کاربران', hint: 'نام یا نام کاربری', top: warn, acts: `<a class="btn green" href="#/users/new">${ic('user-plus')}کاربر تازه</a>`,
    cols: [['کاربر'], ['دسترسی‌ها', 'wide'], ['انبارها'], ['نقش'], ['وضعیت', 'state']],
    items: v => users().filter(u => plain(`${u.name} ${u.user}`).includes(plain(v.q))), count: all => `${num(all.length)} کاربر`,
    row: u => ({ go: `users/${u.id}`, off: !u.on, cells: [mainCell(esc(u.name), `<bdi dir="ltr">${esc(u.user)}</bdi>`, `users/${u.id}`), u.owner || u.can.length === Object.keys(perms).length ? 'همه بخش‌ها' : u.can.map(p => perms[p][0]).join('، '), u.owner || u.whs.length === whIds.length ? 'همه انبارها' : u.whs.map(w => warehouses[w]).join('، '), roleText(u), u.on ? '<em class="chip cash">فعال</em>' : '<em class="chip bad">غیرفعال</em>'] }),
  });
}

export function userForm(main, id) {
  const old = id === 'new' ? null : users().find(u => u.id === id);
  if (id !== 'new' && !old) { main.innerHTML = empty('این کاربر پیدا نشد'); return; }
  const u = old ? structuredClone(old) : { name: '', user: '', pass: '', role: 'seller', can: [...roles.seller[1]], whs: [...whIds], on: true }, self = old?.id === me().id;
  const checks = (attr, list, on, locked) => `<div class="checks">${list.map(([k, t, s]) => `<label class="check"><input type="checkbox" role="switch" ${attr}="${k}"${on.includes(k) ? ' checked' : ''}${locked ? ' disabled' : ''}><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div>`;
  const draw = () => {
    main.innerHTML = formPage({ back: ['users', 'کاربران'], title: old ? esc(old.name) : 'کاربر تازه',
      cards: warn + section('مشخصات', `<div class="inputs">${field('نام', `<input data-f="name" autocomplete="off" value="${esc(u.name)}">`)}${field('نام کاربری', `<input data-f="user" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(u.user)}">`)}${field('رمز نمایشی', `<input data-f="pass" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(u.pass)}">`)}</div>`)
        + (u.owner ? section('دسترسی', '<p class="hint">مدیر اصلی به همه بخش‌ها و انبارها دسترسی دارد و غیرفعال نمی‌شود.</p>')
          : section('دسترسی', `<div class="f"><span>نقش آماده</span>${seg('role', Object.fromEntries(Object.entries(roles).map(([k, r]) => [k, r[0]])), u.role)}</div><p class="hint">نقش، دسترسی‌ها را پر می‌کند. بعد هر کدام را جدا تغییر دهید.</p>${checks('data-can', Object.entries(perms).map(([k, [t, s]]) => [k, t, s]), u.can)}`) + section('انبارها', `<p class="hint">کاربر فقط موجودی و سندهای این انبارها را می‌بیند.</p>${checks('data-w', whIds.map(w => [w, warehouses[w]]), u.whs)}`)),
      sum: [['نقش', 'data-role'], ['دسترسی', 'data-n'], ['انبار', 'data-whs']], extra: u.owner || self ? '' : `<label class="switch"><span>حساب فعال است</span><input type="checkbox" role="switch" data-on${u.on ? ' checked' : ''}></label>`, save: old ? 'ذخیره تغییرها' : 'ساختن کاربر' });
    sync();
  };
  const $ = s => main.querySelector(s);
  const sync = () => { $('[data-role]').textContent = u.owner ? 'مدیر اصلی' : roleText(u); $('[data-n]').textContent = u.owner ? 'همه' : `${fa(u.can.length)} از ${fa(Object.keys(perms).length)}`; $('[data-whs]').textContent = u.owner ? 'همه' : `${fa(u.whs.length)} از ${fa(whIds.length)}`; };
  draw();
  main.oninput = e => { const k = e.target.dataset.f; if (k) { u[k] = e.target.value; $('[data-msg]').textContent = ''; } };
  main.onchange = e => {
    const el = e.target, flip = (list, k) => el.checked ? [...list, k] : list.filter(x => x !== k);
    if (el.name === 'role') { u.role = el.value; u.can = [...roles[u.role][1]]; const top = scrollY; draw(); scrollTo(0, top); main.querySelector('[name=role]:checked').focus({ preventScroll: true }); }
    if (el.dataset.can) u.can = flip(u.can, el.dataset.can);
    if (el.dataset.w) u.whs = flip(u.whs, el.dataset.w);
    if (el.matches('[data-on]')) u.on = el.checked;
    $('[data-msg]').textContent = ''; sync();
  };
  main.onsubmit = e => {
    e.preventDefault();
    const full = { ...u, name: u.name.trim(), user: u.user.trim() }, bad = self && !u.owner && !u.can.includes('users') ? ['can', 'دسترسی «کاربران» را از حساب خودتان نمی‌شود برداشت.'] : userProblem(full, users());
    if (bad) { $('[data-msg]').textContent = bad[1]; ({ can: $('[data-can]'), whs: $('[data-w]') }[bad[0]] ?? $(`[data-f="${bad[0]}"]`))?.focus(); return; }
    saveUser(full); toast(old ? 'تغییرها ذخیره شد' : 'کاربر ساخته شد'); if (self) dispatchEvent(new Event('pb:user')); location.hash = '#/users';
  };
}
