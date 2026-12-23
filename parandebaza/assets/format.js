const nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 });
export const num = n => nf.format(n);
export const toman = n => `${num(n)} تومان`;

export function weight(g) {
  if (g < 1000) return `${num(g)} گرم`;
  if (g >= 1e6 && g % 10_000 === 0) return `${num(g / 1e6)} تن`;
  return `${num(g / 1000)} کیلو`;
}
export const packName = g => g >= 20_000 ? `کیسهٔ ${weight(g)}یی` : `بستهٔ ${weight(g)}ی`.replace('کیلوی', 'کیلویی');
export const packCount = (g, n) => `${num(n)} ${packName(g)}`;

/** Persian and Arabic digits to Latin ones. */
export const latin = s => String(s)
  .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0)
  .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660);

/** Reads a typed amount: "۱٬۲۰۰", "2.5", "۲٫۵" and "۲/۵" (a common Persian decimal mark). NaN if it is not a number. */
export function readAmount(s) {
  const t = latin(s).replace(/[\s٬,،]/g, '').replace(/[٫/]/, '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

export function loadText(load) {
  const parts = load.bags.map(b => packCount(b.w, b.n));
  if (load.packs?.n) parts.push(packCount(load.packs.w, load.packs.n));
  if (load.loose) parts.push(`${weight(load.loose)} ${load.bags.length ? 'برای کامل شدن وزن' : 'فله'}`);
  return parts.join('، ');
}
