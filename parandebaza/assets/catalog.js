// Sample catalogue. Names, prices (toman per kilo) and stock are placeholders until the client's own data arrives.
// Weights are whole grams everywhere, so sums never pick up rounding errors.

export const BAG = 50_000;         // declared weight of a full bag
export const WHOLESALE = 500_000;  // wholesale price starts here
export const MIN_WEIGHT = 100;     // smallest order by weight

export const products = [
  {
    slug: 'white-millet', name: 'ارزن سفید', kind: 'millet', tone: 'green',
    use: 'مرغ عشق، فنچ و قناری', tags: ['millet', 'ornamental'],
    text: 'دانهٔ ریز و روشن برای مرغ عشق، فنچ و قناری. برای مصرف خانگی بستهٔ کوچک بردارید و برای پرنده‌فروشی، کیسهٔ کامل.',
    perKg: { loose: 22_000, bag: 20_000, wholesale: 19_000 },
    packs: [{ g: 200, perKg: 30_000 }, { g: 500, perKg: 26_000 }, { g: 1_000, perKg: 24_000 }, { g: BAG }],
    stock: { bags: [[50_000, 18], [49_000, 2], [50_000, 420]], loose: 64_000, packs: { 200: 140, 500: 90, 1000: 120 } },
  },
  {
    slug: 'red-millet', name: 'ارزن قرمز', kind: 'millet', tone: 'yellow',
    use: 'کبوتر و پرندگان زینتی', tags: ['millet', 'pigeon', 'ornamental'],
    text: 'ارزن قرمز برای کبوتر و پرندگان زینتی. می‌شود آن را جدا خرید یا کنار ارزن سفید در یک سفارش گذاشت.',
    perKg: { loose: 23_800, bag: 21_600, wholesale: 20_500 },
    packs: [{ g: 200, perKg: 32_000 }, { g: 500, perKg: 28_000 }, { g: 1_000, perKg: 26_000 }, { g: BAG }],
    stock: { bags: [[50_000, 430], [49_500, 10]], loose: 38_000, packs: { 200: 110, 500: 75, 1000: 80 } },
  },
  {
    slug: 'layer-feed', name: 'دان مرغ تخم‌گذار', kind: 'feed', tone: 'cream',
    use: 'مرغ تخم‌گذار', tags: ['feed', 'layer'],
    text: 'دان مرغ برای دورهٔ تخم‌گذاری، از چند مرغ خانگی تا سالن پرورش.',
    perKg: { loose: 19_600, bag: 17_800, wholesale: 16_900 },
    packs: [{ g: 1_000, perKg: 22_000 }, { g: 5_000, perKg: 20_600 }, { g: BAG }],
    stock: { bags: [[50_000, 14], [49_000, 1]], loose: 22_000, packs: { 1000: 60, 5000: 24 } },
  },
  {
    slug: 'broiler-feed', name: 'دان مرغ گوشتی', kind: 'feed', tone: 'yellow',
    use: 'مرغ گوشتی، دورهٔ رشد', tags: ['feed', 'broiler'],
    text: 'دان مرغ گوشتی برای دورهٔ رشد. بیشتر سفارش‌های آن کیسه‌ای و تناژی است.',
    perKg: { loose: 20_200, bag: 18_400, wholesale: 17_480 },
    packs: [{ g: 1_000, perKg: 22_800 }, { g: 5_000, perKg: 21_200 }, { g: BAG }],
    stock: { bags: [[50_000, 396], [49_000, 14]], loose: 45_000, packs: { 1000: 40, 5000: 30 } },
  },
  {
    slug: 'chick-feed', name: 'دان جوجه', kind: 'feed', tone: 'green',
    use: 'جوجه، هفته‌های اول', tags: ['feed', 'chick'],
    text: 'خوراک ریزدانه برای هفته‌های اول جوجه.',
    perKg: { loose: 21_100, bag: 19_200, wholesale: 18_240 },
    packs: [{ g: 1_000, perKg: 23_600 }, { g: 5_000, perKg: 22_200 }, { g: BAG }],
    stock: { bags: [[50_000, 172], [49_500, 8]], loose: 31_000, packs: { 1000: 70, 5000: 36 } },
  },
];

export const filters = [
  ['all', 'همه'], ['millet', 'ارزن'], ['feed', 'دان مرغ'], ['ornamental', 'مرغ عشق، فنچ و قناری'],
  ['pigeon', 'کبوتر'], ['layer', 'مرغ تخم‌گذار'], ['broiler', 'مرغ گوشتی'], ['chick', 'جوجه'],
];

export const bySlug = Object.fromEntries(products.map(p => [p.slug, p]));
