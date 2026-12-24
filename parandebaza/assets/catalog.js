// Product names come from the client's own lists (2026-12-23 and 2026-12-24). Prices (toman per kilo) are near the market prices found online or
// estimated from them; see the project's catalog/products.md for sources. Prices, pack sizes, stock and texts wait for the client. Weights are whole grams everywhere, so sums never pick up rounding errors.

export const BAG = 50_000;         // declared weight of a full bag
export const pictureVersion = 2;   // raise it when a product picture changes: browsers keep the old one for 7 days
export const WHOLESALE = 500_000;  // wholesale price starts here

// Loose goods are sold in person and by phone only, so they have no price here. `loose` stock tops up light bags.
// wholesale is 5% under the bag price; small packs cost more per kilo
const price = bag => ({ bag, wholesale: Math.round(bag * 0.95) });
const pack = (g, perKg, more) => ({ g, perKg: Math.round(perKg * more / 1000) * 1000 });
const birdPacks = bag => [pack(200, bag, 1.5), pack(500, bag, 1.3), pack(1_000, bag, 1.2), { g: BAG }];
const farmPacks = bag => [pack(1_000, bag, 1.24), pack(5_000, bag, 1.16), { g: BAG }];
const bagOnly = () => [{ g: BAG }]; // feed that comes sealed from the factory
const small = { 200: 480, 500: 320, 1000: 260 }, mid = { 1000: 90, 5000: 60 };
const packStock = new Map([[birdPacks, small], [farmPacks, mid], [bagOnly, {}]]);

/** A product sold by bag and by weight. `packs` is birdPacks or farmPacks; `light` is how many bags weigh a kilo less. */
const bulk = (slug, name, kind, tone, birds, photo, perKilo, packs, [full, light = 0], use, text, more = {}) => ({
  slug, name, kind, tone, birds, photo, use, text, contents: name, perKg: price(perKilo), packs: packs(perKilo),
  stock: { bags: light ? [[BAG, full], [49_000, light]] : [[BAG, full]], loose: 50_000 + light * 2_000, packs: packStock.get(packs) }, ...more });

/** A product that comes only in the maker's own packs: no 50 kg bag, no order by weight. `packs` is [grams, stock]. */
const sealed = (slug, name, kind, tone, birds, photo, perKg, packs, brand, use, text, contents) => ({
  slug, name, kind, tone, birds, photo, use, text, contents, brand, loose: false, perKg: { bag: perKg }, packs: packs.map(([g]) => ({ g, perKg })),
  stock: { bags: [], loose: 0, packs: Object.fromEntries(packs) } });

// brand: made by another company. These are shown in a plain bag without a logo, never in a Parande Baza bag.
export const products = [
  { ...bulk('foreign-millet', 'ارزن خارجی', 'millet', 'green', ['budgie', 'cockatiel'], 'budgies', 132_000, birdPacks, [0], 'مرغ عشق، فنچ و عروس هلندی', 'ارزن وارداتی برای پرندگان کوچک خانگی، تنها یا همراه دانه‌های دیگر.'),
    stock: { bags: [[50_000, 18], [49_000, 2], [50_000, 420]], loose: 64_000, packs: small } },
  bulk('iranian-millet', 'ارزن ایرانی', 'millet', 'cream', ['budgie', 'pigeon'], 'budgie', 124_000, birdPacks, [430, 10], 'مرغ عشق، فنچ و کبوتر', 'ارزن داخلی برای مصرف روزانه و ساختن مخلوط دلخواه.'),
  bulk('gonabad-millet', 'ارزن گناباد', 'millet', 'green', ['budgie', 'pigeon'], 'budgies', 128_000, birdPacks, [160, 4], 'مرغ عشق، فنچ و کبوتر', 'ارزن منطقه گناباد، برای کسانی که این ارزن را به اسم می‌شناسند.'),
  bulk('shirazi-millet', 'ارزن شیرازی', 'millet', 'cream', ['budgie', 'pigeon'], 'budgie', 126_000, birdPacks, [90], 'مرغ عشق، فنچ و کبوتر', 'ارزن شیراز برای مصرف روزانه پرندگان کوچک.'),
  bulk('arak-millet', 'ارزن توگی اراک', 'millet', 'green', ['canary', 'budgie'], 'canary', 134_000, birdPacks, [70], 'قناری، فنچ و مرغ عشق', 'ارزن توگی یا گاورس، ارزن ریز اراک برای پرندگان کوچک.', { contents: 'ارزن توگی (گاورس)' }),

  bulk('pigeon-mix', 'مخلوط کبوتری دستی', 'mix', 'yellow', ['pigeon'], 'pigeon', 104_000, farmPacks, [140, 6], 'کبوتر', 'مخلوط دانه برای کبوتر که در پرنده بازا آماده می‌شود.', { contents: 'مخلوط دانه‌ها' }),
  bulk('pigeon-wheat-mix', 'مخلوط کبوتری با گندم', 'mix', 'cream', ['pigeon'], 'pigeon2', 92_000, farmPacks, [120, 4], 'کبوتر', 'مخلوط کبوتر با سهم گندم، انتخابی اقتصادی‌تر برای کبوترخانه.', { contents: 'مخلوط دانه‌ها و گندم' }),
  bulk('cockatiel-mix', 'مخلوط عروس دستی', 'mix', 'cream', ['cockatiel'], 'cockatiel', 156_000, birdPacks, [70], 'عروس هلندی', 'مخلوط دانه برای عروس هلندی که در پرنده بازا آماده می‌شود.', { contents: 'مخلوط دانه‌ها' }),
  bulk('eight-nut-mix', 'مخلوط کبوتر ۸ مغز', 'mix', 'yellow', ['pigeon'], 'pigeon', 190_000, farmPacks, [40], 'کبوتر', 'هشت نوع مغز و دانه در یک مخلوط ویژه کبوتر.', { contents: 'هشت نوع مغز و دانه' }),
  sealed('sehramiz-pigeon', 'مخلوط سحرآمیز کبوتری', 'mix', 'yellow', ['pigeon'], 'pigeon', 125_000, [[15_000, 60]], 'سحرآمیز', 'کبوتر', 'مخلوط آماده کبوتر از برند سحرآمیز، در بسته ۱۵ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sehramiz-cockatiel', 'مخلوط سحرآمیز عروس', 'mix', 'cream', ['cockatiel'], 'cockatiel', 190_000, [[5_000, 48]], 'سحرآمیز', 'عروس هلندی و طوطی‌سانان', 'مخلوط آماده عروس هلندی از برند سحرآمیز، در بسته ۵ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sepehr-pigeon-special', 'مخلوط کبوتر ویژه سپهردانه', 'mix', 'cream', ['pigeon'], 'pigeon2', 118_000, [[25_000, 40]], 'سپهردانه', 'کبوتر', 'مخلوط ویژه کبوتر از برند سپهردانه، در کیسه ۲۵ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sepehr-pigeon-medicated', 'مخلوط کبوتر دارویی سپهردانه', 'mix', 'yellow', ['pigeon'], 'pigeon', 130_000, [[25_000, 24]], 'سپهردانه', 'کبوتر', 'مخلوط دارویی کبوتر از برند سپهردانه، در کیسه ۲۵ کیلویی.', 'مخلوط دانه‌ها، طبق برچسب کیسه'),
  sealed('sepehr-pigeon', 'مخلوط کبوتر سپهردانه', 'mix', 'yellow', ['pigeon'], 'pigeon2', 122_000, [[10_000, 60]], 'سپهردانه', 'کبوتر', 'مخلوط کبوتر از برند سپهردانه، در بسته ۱۰ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sepehr-cockatiel-special', 'مخلوط عروس ویژه سپهردانه', 'mix', 'cream', ['cockatiel'], 'cockatiel', 165_000, [[25_000, 20]], 'سپهردانه', 'عروس هلندی', 'مخلوط ویژه عروس هلندی از برند سپهردانه، در کیسه ۲۵ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sepehr-cockatiel', 'مخلوط عروس سپهردانه', 'mix', 'cream', ['cockatiel'], 'cockatiel2', 195_000, [[1_000, 120]], 'سپهردانه', 'عروس هلندی', 'مخلوط عروس هلندی از برند سپهردانه، در بسته ۱ کیلویی.', 'مخلوط دانه‌ها'),
  sealed('sepehr-canary', 'مخلوط قناری سپهردانه', 'mix', 'yellow', ['canary'], 'canary', 280_000, [[1_000, 110]], 'سپهردانه', 'قناری', 'مخلوط قناری از برند سپهردانه، در بسته ۱ کیلویی.', 'مخلوط دانه‌ها'),

  bulk('gohardaneh-starter', 'استارتر جوجه گوهردانه', 'feed', 'yellow', ['broiler'], 'chick', 84_000, bagOnly, [172, 8], 'جوجه، روزهای اول', 'خوراک آغازین جوجه از برند گوهردانه، در کیسه ۵۰ کیلویی.', { brand: 'گوهردانه', loose: false, contents: 'خوراک آماده' }),
  bulk('gohardaneh-prestarter', 'پیش‌دان گوهردانه', 'feed', 'cream', ['broiler'], 'chick', 80_000, bagOnly, [96], 'جوجه، پیش از دوره رشد', 'پیش‌دان گوهردانه برای شروع دوره پرورش.', { brand: 'گوهردانه', loose: false, contents: 'خوراک آماده' }),
  { ...bulk('gohardaneh-layer', 'غذای مرغ تخم‌گذار گوهردانه', 'feed', 'yellow', ['layer'], 'layer', 78_000, bagOnly, [0], 'مرغ تخم‌گذار', 'خوراک دوره تخم‌گذاری، از چند مرغ خانگی تا سالن پرورش.', { brand: 'گوهردانه', loose: false, contents: 'خوراک آماده' }),
    stock: { bags: [[50_000, 14], [49_000, 1]], loose: 52_000, packs: {} } },
  bulk('gohardaneh-grower', 'رشد تخم‌گذار گوهردانه', 'feed', 'cream', ['layer'], 'hens', 75_000, bagOnly, [240, 6], 'نیمچه تخم‌گذار، دوره رشد', 'خوراک دوره رشد مرغ تخم‌گذار از برند گوهردانه.', { brand: 'گوهردانه', loose: false, contents: 'خوراک آماده' }),
  bulk('gohardaneh-finisher', 'پس‌دان گوهردانه', 'feed', 'yellow', ['broiler'], 'broiler', 73_000, bagOnly, [396, 14], 'مرغ گوشتی، دوره پایانی', 'خوراک پایان دوره پرورش از برند گوهردانه.', { brand: 'گوهردانه', loose: false, contents: 'خوراک آماده' }),
  bulk('avizheh-starter', 'استارتر آویزدانه', 'feed', 'cream', ['broiler'], 'chick', 86_000, bagOnly, [110], 'جوجه، روزهای اول', 'استارتر جوجه از برند آویزدانه.', { brand: 'آویزدانه', loose: false, contents: 'خوراک آماده' }),
  bulk('avizheh-prestarter', 'پیش‌دان آویزدانه', 'feed', 'yellow', ['broiler'], 'chick', 82_000, bagOnly, [90], 'جوجه، پیش از دوره رشد', 'پیش‌دان آویزدانه برای شروع دوره پرورش.', { brand: 'آویزدانه', loose: false, contents: 'خوراک آماده' }),
  bulk('avizheh-layer', 'غذای مرغ تخم‌گذار آویزدانه', 'feed', 'cream', ['layer'], 'layer', 80_000, bagOnly, [140], 'مرغ محلی و تخم‌گذار', 'خوراک آویزدانه برای مرغ محلی و مرغ تخم‌گذار.', { brand: 'آویزدانه', loose: false, contents: 'خوراک آماده' }),
  bulk('avizheh-grower', 'رشد تخم‌گذار آویزدانه', 'feed', 'yellow', ['layer'], 'hens', 77_000, bagOnly, [80], 'نیمچه تخم‌گذار، دوره رشد', 'خوراک دوره رشد مرغ تخم‌گذار از برند آویزدانه.', { brand: 'آویزدانه', loose: false, contents: 'خوراک آماده' }),
  bulk('avizheh-finisher', 'پس‌دان آویزدانه', 'feed', 'cream', ['broiler'], 'broiler', 75_000, bagOnly, [160], 'مرغ گوشتی، دوره پایانی', 'پس‌دان آویزدانه برای پایان دوره پرورش.', { brand: 'آویزدانه', loose: false, contents: 'خوراک آماده' }),
  sealed('sepehr-poultry', 'خوراک مرغ ویژه سپهردانه', 'feed', 'yellow', ['layer'], 'layer', 88_000, [[25_000, 50]], 'سپهردانه', 'مرغ خانگی', 'خوراک ویژه مرغ از برند سپهردانه، در کیسه ۲۵ کیلویی.', 'خوراک آماده'),
  sealed('sepehr-myna-shrink', 'غذای مرغ مینا سپهردانه (شل ۷ تایی)', 'feed', 'green', ['myna'], 'myna', 170_000, [[14_000, 30]], 'سپهردانه', 'مرغ مینا', 'هر شل ۷ بسته ۲ کیلویی دارد، روی هم ۱۴ کیلو.', '۷ بسته ۲ کیلویی خوراک مرغ مینا'),
  bulk('saber-blue', 'غذای مرغ محلی صابردانه آبی', 'feed', 'cream', ['layer'], 'hens', 82_000, bagOnly, [120], 'مرغ محلی', 'صابر آبی، خوراک مرغ محلی از برند صابردانه.', { brand: 'صابردانه', loose: false, contents: 'خوراک آماده' }),
  bulk('saber-yellow', 'غذای مرغ محلی صابردانه زرد', 'feed', 'yellow', ['layer'], 'layer', 80_000, bagOnly, [120], 'مرغ محلی', 'صابر زرد، خوراک مرغ محلی از برند صابردانه.', { brand: 'صابردانه', loose: false, contents: 'خوراک آماده' }),
  bulk('saber-green', 'غذای سوزنی صابردانه سبز', 'feed', 'green', ['broiler', 'myna'], 'chick', 88_000, bagOnly, [80], 'جوجه و مرغ مینا', 'صابر سبز، خوراک سوزنی برای جوجه و مرغ مینا.', { brand: 'صابردانه', loose: false, contents: 'خوراک سوزنی' }),

  bulk('sardari-wheat', 'گندم سرداری کرمانشاه (خوراکی)', 'grain', 'cream', ['layer', 'pigeon'], 'hens', 78_000, farmPacks, [260, 8], 'خوراکی، مرغ و کبوتر', 'گندم سرداری از کرمانشاه، با کیفیت خوراکی.'),
  bulk('dryland-wheat', 'گندم دیم', 'grain', 'green', ['layer', 'pigeon'], 'hens', 68_000, farmPacks, [240], 'مرغ، خروس و کبوتر', 'گندم کشت دیم برای مرغ و کبوتر.'),
  bulk('irrigated-wheat', 'گندم آبی', 'grain', 'green', ['layer', 'pigeon'], 'hens', 64_000, farmPacks, [260], 'مرغ، خروس و کبوتر', 'گندم کشت آبی برای مرغ و کبوتر.'),
  bulk('wheat-grade-2', 'گندم درجه ۲', 'grain', 'cream', ['layer', 'pigeon'], 'hens', 58_000, farmPacks, [380, 12], 'مرغ، خروس و کبوتر', 'گندم اقتصادی برای خوراک مرغ و پرندگان.'),
  bulk('fine-wheat', 'نرمه گندم', 'grain', 'cream', ['layer', 'broiler'], 'hens', 52_000, farmPacks, [210], 'مرغ و جوجه', 'گندم ریز، برای مخلوط کردن با خوراک مرغ و جوجه.'),
  bulk('corn', 'ذرت سالم', 'grain', 'green', ['layer', 'pigeon'], 'hens', 76_000, farmPacks, [320, 10], 'مرغ، خروس و کبوتر', 'دانه کامل ذرت برای مرغ و کبوترهای درشت.'),
  bulk('cracked-corn', 'ذرت بلغور', 'grain', 'green', ['layer', 'broiler', 'pigeon'], 'hens', 78_000, farmPacks, [210], 'مرغ، جوجه و کبوتر', 'ذرت خردشده که مرغ، جوجه و کبوتر راحت‌تر برمی‌دارند.'),
  bulk('milo', 'مایلو', 'grain', 'cream', ['pigeon', 'layer'], 'pigeon2', 86_000, farmPacks, [130, 2], 'کبوتر و مرغ', 'دانه گرد ذرت خوشه‌ای برای کبوتر و مرغ.', { contents: 'ذرت خوشه‌ای' }),
  bulk('barley', 'جو', 'grain', 'cream', ['layer', 'pigeon'], 'hens', 58_000, farmPacks, [220], 'مرغ، خروس و کبوتر', 'جو کامل برای مرغ و مخلوط کبوتر.'),

  bulk('hemp-seed', 'شاهدانه', 'seed', 'cream', ['pigeon', 'cockatiel', 'budgie'], 'cockatiel2', 340_000, birdPacks, [32], 'کبوتر و پرندگان زینتی', 'دانه روغنی و پرانرژی، برای مقدار کم در کنار دانه‌های دیگر.'),
  bulk('safflower', 'کافشه', 'seed', 'yellow', ['pigeon', 'cockatiel'], 'pigeon', 98_000, birdPacks, [64], 'کبوتر و عروس هلندی', 'دانه گلرنگ، سفید و روغنی، برای کبوتر و عروس هلندی.', { contents: 'دانه گلرنگ' }),
  bulk('broom-seed', 'تخم جارو', 'seed', 'cream', ['pigeon', 'budgie'], 'pigeon2', 92_000, birdPacks, [58], 'کبوتر و پرندگان زینتی', 'دانه ریز برای تنوع دادن به مخلوط پرندگان.'),
  bulk('flax', 'کتان', 'seed', 'yellow', ['canary', 'budgie', 'pigeon'], 'canary', 142_000, birdPacks, [46], 'قناری، مرغ عشق و کبوتر', 'دانه روغنی کتان، برای مقدار کم در مخلوط پرندگان.', { contents: 'بذر کتان' }),
  bulk('qara-mash', 'قره ماش', 'seed', 'yellow', ['pigeon'], 'pigeon', 176_000, farmPacks, [44], 'کبوتر', 'ماش سیاه، دانه‌ای پرطرفدار در مخلوط کبوتر.', { contents: 'ماش سیاه' }),
  bulk('bitter-vetch', 'گاودانه', 'seed', 'yellow', ['pigeon'], 'pigeon2', 182_000, farmPacks, [52], 'کبوتر', 'دانه‌ای پرانرژی از خانواده حبوبات، برای مقدار کم در مخلوط کبوتر.'),
  bulk('malek', 'ملک', 'seed', 'cream', ['pigeon'], 'pigeon', 182_000, farmPacks, [36], 'کبوتر', 'در بازار دان کبوتر، گاودانه را ملک هم می‌گویند. دانه‌ای پرانرژی، برای مقدار کم در مخلوط.', { contents: 'دانه ملک' }),
  bulk('lentil', 'عدس', 'seed', 'cream', ['pigeon'], 'pigeon2', 190_000, farmPacks, [40], 'کبوتر', 'عدس برای تکمیل مخلوط کبوتر.'),
  bulk('black-chickpea', 'نخود سیاه', 'seed', 'yellow', ['pigeon'], 'pigeon', 170_000, farmPacks, [38], 'کبوتر', 'نخود ریز و تیره برای مخلوط کبوترهای درشت.'),

  bulk('sunflower-oil', 'تخمه ریز روغنی', 'sunflower', 'yellow', ['cockatiel', 'pigeon'], 'cockatiel', 112_000, birdPacks, [70], 'عروس هلندی و کبوتر', 'تخمه ریز و روغنی آفتابگردان.', { contents: 'تخمه آفتابگردان' }),
  bulk('sunflower-canadian', 'تخمه کانادایی بی‌نظیر', 'sunflower', 'green', ['cockatiel'], 'cockatiel2', 265_000, birdPacks, [34], 'عروس هلندی و طوطی‌سانان', 'تخمه کانادایی درشت، با نام بی‌نظیر.', { contents: 'تخمه آفتابگردان' }),
  bulk('sunflower-shirazi', 'تخمه شیرازی', 'sunflower', 'cream', ['cockatiel'], 'cockatiel', 215_000, birdPacks, [36], 'عروس هلندی و طوطی‌سانان', 'تخمه آفتابگردان شیرازی.', { contents: 'تخمه آفتابگردان' }),
  bulk('sunflower-white', 'تخمه سفید', 'sunflower', 'green', ['cockatiel'], 'cockatiel2', 235_000, birdPacks, [30], 'عروس هلندی و طوطی‌سانان', 'تخمه سفید آفتابگردان.', { contents: 'تخمه آفتابگردان' }),
  bulk('sunflower-mixed', 'تخمه درهم', 'sunflower', 'yellow', ['cockatiel', 'pigeon'], 'cockatiel', 155_000, birdPacks, [44], 'عروس هلندی و کبوتر', 'تخمه مشکی، سفید و قرمز، قاطی در یک کیسه.', { contents: 'تخمه آفتابگردان مشکی، سفید و قرمز' }),
  bulk('sunflower-s300', 'تخمه S300 پوست نازک', 'sunflower', 'cream', ['cockatiel'], 'cockatiel2', 285_000, birdPacks, [28], 'عروس هلندی و طوطی‌سانان', 'تخمه آفتابگردان S300 با پوست نازک.', { contents: 'تخمه آفتابگردان' }),

  // worms are sold in small packs only
  sealed('mealworm', 'میل ورم خشک', 'worm', 'green', ['layer', 'canary', 'myna'], 'hens', 950_000, [[200, 60], [500, 40], [1_000, 20]], undefined, 'مرغ و پرندگان حشره‌خوار', 'میل ورم خشک، خوراک پروتئینی پرندگان.', 'میل ورم خشک'),
  sealed('larvae', 'کرم لارو خشک', 'worm', 'cream', ['layer'], 'layer', 650_000, [[200, 60], [500, 40], [1_000, 20]], undefined, 'مرغ و پرندگان حشره‌خوار', 'لارو خشک حشرات، خوراک پروتئینی پرندگان.', 'لارو خشک'),

  sealed('cat-food-4pet', 'غذای گربه 4pet', 'pet', 'yellow', ['cat'], 'cat', 450_000, [[500, 90], [1_000, 80], [3_000, 24]], '4pet', 'گربه بالغ', 'غذای خشک گربه از برند فورپت (4pet).', 'غذای خشک گربه'),
];

/** Sold by the full bag and by weight. The others come in the maker's packs only. */
export const isBulk = p => p.packs.some(k => k.g === BAG);

// Freight has no fixed price: it is settled with the carrier and never part of the amount paid here.
// City delivery is a sample rate in toman: a base price that covers the first `free` kilos, then a price per kilo.
export const delivery = {
  freight: { name: 'باربری', varies: true },
  city: { name: 'ارسال شهری', base: 120_000, free: 100, perKg: 800 },
  pickup: { name: 'تحویل از انبار', base: 0, free: 0, perKg: 0 },
};

// kinds: the picture is the bowl of the product named in `kindShots`
export const kinds = { millet: 'ارزن', mix: 'مخلوط پرندگان', feed: 'خوراک مرغ و جوجه', grain: 'گندم و ذرت', seed: 'دانه و حبوبات', sunflower: 'تخمه آفتابگردان', worm: 'کرم و لارو', pet: 'غذای گربه' };
export const kindShots = { millet: 'foreign-millet', mix: 'pigeon-mix', feed: 'gohardaneh-layer', grain: 'corn', seed: 'black-chickpea', sunflower: 'sunflower-canadian', worm: 'mealworm', pet: 'cat-food-4pet' };
// photo: the picture on the home page; at: which part of it to keep when it is cropped
export const birds = {
  pigeon: { name: 'کبوتر', photo: 'pigeon', at: '40% 20%' },
  layer: { name: 'مرغ تخم‌گذار', photo: 'layer', at: '60% 30%' },
  cockatiel: { name: 'عروس هلندی', photo: 'cockatiel', at: '70% 30%' },
  budgie: { name: 'مرغ عشق و فنچ', photo: 'budgie', at: '30% 60%' },
  canary: { name: 'قناری', photo: 'canary', at: '40% 40%' },
  myna: { name: 'مرغ مینا', photo: 'myna', at: '50% 30%' },
  broiler: { name: 'جوجه و مرغ گوشتی', photo: 'broiler', at: '68% 30%' },
  cat: { name: 'گربه', photo: 'cat', at: '50% 35%' },
};
export const sizes = { small: ['تا ۱ کیلو', g => g <= 1_000], mid: ['۳ تا ۲۵ کیلو', g => g > 1_000 && g < BAG], bag: ['کیسه ۵۰ کیلویی', g => g === BAG] };

export const bySlug = Object.fromEntries(products.map(p => [p.slug, p]));

// Flickr photos under CC BY 2.0, cropped and recompressed. The credits page must stay while they are used.
export const credits = [
  ['خروس صفحه اصلی', 'Mark Peters Photography', 'https://creativecommons.org/licenses/by/2.0/'],
  ['مرغ عشق‌ها کنار خوشه ارزن', 'Zeetz Jones', 'https://www.flickr.com/photos/zeetzjones/316811963'],
  ['مرغ عشق‌ها روی شاخه', 'Keith Bacongco', 'https://www.flickr.com/photos/kitoy/2333084842'],
  ['عروس هلندی از نزدیک', 'michellehurwitz', 'https://www.flickr.com/photos/gypsygirl09/3412019221'],
  ['دو عروس هلندی روی شاخه', 'Suvcon', 'https://www.flickr.com/photos/qiaoke/4496124728'],
  ['گربه نارنجی', 'Monica R.', 'https://www.flickr.com/photos/monica_r/9372235876'],
  ['قناری', 'Maja Dumat', 'https://www.flickr.com/photos/blumenbiene/4351188648'],
  ['مرغ مینا', 'Faris Algosaibi', 'https://www.flickr.com/photos/siraf72/9239181304'],
  ['دو کبوتر', 'Steve Browne & John Verkleir', 'https://www.flickr.com/photos/proxyindian/5159262674'],
  ['کبوتر روی چمن', 'Jade Craven', 'https://www.flickr.com/photos/cravenjade/21845763029'],
  ['مرغ تخم‌گذار', 'GalgenTX', 'https://www.flickr.com/photos/galgentx/9035506747'],
  ['دو مرغ کنار دیوار چوبی', 'Steven Jackson', 'https://www.flickr.com/photos/jackson3/3685780408'],
  ['مرغ سفید', 'Joseph SARDIN', 'https://www.flickr.com/photos/14328577@N08/8732129116'],
  ['جوجه میان تخم‌مرغ‌ها', '_TC Photography_', 'https://www.flickr.com/photos/_motormouse_/8993109545'],
];
