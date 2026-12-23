# Parande Baza panel, second draft

Persian admin panel as a single static page. No build step and no runtime dependencies; it reads products, prices and pictures from the store in the parent folder.

| Path | What it is |
| --- | --- |
| `app/core.js` | Stock and weight rules, free of DOM code |
| `app/products-core.js`, `buying-core.js`, `orders-core.js` | Rules for products and the three stock figures, for cost price and purchase corrections, and for orders. Also free of DOM code |
| `app/seed.js` | Invented sample data: 45 days of documents ending today, open orders and carts |
| `app/data.js` | Saved state and the demo sign-in |
| `app/images.js` | Uploaded photos, kept in this browser |
| `app/main.js` | Sign-in page, frame, routes |
| `app/dashboard.js`, `products.js`, `stock.js`, `invoices.js`, `moves.js`, `fixes.js`, `people.js` | Pages |
| `app/product-form.js`, `entry-form.js`, `sale-form.js`, `prepare.js`, `amend.js`, `prices.js` | Forms |
| `app/ui.js` | Formatting, Persian calendar, product chooser, dialogs |

Test with `node --test _test/*.mjs`.

## Rules

- Stock is never typed in. It is worked out by replaying documents: first stock, purchase, sale, transfer, return, correction, repacking. A document that would take out what is not there is refused.
- Weights are whole grams. Bags and packs are counted and also carry their real weight, so a 49 kg bag has its own group.
- Each product has three stock figures: available, outgoing (sold or kept for a customer, still in the warehouse) and temporary (15 minutes in a shopper's cart).
- Entry: a purchase is a draft until it is confirmed. Freight and unloading are spread over the kilos, the cost price is a weighted average per kilo, and selling prices are set by hand beside it.
- Exit: `cart` to `queue` (paid on the site or confirmed by phone) to sent. `wait` is an undecided phone order, with a reminder after 24 hours. Cancelling frees the goods. Goods leave the stock when the sending is confirmed.
- The ordered weight is charged and delivered in full: oldest bags first, the gap from loose stock, and a bag is opened if loose stock runs out.
- A confirmed invoice is never edited. Returns and corrections are documents of their own with `ref` to it. Damaged goods returned by a customer never enter the stock.
- Selling below cost gives a warning and is not blocked.
- A transfer leaves the first warehouse at once and enters the second when its receipt is confirmed.
- Repacking: taken = packs + waste + weight returned to loose.

## Before real use

The sign-in is a gate for the demo and protects nothing: its name and password are in `data.js`, which anyone can read. Data stays in one browser. The store and the panel are not connected: the carts in the panel are samples with two test buttons. The real panel needs a server that owns sign-in, documents, numbering and the stock check.

Icons: Lucide, ISC (`../_src/icons/LICENSE`).
