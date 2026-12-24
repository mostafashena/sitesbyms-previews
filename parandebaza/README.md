# Parande Baza store, second version

Static storefront in Persian: landing, product list with search and filters, product pages with a gallery, cart, checkout with a 15-minute stock hold, failed payment, invoice and a small magazine. No runtime dependencies.

| Path | What it is |
| --- | --- |
| `assets/catalog.js` | Products, birds, prices per kilo, pack sizes, stock and photo credits. Names are the client's; prices, sizes and stock are not confirmed. |
| `assets/engine.js` | Weight, price and stock rules, free of DOM code |
| `assets/holds.js` | The 15-minute stock hold, free of DOM code |
| `assets/search.js` | Product search |
| `assets/routes.js` | Every link in the site |
| `assets/views.js` | Markup shared by the generator and the browser |
| `assets/app.js` | Page behaviour and saved state |
| `assets/store.css` | Styles |
| `_src/descriptions.mjs` | Long product descriptions |
| `_src/grains.mjs` | Draws the grain pattern tiles from the brand book |
| `_src/articles.mjs` | Magazine articles, with their sources |
| `_src/templates.mjs`, `_src/build.mjs` | Page templates and the generator |

The `index.html` files are generated. After changing the catalogue, an article or a template:

    node _src/build.mjs
    node --test _src/test/*.mjs

`node _src/build.mjs <folder>` also writes a one-page preview to that folder.

Product pictures are `assets/img/p/<slug>-<view>.webp`, plus a small `-s` copy. Views: `bag` (the bag with a window and a heap of the grain, on cards), `pack` (small pouch, own products only), `bowl`, `mac` (close-up). The band on a bag has the colour of the product's kind. The older `sack` and `pouch` files are kept for the admin panel. `bowl` is optional: without a file it is left out of the gallery at build time.

Products of other companies have a `brand`. Their `bag` is a plain bag without a logo, never a Parande Baza bag, until the maker's own pack photos may be used. Goods without a 50 kg pack are sold in the maker's packs only and have no order by weight.

When a product is removed, the build replaces its page with a redirect to the list, because the host never deletes files.

## Weight rules

- The ordered weight is charged and delivered in full. Bags are picked oldest first by real weight, and any gap is filled from loose stock at the same price per kilo.
- Loose goods are sold in person and by phone only. Online, an order by weight is a whole number of 50 kg bags; loose stock only makes up for light bags.
- If loose stock runs out, a bag is opened and its weight moves to loose.
- Price per kilo changes at 50 kg and 500 kg, counting all bags and kilos of one product in the cart. Small packs have their own price.

## Delivery

Rates are in `catalog.js` (`delivery`). Freight is shown as variable and is not part of the amount to pay. City delivery is a sample rate and is included in the final amount.

## Stock hold

Opening the checkout holds the cart for 15 minutes. Editing the cart does not add time. A failed payment keeps the hold; a paid order turns it into a sale.

Holds and orders are saved in the browser, so other tabs of the same browser see them, but other devices do not. Paid test orders free their stock after a day, or with the reset button under the invoice.

## Printed invoice

Rows shrink as items are added so an order prints on one A4 or Letter page. An order of 45 rows was tested; the whole catalogue with every pack size would need more than one page.

## Not built yet

There is no server, bank gateway or SMS. Before launch the server must own the hold, its clock, the stock and the prices. The E-namad box in the footer is a placeholder until the client's own code arrives.

## Font

Yekan Bakh is first in the font list. Add its licensed files and `@font-face` in `assets/store.css`; Vazirmatn is used until then.

## Credits

Photo credits are on the credits page, which must stay linked from the footer. Font: Vazirmatn, SIL OFL. Icons: Lucide, ISC.

## Contact details and information pages

- `assets/contact.js` holds every phone number, messenger id, address and opening hour, used by the contact page, the footer and the
  contact button. They are samples: while `sample` is true, the links open nothing and say so. Fill in the real values, then set it to false.
- `_src/legal.mjs` holds the terms, delivery and returns, privacy and FAQ texts. They follow the Electronic Commerce Law (articles 33 to 46
  and 58 to 61). Have a lawyer review them, and have the client confirm the time promises (marked `promise`) before launch.
- The shop front on the about page is a brand mockup and is labelled as a sample; replace `assets/img/store-front.webp` with a real photo.
- The map on the contact page is a drawing. Put the real map link in `contact.map`.
- The WhatsApp and Telegram icons come from Simple Icons, the Bale icon from aasaam/brand-icons. The marks belong to their owners.
