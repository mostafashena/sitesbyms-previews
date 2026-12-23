# Parande Baza panel, first draft

Persian admin panel as a single static page. No build step and no runtime dependencies; it reads products, prices and pictures from the store in the parent folder.

| Path | What it is |
| --- | --- |
| `app/core.js` | Stock and weight rules, free of DOM code |
| `app/seed.js` | Invented sample data: 45 days of documents ending today |
| `app/data.js` | Saved state and the demo sign-in |
| `app/main.js` | Sign-in page, frame, routes |
| `app/dashboard.js`, `invoices.js`, `invoice-form.js`, `stock.js`, `moves.js` | Pages |
| `app/ui.js` | Formatting, Persian calendar, product chooser, dialogs |

Test with `node --test _test/*.mjs`.

## Rules

- Stock is never typed in. It is worked out by replaying documents: first stock, purchase, sale, transfer, repacking. A document that would take out what is not there is refused.
- Weights are whole grams. Bags and packs are counted and also carry their real weight, so a 49 kg bag has its own group.
- The ordered weight is charged and delivered in full: oldest bags first, the gap from loose stock, and a bag is opened if loose stock runs out.
- A transfer leaves the first warehouse at once and enters the second when its receipt is confirmed.
- Repacking: taken = packs + waste + weight returned to loose.
- An invoice is cancelled, not deleted, and only if the stock still works without it.

## Before real use

The sign-in is a gate for the demo and protects nothing: its name and password are in `data.js`, which anyone can read. Data stays in one browser. The real panel needs a server that owns sign-in, documents, numbering and the stock check.

Icons: Lucide, ISC (`../_src/icons/LICENSE`).
