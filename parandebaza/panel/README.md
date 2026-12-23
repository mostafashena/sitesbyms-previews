# Parande Baza panel, third draft

Persian admin panel as a single static page. No build step and no runtime dependencies; it reads products, prices and pictures from the store in the parent folder.

| Path | What it is |
| --- | --- |
| `app/core.js` | Stock and weight rules, free of DOM code |
| `app/products-core.js`, `buying-core.js`, `orders-core.js` | Rules for products and the three stock figures, for cost price and purchase corrections, and for orders. Also free of DOM code |
| `app/access-core.js` | Rights, roles and which warehouses a user sees |
| `app/seed.js` | Invented sample data: 45 days of documents ending today, open orders, carts, three users and about 200 extra varieties so that searching can be tried at a real size |
| `app/data.js` | Saved state and the demo sign-in |
| `app/images.js` | Uploaded photos, kept in this browser |
| `app/main.js` | Sign-in page, frame, routes |
| `app/dashboard.js`, `products.js`, `stock.js`, `people.js`, `users.js` | Pages |
| `app/lists.js`, `doc.js` | One list page and one document page for every kind of document |
| `app/product-form.js`, `entry-form.js`, `sale-form.js`, `stock-forms.js`, `prepare.js`, `amend.js`, `prices.js` | Forms |
| `app/goods.js` | The one goods chooser used in every form (F2 jumps to it) |
| `app/select.js` | The one dropdown: a list under the button, or a sheet on a phone |
| `app/names.js` | Adding and editing categories and birds |
| `app/ui.js` | Formatting, Persian calendar, dialogs, and the shared pattern: `head`, `table`, `listPage`, `section`, `formPage`, `goodRow`. New pages should be built from these |

Test with `node --test _test/*.mjs`.

## Rules

- Stock is never typed in. It is worked out by replaying documents: first stock, purchase, sale, transfer, return, correction, repacking. A document that would take out what is not there is refused.
- Weights are whole grams. Bags and packs are counted and also carry their real weight, so a 49 kg bag has its own group.
- Each product has three stock figures: available, outgoing (sold or kept for a customer, still in the warehouse) and temporary (15 minutes in a shopper's cart).
- Entry: a purchase is a draft until it is confirmed. Freight and unloading are spread over the kilos, the cost price is a weighted average per kilo, and selling prices are set by hand beside it.
- Exit: `cart` to `queue` (paid on the site or confirmed by phone) to sent. `wait` is an undecided phone order, with a reminder after 24 hours. Cancelling frees the goods. Goods leave the stock when the sending is confirmed.
- The ordered weight is charged and delivered in full: oldest bags first, the gap from loose stock, and a bag is opened if loose stock runs out.
- A confirmed invoice is never edited. Returns and corrections are documents of their own with `ref` to it. Damaged goods returned by a customer never enter the stock.
- An in-person buyer needs no customer record: the optional name stays on the invoice, and a switch adds the buyer to the customers.
- Selling below cost gives a warning and is not blocked.
- A transfer leaves the first warehouse at once and enters the second when its receipt is confirmed.
- A user has a list of rights and warehouses. Purchase prices and profit show only with the `cost` right; without it an entry stays a draft until someone with the right adds the prices. Every document keeps who recorded it.
- Repacking: taken = packs + waste + weight returned to loose.

## Before real use

The sign-in is a gate for the demo and protects nothing: the sample names and passwords are in `seed.js`, which anyone can read, and rights only shape the pages. Data stays in one browser. The store and the panel are not connected: the carts in the panel are samples with two test buttons. The real panel needs a server that owns sign-in, documents, numbering and the stock check.

Icons: Lucide, ISC (`../_src/icons/LICENSE`).
