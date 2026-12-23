// Contact details in one place. All values are samples: while `sample` is true the links open nothing and say so.
// To go live, fill in the real values and set `sample` to false.
export const contact = {
  sample: true,
  phone: '02100000000', phoneText: '۰۲۱ ۰۰۰۰ ۰۰۰۰',
  mobile: '09120000000', mobileText: '۰۹۱۲ ۰۰۰ ۰۰۰۰',
  bale: 'parandebaza', telegram: 'parandebaza',
  email: 'info@example.com',
  address: 'تهران، خیابان نمونه، پلاک ۱۰',
  map: 'https://nshn.ir/',
  // days: 0 is Sunday, as in Date.getDay()
  hours: [{ name: 'شنبه تا چهارشنبه', days: [6, 0, 1, 2, 3], from: 8, to: 17 }, { name: 'پنجشنبه', days: [4], from: 8, to: 13 }, { name: 'جمعه', days: [5] }],
};

export const channels = [
  { key: 'phone', icon: 'phone', name: 'تماس تلفنی', value: contact.phoneText, url: `tel:${contact.phone}` },
  { key: 'whatsapp', icon: 'whatsapp', name: 'واتساپ', value: contact.mobileText, url: `https://wa.me/98${contact.mobile.slice(1)}` },
  { key: 'bale', icon: 'bale', name: 'بله', value: `@${contact.bale}`, url: `https://ble.ir/${contact.bale}` },
  { key: 'telegram', icon: 'telegram', name: 'تلگرام', value: `@${contact.telegram}`, url: `https://t.me/${contact.telegram}` },
];

const tehran = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
/** Whether the shop is open at `time`, by the clock in Tehran. Public holidays are not known here. */
export function isOpen(time) {
  const part = Object.fromEntries(tehran.formatToParts(time).map(p => [p.type, p.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part.weekday), h = contact.hours.find(x => x.days.includes(day));
  return !!h?.from && +part.hour >= h.from && +part.hour < h.to;
}
