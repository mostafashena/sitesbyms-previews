// Turns a state saved by the previous version (v5), which kept a group for every real bag weight, into the present one:
// one group per declared size with its count and its real weight in all.
import { unit, gramsOf, isBag } from './core.js';
import { siteLine } from './orders-core.js';

function merge(units, sign = 1, into = []) {
  for (const u of units ?? []) { const hit = into.find(x => x.size === u.size); if (hit) { hit.n += sign * u.n; hit.g += sign * u.n * u.w; } else into.push(unit(u.size, sign * u.n, sign * u.n * u.w)); }
  return into;
}
function line({ gone, goneLoose = 0, ...l }) {
  const out = { ...l, units: merge(gone, -1, merge(l.units)), loose: l.loose - goneLoose };
  for (const k of ['opened', 'made', 'bad']) if (l[k]) out[k] = merge(l[k]);
  return out;
}
/** Bags bought on the site are now owed by weight. */
const order = o => ({ ...o, lines: o.lines.map(line).map(l => o.source === 'site' && isBag(l.size) ? { ...l, n: undefined, ...siteLine(l) } : l) });
const draft = d => ({ ...d, lines: d.lines.map(({ odd = [], g, ...l }) => ({ ...l, parts: [l.size ? gramsOf(odd.map(o => ({ g: (o.w - l.size) * o.n || 0 }))) + l.n * l.size || 0 : g || 0] })) });

export const upgrade = s => ({ ...s, docs: s.docs.map(d => ({ ...d, lines: d.lines.map(line) })), orders: s.orders.map(order), carts: [], drafts: s.drafts.map(draft) });
