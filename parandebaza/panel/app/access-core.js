// Who may do what. No DOM in here. In this demo it only shapes the pages; on the real panel the server must check every call.
export const perms = {
  in: ['ورود کالا', 'ثبت فاکتور خرید، تأمین‌کننده و مرجوعی خرید'],
  out: ['فروش', 'ثبت سفارش، مشتری و مرجوعی فروش'],
  send: ['آماده‌سازی و ارسال', 'انتخاب کیسه‌ها و تأیید خروج از انبار'],
  stock: ['کار انبار', 'جابه‌جایی، اصلاح موجودی و تبدیل کیسه به بسته'],
  products: ['محصولات', 'ساخت و ویرایش محصول، دسته و قیمت فروش'],
  cost: ['قیمت خرید و سود', 'دیدن قیمت خرید، قیمت تمام‌شده و سود'],
  users: ['کاربران', 'ساخت کاربر و تعیین دسترسی'],
};
export const roles = {
  manager: ['مدیر', Object.keys(perms)],
  keeper: ['انباردار', ['in', 'send', 'stock']],
  seller: ['فروشنده', ['out']],
};
export const allows = (user, perm) => !!user?.on && (user.owner || user.can.includes(perm));
export const whsOf = (user, all) => !user || user.owner ? all : all.filter(w => user.whs.includes(w));
/** Can this user see a document? A transfer belongs to both of its warehouses. */
export const sees = (user, all, d) => { const mine = whsOf(user, all); return mine.includes(d.wh) || mine.includes(d.to); };
export const roleText = u => { const [name, list] = roles[u.role]; return list.length === u.can.length && list.every(p => u.can.includes(p)) ? name : `${name}، با دسترسی دلخواه`; };

/** What is wrong with a user, or an empty text. `old` is the saved version when editing. */
export function userProblem(u, list) {
  if (!u.name.trim()) return ['name', 'نام کاربر را بنویسید.'];
  if (!/^[a-z0-9._-]{3,}$/i.test(u.user)) return ['user', 'نام کاربری باید دست‌کم ۳ حرف یا عدد انگلیسی باشد.'];
  if (list.some(x => x.id !== u.id && x.user.toLowerCase() === u.user.toLowerCase())) return ['user', 'این نام کاربری برای کاربر دیگری است.'];
  if (u.pass.length < 6) return ['pass', 'رمز باید دست‌کم ۶ نویسه باشد.'];
  if (!u.owner && !u.can.length) return ['can', 'دست‌کم یک دسترسی انتخاب کنید.'];
  if (!u.owner && !u.whs.length) return ['whs', 'دست‌کم یک انبار انتخاب کنید.'];
  return null;
}
