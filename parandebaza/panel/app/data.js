// Saved state of the demo panel. It lives in this browser only. On the real panel these calls go to a server,
// which must own the products, the documents, the numbering, the stock check and the sign-in.
import { replay } from './core.js';
import { allHeld, cartLive, pickAll, siteLine, CART_MS } from './orders-core.js';
import { figures, freeCell, hasDocs, usedSizes, withCodes, shortages } from './products-core.js';
import { costs } from './buying-core.js';
import { seed, madeFrom, renewPhotos, warehouses } from './seed.js';
import { allows, whsOf, sees } from './access-core.js';
import { dropUnused } from './images.js';

const KEY = 'pb.panel.v7', OLD = ['pb.panel.v6', 'pb.panel.v5'], USER = 'pb.panel.user';
const memory = {};
const box = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } },
  set(k, v) { memory[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep it in memory */ } },
};

export { warehouses };
export const whIds = Object.keys(warehouses);
// These two keep their identity, so every page sees a change at once.
export const products = [], bySlug = {}, kinds = {}, birds = {};

let state, stock;
function share() {
  products.splice(0, Infinity, ...state.products);
  for (const k in bySlug) delete bySlug[k];
  for (const p of products) bySlug[p.slug] = p;
  for (const [to, from] of [[kinds, state.kinds], [birds, state.birds]]) { for (const k in to) delete to[k]; Object.assign(to, from); }
}
function load() {
  state = box.get(KEY);
  // Sample data made from other store products is of no use, so it starts afresh.
  stock = state?.docs && state.products && state.madeFrom === madeFrom && replay(state.docs);
  if (!stock) {
    const before = [state, ...OLD.map(k => box.get(k))];
    state = seed(); stock = replay(state.docs);
    // Of the data before only the users made in the panel are kept.
    for (const u of before.flatMap(b => b?.users ?? [])) if (!state.users.some(x => x.id === u.id || x.user === u.user)) state.users.push(u);
    save();
    try { OLD.forEach(k => localStorage.removeItem(k)); } catch { /* private mode */ }
  }
  renewPhotos(state.products);
  share();
}
const save = () => box.set(KEY, state);
load();
// Another tab may have recorded something.
addEventListener('storage', e => { if (e.key === KEY) { load(); dispatchEvent(new Event('hashchange')); } });

export const docs = () => state.docs;
export const stockNow = () => stock;
const held = skip => allHeld(state.orders, state.carts, Date.now(), skip);
/** What can be sold or moved now: without goods in carts and sold goods that have not left. `skip` leaves one order out of the sum. */
export const freeNow = (wh, slug, skip = null) => freeCell(stock, held(skip), wh, slug) ?? { units: [], loose: 0 };
export const figuresOf = (slug, whs = whIds) => figures(stock, held(), whs, slug);
export const docById = id => state.docs.find(d => d.id === id);
export const byDate = types => state.docs.filter(d => types.includes(d.type)).map((d, i) => [d, i]).sort((a, b) => b[0].at - a[0].at || b[1] - a[1]).map(x => x[0]);

/** Records a document. Null if the stock changed meanwhile and no longer allows it. `skip` is the order this document completes. */
export function record(doc, skip = null) {
  const no = doc.no ?? state.last[doc.type] + 1, full = { id: `${doc.type}-${no}`, no, by: me()?.name, ...doc };
  const next = replay([...state.docs, full]), kept = held(skip);
  if (!next || !kept.every(h => freeCell(next, kept, h.wh, h.slug))) return null;
  state.docs.push(full); state.last[doc.type] = Math.max(no, state.last[doc.type]); stock = next; save();
  return full;
}
export function receive(id) { const d = docById(id); if (!d || d.received) return; d.received = Date.now(); d.receivedBy = me()?.name; stock = replay(state.docs); save(); }

/* orders: sales that have not left yet */
export const orders = () => state.orders;
export const orderById = id => state.orders.find(o => o.id === id);
export function addOrder(o) { const no = ++state.last.out, full = { id: `out-${no}`, no, type: 'out', by: me()?.name, ...o }; state.orders.push(full); save(); return full; }
export function changeOrder(id, change) { const i = state.orders.findIndex(o => o.id === id); state.orders[i] = { ...state.orders[i], ...change }; save(); }
/** Sends an order: it leaves the list and becomes a stock document with the same number. */
export function sendOrder(id, wh, lines) {
  const { status, ...o } = orderById(id), doc = record({ ...o, wh, lines, ordered: o.at, at: Date.now(), sentBy: me()?.name }, id);
  if (doc) { state.orders = state.orders.filter(x => x.id !== id); save(); }
  return doc;
}
export const carts = () => state.carts.filter(c => cartLive(c, Date.now()));
export const cartById = id => carts().find(c => c.id === id);
export function dropCart(id) { state.carts = state.carts.filter(c => c.id !== id); save(); }
/** Demo only: what the store will do through the server when a shopper starts to pay. Null when the goods are not there. */
export function openCart(asked, price) {
  const wanted = asked.map(siteLine);
  const got = pickAll(wanted, slug => freeNow('main', slug));
  if (got.some(x => x.short)) return null;
  state.carts = [...carts(), { id: `cart-${Date.now().toString(36)}`, wh: 'main', until: Date.now() + CART_MS, lines: wanted.map((l, i) => { const { ordered, short, ...x } = got[i]; return { ...l, ...x, g: ordered, ...price(l, ordered) }; }) }];
  save(); return state.carts.at(-1);
}
export function reset() { state = seed(); stock = replay(state.docs); save(); share(); tidy(); }

/* products */
// Orders count too: their goods are promised.
const busy = () => [...state.docs, ...state.orders, ...state.carts];
export const productUsed = slug => hasDocs(busy(), slug);
export const sizesUsed = slug => usedSizes(busy(), slug);
const tidy = () => dropUnused(state.products.flatMap(p => [...p.gallery, ...p.packs.map(k => k.photo), p.loose.photo]));
export function saveProduct(p) {
  const full = withCodes(p), i = state.products.findIndex(x => x.slug === p.slug);
  if (i < 0) state.products.unshift(full); else state.products[i] = full;
  save(); share(); tidy();
  return full;
}
export function setActive(slug, active) { const i = state.products.findIndex(p => p.slug === slug); state.products[i] = { ...state.products[i], active }; save(); share(); }
export function removeProduct(slug) {
  if (productUsed(slug)) return false;
  state.products = state.products.filter(p => p.slug !== slug); save(); share(); tidy();
  return true;
}

/** Saves everything a sheet brings: new and changed products, with the categories and birds they need. */
export function importProducts(list, names) {
  for (const p of list) { const i = state.products.findIndex(x => x.slug === p.slug); if (i < 0) state.products.unshift(p); else state.products[i] = p; }
  state.kinds = names.kinds; state.birds = names.birds; save(); share();
}

/** New selling prices per kilo: { slug: { [grams] | loose | wholesale: price } }. */
export function setPrices(prices) {
  state.products = state.products.map(p => { const x = prices[p.slug]; return !x ? p : { ...p, pricedAt: Date.now(), wholesale: x.wholesale ?? p.wholesale, loose: { ...p.loose, perKg: x.loose ?? p.loose.perKg }, packs: p.packs.map(k => ({ ...k, perKg: x[k.g] ?? k.perKg })) }; });
  save(); share();
}

/** Minimum stock in grams for each of these products; 0 turns the warning off. */
export function setMins(slugs, g) { state.products = state.products.map(p => slugs.includes(p.slug) ? { ...p, min: g } : p); save(); share(); }
/** Counts all warehouses, whoever is signed in: goods in another warehouse are not a shortage. */
export const shortNow = () => shortages(products, slug => figuresOf(slug).total.free);

/* buying */
export const costsNow = () => costs(state.docs);
/** `side` is 'suppliers' or 'customers'. */
export const people = side => state[side];
export const personById = (side, id) => state[side].find(s => s.id === id);
export function savePerson(side, p) {
  const full = { ...p, id: p.id ?? `${side[0]}${Date.now().toString(36)}` }, i = state[side].findIndex(x => x.id === full.id);
  if (i < 0) state[side].push(full); else state[side][i] = full;
  save(); return full;
}
export const draftsNow = () => state.drafts;
export const draftById = id => state.drafts.find(d => d.id === id);
export function saveDraft(d) {
  const full = { ...d, id: d.id ?? `draft-${Date.now().toString(36)}`, saved: Date.now() }, i = state.drafts.findIndex(x => x.id === full.id);
  if (i < 0) state.drafts.unshift(full); else state.drafts[i] = full;
  save(); return full;
}
export function dropDraftDoc(id) { state.drafts = state.drafts.filter(d => d.id !== id); save(); }

/* categories and birds */
/** Replaces a list of names ('kinds' or 'birds'). Rows without a key are new. */
export function saveNames(which, rows) {
  state[which] = Object.fromEntries(rows.map(([key, name], i) => [key ?? `${which[0]}${Date.now().toString(36)}${i}`, name]));
  save(); share();
}
export const nameUsed = (which, key) => state.products.some(p => which === 'kinds' ? p.kind === key : p.birds.includes(key));

/* users */
// A gate for the demo, not protection: anyone can read this file and the browser's storage. Sign-in and access belong on the server.
export const users = () => state.users;
export const me = () => { const id = box.get(USER)?.id; return state.users.find(u => u.id === id && u.on) ?? null; };
export function signIn(user, pass) {
  const u = state.users.find(x => x.on && x.user.toLowerCase() === user.trim().toLowerCase() && x.pass === pass);
  if (u) box.set(USER, { id: u.id });
  return !!u;
}
export const signOut = () => box.set(USER, null);
export function saveUser(u) {
  const full = { ...u, id: u.id ?? `u${Date.now().toString(36)}` }, i = state.users.findIndex(x => x.id === full.id);
  if (i < 0) state.users.push(full); else state.users[i] = full;
  save(); return full;
}
export const can = perm => allows(me(), perm);
export const myWhs = () => whsOf(me(), whIds);
export const mine = d => sees(me(), whIds, d);
