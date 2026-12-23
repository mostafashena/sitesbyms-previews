// Sample catalogue. Names, prices (toman per kilo) and stock are placeholders until the client's own data arrives.
// Weights are whole grams everywhere, so sums never pick up rounding errors.

export const BAG = 50_000;         // declared weight of a full bag
export const WHOLESALE = 500_000;  // wholesale price starts here

const bags = (...groups) => groups;
const small = { 200: 480, 500: 320, 1000: 260 };
// Loose goods are sold in person and by phone only, so they have no price here. `loose` stock tops up light bags.
// wholesale is 5% under the bag price; small packs cost more per kilo
const price = bag => ({ bag, wholesale: Math.round(bag * 0.95) });
const birdPacks = bag => [{ g: 200, perKg: Math.round(bag * 1.5) }, { g: 500, perKg: Math.round(bag * 1.3) }, { g: 1_000, perKg: Math.round(bag * 1.2) }, { g: BAG }];
const farmPacks = bag => [{ g: 1_000, perKg: Math.round(bag * 1.24) }, { g: 5_000, perKg: Math.round(bag * 1.16) }, { g: BAG }];

export const products = [
  { slug: 'white-millet', name: 'ارزن سفید', kind: 'millet', tone: 'green', birds: ['budgie', 'canary'], photo: 'budgies',
    use: 'مرغ عشق، فنچ و قناری', text: 'دانه ریز و روشن که بیشتر پرندگان کوچک آن را راحت پوست می‌گیرند. تنها یا همراه دانه‌های دیگر داده می‌شود.',
    contents: 'ارزن سفید', perKg: price(20_000), packs: birdPacks(20_000),
    stock: { bags: bags([50_000, 18], [49_000, 2], [50_000, 420]), loose: 64_000, packs: small } },
  { slug: 'red-millet', name: 'ارزن قرمز', kind: 'millet', tone: 'yellow', birds: ['pigeon', 'budgie'], photo: 'pigeon2',
    use: 'کبوتر و پرندگان زینتی', text: 'ارزن قرمز با پوسته تیره‌تر. می‌شود آن را جدا خرید یا با ارزن سفید و زرد مخلوط کرد.',
    contents: 'ارزن قرمز', perKg: price(21_600), packs: birdPacks(21_600),
    stock: { bags: bags([50_000, 430], [49_500, 10]), loose: 58_000, packs: small } },
  { slug: 'yellow-millet', name: 'ارزن زرد', kind: 'millet', tone: 'green', birds: ['budgie', 'canary'], photo: 'budgie',
    use: 'مرغ عشق و پرندگان کوچک', text: 'ارزن زرد برای مرغ عشق و پرندگان کوچک، برای مصرف تنها یا ساختن مخلوط دلخواه.',
    contents: 'ارزن زرد', perKg: price(20_800), packs: birdPacks(20_800),
    stock: { bags: bags([50_000, 160], [49_500, 4]), loose: 60_000, packs: small } },
  { slug: 'budgie-mix', name: 'مخلوط مرغ عشق', kind: 'mix', tone: 'green', birds: ['budgie'], photo: 'budgies',
    use: 'مرغ عشق', text: 'چند نوع ارزن همراه دانه قناری در یک بسته، تا لازم نباشد دانه‌ها را جدا بخرید و مخلوط کنید.',
    contents: 'ارزن سفید، زرد و قرمز، دانه قناری', perKg: price(26_000), packs: birdPacks(26_000),
    stock: { bags: bags([50_000, 90]), loose: 55_000, packs: small } },
  { slug: 'canary-mix', name: 'مخلوط قناری', kind: 'mix', tone: 'cream', birds: ['canary'], photo: 'canary',
    use: 'قناری و فنچ', text: 'مخلوط دانه‌های ریز با سهم بیشتر دانه قناری، برای قناری و فنچ.',
    contents: 'دانه قناری، ارزن و دانه‌های ریز روغنی', perKg: price(31_000), packs: birdPacks(31_000),
    stock: { bags: bags([50_000, 60]), loose: 52_000, packs: small } },
  { slug: 'pigeon-mix', name: 'مخلوط کبوتر', kind: 'mix', tone: 'green', birds: ['pigeon'], photo: 'pigeon',
    use: 'کبوتر', text: 'دانه‌های درشت و ریز کنار هم برای کبوتر.',
    contents: 'ذرت، گندم، نخود، ارزن و کافشه', perKg: price(23_400), packs: farmPacks(23_400),
    stock: { bags: bags([50_000, 140], [49_000, 6]), loose: 70_000, packs: { 1000: 90, 5000: 60 } } },
  { slug: 'chick-feed', name: 'دان جوجه', kind: 'feed', tone: 'yellow', birds: ['chick'], photo: 'chick',
    use: 'جوجه، هفته‌های اول', text: 'خوراک ریزدانه برای هفته‌های اول جوجه.',
    contents: 'خوراک آماده خرد شده', perKg: price(19_200), packs: farmPacks(19_200),
    stock: { bags: bags([50_000, 172], [49_500, 8]), loose: 61_000, packs: { 1000: 70, 5000: 36 } } },
  { slug: 'layer-feed', name: 'دان مرغ تخم‌گذار', kind: 'feed', tone: 'cream', birds: ['layer'], photo: 'layer',
    use: 'مرغ تخم‌گذار', text: 'خوراک دوره تخم‌گذاری، از چند مرغ خانگی تا سالن پرورش.',
    contents: 'خوراک آماده، پلت و دان', perKg: price(17_800), packs: farmPacks(17_800),
    stock: { bags: bags([50_000, 14], [49_000, 1]), loose: 52_000, packs: { 1000: 60, 5000: 24 } } },
  { slug: 'broiler-feed', name: 'دان مرغ گوشتی', kind: 'feed', tone: 'yellow', birds: ['broiler'], photo: 'broiler',
    use: 'مرغ گوشتی، دوره رشد', text: 'خوراک پلت برای دوره رشد مرغ گوشتی.',
    contents: 'خوراک آماده، پلت', perKg: price(18_400), packs: farmPacks(18_400),
    stock: { bags: bags([50_000, 396], [49_000, 14]), loose: 65_000, packs: { 1000: 40, 5000: 30 } } },
  { slug: 'cracked-corn', name: 'ذرت خردشده', kind: 'feed', tone: 'cream', birds: ['layer', 'broiler', 'pigeon'], photo: 'hens',
    use: 'مرغ، خروس و کبوتر', text: 'ذرت خردشده برای مرغ، خروس و کبوتر، کنار خوراک اصلی.',
    contents: 'ذرت خردشده', perKg: price(16_200), packs: farmPacks(16_200),
    stock: { bags: bags([50_000, 210]), loose: 80_000, packs: { 1000: 100, 5000: 60 } } },
];

// Freight has no fixed price: it is settled with the carrier and never part of the amount paid here.
// City delivery is a sample rate in toman: a base price that covers the first `free` kilos, then a price per kilo.
export const delivery = {
  freight: { name: 'باربری', varies: true },
  city: { name: 'ارسال شهری', base: 120_000, free: 100, perKg: 800 },
  pickup: { name: 'تحویل از انبار', base: 0, free: 0, perKg: 0 },
};

export const kinds = { millet: 'ارزن', mix: 'مخلوط پرندگان', feed: 'دان مرغ' };
// photo: the picture on the home page; at: which part of it to keep when it is cropped
export const birds = {
  budgie: { name: 'مرغ عشق', photo: 'budgie', at: '30% 60%' },
  layer: { name: 'مرغ تخم‌گذار', photo: 'layer', at: '60% 30%' },
  canary: { name: 'قناری و فنچ', photo: 'canary', at: '40% 40%' },
  pigeon: { name: 'کبوتر', photo: 'pigeon', at: '40% 20%' },
  broiler: { name: 'مرغ گوشتی', photo: 'broiler', at: '50% 30%' },
  chick: { name: 'جوجه', photo: 'chick', at: '55% 50%' },
};
export const sizes = { small: ['تا ۱ کیلو', g => g <= 1_000], mid: ['۵ کیلو', g => g === 5_000], bag: ['کیسه ۵۰ کیلویی', g => g === BAG] };

export const bySlug = Object.fromEntries(products.map(p => [p.slug, p]));

// Flickr photos under CC BY 2.0, cropped and recompressed. The credits page must stay while they are used.
export const credits = [
  ['خروس صفحه اصلی', 'Mark Peters Photography', 'https://creativecommons.org/licenses/by/2.0/'],
  ['مرغ عشق‌ها کنار خوشه ارزن', 'Zeetz Jones', 'https://www.flickr.com/photos/zeetzjones/316811963'],
  ['مرغ عشق‌ها روی شاخه', 'Keith Bacongco', 'https://www.flickr.com/photos/kitoy/2333084842'],
  ['قناری', 'Maja Dumat', 'https://www.flickr.com/photos/blumenbiene/4351188648'],
  ['دو کبوتر', 'Steve Browne & John Verkleir', 'https://www.flickr.com/photos/proxyindian/5159262674'],
  ['کبوتر روی چمن', 'Jade Craven', 'https://www.flickr.com/photos/cravenjade/21845763029'],
  ['مرغ تخم‌گذار', 'GalgenTX', 'https://www.flickr.com/photos/galgentx/9035506747'],
  ['دو مرغ کنار دیوار چوبی', 'Steven Jackson', 'https://www.flickr.com/photos/jackson3/3685780408'],
  ['مرغ سفید', 'Joseph SARDIN', 'https://www.flickr.com/photos/14328577@N08/8732129116'],
  ['جوجه میان تخم‌مرغ‌ها', '_TC Photography_', 'https://www.flickr.com/photos/_motormouse_/8993109545'],
];
