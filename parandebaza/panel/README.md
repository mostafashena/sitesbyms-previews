# Parande Baza panel, third draft

Persian admin panel as a single static page. No build step and no runtime dependencies; it reads products, prices and pictures from the store in the parent folder.

| Path | What it is |
| --- | --- |
| `app/core.js` | Stock and weight rules, free of DOM code |
| `app/products-core.js`, `buying-core.js`, `orders-core.js` | Rules for products and the three stock figures, for cost price and purchase corrections, and for orders. Also free of DOM code |
| `app/import-core.js`, `xlsx.js` | Products from an Excel or CSV sheet: what each row would do, and a small reader and writer of .xlsx files. Free of DOM code |
| `app/access-core.js` | Rights, roles and which warehouses a user sees |
| `app/seed.js` | Invented sample data: 45 days of documents ending today, open orders, carts and three users. Its products come from the store's catalogue; when that list changes, the saved sample data starts afresh and only users made in the panel are kept |
| `app/data.js` | Saved state and the demo sign-in |
| `app/images.js` | Uploaded photos, kept in this browser |
| `app/main.js` | Sign-in page, frame, routes |
| `app/dashboard.js`, `products.js`, `stock.js`, `people.js`, `users.js` | Pages |
| `app/lists.js`, `doc.js` | One list page and one document page for every kind of document |
| `app/product-form.js`, `entry-form.js`, `sale-form.js`, `stock-forms.js`, `prepare.js`, `amend.js`, `prices.js` | Forms |
| `app/scale.js` | The weight field: one weighing, or several that add up |
| `app/today.js` | Today's prices: one price typed per product, the others follow in step |
| `app/bulk.js`, `import.js`, `price-list.js`, `slip.js` | Changing many prices or minimums at once, the Excel page, today's prices as pictures, and the warehouse slip without prices |
| `app/goods.js` | The one goods chooser used in every form (F2 jumps to it) |
| `app/select.js` | The one dropdown: a list under the button, or a sheet on a phone |
| `app/names.js` | Adding and editing categories, birds and animals |
| `app/ui.js` | Formatting, Persian calendar, dialogs, and the shared pattern: `head`, `table`, `listPage`, `section`, `formPage`, `goodRow`. New pages should be built from these |

Test with `node --test _test/*.mjs`.

## Rules

- Stock is never typed in. It is worked out by replaying documents: first stock, purchase, sale, transfer, return, correction, repacking. A document that would take out what is not there is refused.
- Weights are whole grams. Bags are counted and weighed together, never one by one, because each really varies by a kilo or two. Stock keeps both the count and the real kilos; the weight of some of the bags is taken from the average until they are weighed. What the scales disagree on after the last bag has left stays as a weight without bags until a correction settles it.
- Each product has three stock figures: available, outgoing (sold or kept for a customer, still in the warehouse) and temporary (15 minutes in a shopper's cart).
- Minimum stock: an active product whose available stock is under its minimum is listed on the dashboard and the warehouse page.
- Repeating a deal copies its goods and counts, never the purchase price or the weights.
- Entry: a purchase is a draft until it is confirmed. Freight and unloading are spread over the kilos, the cost price is a weighted average per kilo, and selling prices are set by hand beside it.
- Exit: `cart` to `queue` (paid on the site or confirmed by phone) to sent. `wait` is an undecided phone order, with a reminder after 24 hours. Cancelling frees the goods. Goods leave the stock when the sending is confirmed.
- An order has one of two bases. By weight: exactly that weight is delivered and charged; loose goods are added, or taken off the bags and put back, and the sending cannot be confirmed before it is exact. By bags: the bags are weighed together, and that weight is charged and leaves the stock. Bags bought on the site are paid in advance, so they count as an order by weight.
- A sheet of products changes those whose code it holds and adds the rest. It never changes stock.
- A confirmed invoice is never edited. Returns and corrections are documents of their own with `ref` to it. Damaged goods returned by a customer never enter the stock.
- An in-person buyer needs no customer record: the optional name stays on the invoice, and a switch adds the buyer to the customers.
- Selling below cost gives a warning and is not blocked.
- A transfer leaves the first warehouse at once and enters the second when its receipt is confirmed.
- A user has a list of rights and warehouses. Purchase prices and profit show only with the `cost` right; without it an entry stays a draft until someone with the right adds the prices. Every document keeps who recorded it.
- Repacking: taken = packs + waste + weight returned to loose.

## Before real use

The sign-in is a gate for the demo and protects nothing: the sample names and passwords are in `seed.js`, which anyone can read, and rights only shape the pages. Data stays in one browser. The store and the panel are not connected: the carts in the panel are samples with two test buttons. The real panel needs a server that owns sign-in, documents, numbering and the stock check.

Icons: Lucide, ISC (`../_src/icons/LICENSE`).
