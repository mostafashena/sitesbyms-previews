// Saved state of the demo panel. It lives in this browser only. On the real panel these calls go to a server,
// which must own the documents, the numbering, the stock check and the sign-in.
import { products, bySlug } from '../../assets/catalog.js';
import { replay, canVoid } from './core.js';
import { seed, warehouses } from './seed.js';

const KEY = 'pb.panel.v1', USER = 'pb.panel.user';
const memory = {};
const box = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } },
  set(k, v) { memory[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep it in memory */ } },
};

let state, stock;
function load() {
  state = box.get(KEY);
  stock = state?.docs && replay(state.docs);
  if (!stock) { state = seed(); stock = replay(state.docs); save(); }
}
const save = () => box.set(KEY, state);
load();
// Another tab may have recorded something.
addEventListener('storage', e => { if (e.key === KEY) { load(); dispatchEvent(new Event('hashchange')); } });

export { products, bySlug, warehouses };
export const whIds = Object.keys(warehouses);
export const docs = () => state.docs;
export const stockNow = () => stock;
export const docById = id => state.docs.find(d => d.id === id);
export const byDate = types => state.docs.filter(d => types.includes(d.type)).map((d, i) => [d, i]).sort((a, b) => b[0].at - a[0].at || b[1] - a[1]).map(x => x[0]);

/** Records a document. Null if the stock changed meanwhile and no longer allows it. */
export function record(doc) {
  const no = state.last[doc.type] + 1, full = { id: `${doc.type}-${no}`, no, ...doc };
  const next = replay([...state.docs, full]);
  if (!next) return null;
  state.docs.push(full); state.last[doc.type] = no; stock = next; save();
  return full;
}
export function receive(id) { const d = docById(id); if (!d || d.received || d.void) return; d.received = Date.now(); stock = replay(state.docs); save(); }
export function cancel(id) {
  if (!canVoid(state.docs, id)) return false;
  docById(id).void = true; stock = replay(state.docs); save();
  return true;
}
export function reset() { state = seed(); stock = replay(state.docs); save(); }
export const parties = type => [...new Set(byDate([type]).map(d => d.party))];
export const lastBuyPrice = slug => byDate(['in']).filter(d => !d.void).flatMap(d => d.lines).find(l => l.slug === slug)?.perKg;

// A gate for the demo, not protection: anyone can read this file. The real sign-in belongs on the server.
const demo = { user: 'amirhossein', pass: '123456', name: 'امیرحسین' };
export function signIn(user, pass) {
  if (user.trim().toLowerCase() !== demo.user || pass !== demo.pass) return false;
  box.set(USER, { name: demo.name }); return true;
}
export const me = () => box.get(USER);
export const signOut = () => box.set(USER, null);
