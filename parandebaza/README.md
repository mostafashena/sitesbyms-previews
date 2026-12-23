# Parande Baza store, first version

Static storefront in Persian: landing, product list, product pages, cart and checkout. No runtime dependencies.

| Path | What it is |
| --- | --- |
| `assets/catalog.js` | Products, prices per kilo, pack sizes and stock. All values are samples. |
| `assets/engine.js` | Weight, price and stock rules, free of DOM code |
| `assets/app.js` | Page behaviour and the saved cart |
| `assets/store.css` | Styles |
| `_src/templates.mjs`, `_src/build.mjs` | Page templates and the generator |

The `index.html` files are generated. After changing the catalogue or a template:

    node _src/build.mjs
    node --test _src/test/engine.test.mjs

## Weight rules

- The ordered weight is charged and delivered in full. Bags are picked oldest first by real weight, and any gap is filled from loose stock at the same price per kilo.
- If loose stock runs out, a bag is opened and its weight moves to loose.
- Price per kilo changes at 50 kg and 500 kg, counting all bags and kilos of one product in the cart. Small packs have their own price.

## Not built yet

Orders stay in the browser. There is no server, bank gateway or SMS, and reserving stock is only calculated on the page. Before launch, price and stock must be checked again on the server.

## Font

Yekan Bakh is first in the font list. Add its licensed files and `@font-face` in `assets/store.css`; Vazirmatn is used until then.

## Credits

Rooster photo: Mark Peters Photography, CC BY 2.0, edited (credit in the footer must stay). Font: Vazirmatn, SIL OFL. Icons: Lucide, ISC.
