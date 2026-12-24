const nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 });
export const num = n => nf.format(n);
export const toman = n => `${num(n)} تومان`;

export function weight(g) {
  if (g < 1000) return `${num(g)} گرم`;
  if (g >= 1e6 && g % 10_000 === 0) return `${num(g / 1e6)} تن`;
  return `${num(g / 1000)} کیلو`;
}
export const packName = g => g >= 20_000 ? `کیسه ${weight(g)}یی` : `بسته ${weight(g)}ی`.replace('کیلوی', 'کیلویی');
/** The pack sizes of a product, smallest first: "کیسه ۵۰ کیلویی", "۲۰۰ گرم تا ۵۰ کیلو", "۱ تا ۵۰ کیلو". */
export function packRange(sizes) {
  const [a, b] = [sizes[0], sizes.at(-1)];
  if (a === b) return packName(a);
  return `${(a < 1000) === (b < 1000) ? num(a < 1000 ? a : a / 1000) : weight(a)} تا ${weight(b)}`;
}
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
  if (load.loose) parts.push(`${weight(load.loose)} برای کامل شدن وزن`);
  return parts.join('، ');
}

const ones = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const hundreds = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
/** A whole number in Persian words, for the invoice. */
export function words(n) {
  if (!n) return 'صفر';
  const parts = [];
  for (const [i, unit] of ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'].entries()) {
    const c = Math.floor(n / 1000 ** i) % 1000;
    if (!c) continue;
    const r = c % 100;
    const t = [hundreds[Math.floor(c / 100)], ...(r < 20 ? [ones[r]] : [tens[Math.floor(r / 10)], ones[r % 10]])].filter(Boolean).join(' و ');
    parts.unshift(i === 1 && c === 1 ? 'هزار' : `${t} ${unit}`.trim());
  }
  return parts.join(' و ');
}

const day = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long', timeZone: 'Asia/Tehran' });
const hour = new Intl.DateTimeFormat('fa-IR', { timeStyle: 'short', timeZone: 'Asia/Tehran' });
export const when = t => `${day.format(t)}، ساعت ${hour.format(t)}`;
export const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), two = n => String(n).padStart(2, '0'); return `${two(Math.floor(s / 60))}:${two(s % 60)}`.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]); };
