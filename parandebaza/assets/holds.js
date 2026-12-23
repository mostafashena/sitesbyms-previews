// Temporary stock lock. A shopper's cart is held for 15 minutes from the moment checkout opens.
// This version keeps holds in the browser, so it works between tabs of one browser only.
// On the real store the same calls go to the server, which must own the clock and the stock.
export const HOLD_MS = 15 * 60_000;
const DAY = 86_400_000;

/** `box` is a small store: get(key) and set(key, value). `me` names this shopper. */
export function makeHolds(box, me, now = Date.now) {
  const HOLDS = 'pb.holds.v1', SOLD = 'pb.sold.v1';
  const live = () => Object.fromEntries(Object.entries(box.get(HOLDS) ?? {}).filter(([, h]) => h.until > now()));
  const sold = () => (box.get(SOLD) ?? []).filter(s => s.at > now() - DAY);
  const put = h => { const all = live(); if (h) all[me] = h; else delete all[me]; box.set(HOLDS, all); return h; };
  return {
    /** Lines that other shoppers hold or have paid for. */
    taken: () => [...sold(), ...Object.entries(live()).filter(([id]) => id !== me).map(([, h]) => h)].flatMap(h => h.lines),
    mine: () => live()[me] ?? null,
    /** Starts a hold, or updates the lines of a running one without giving it more time. */
    take: lines => put({ until: live()[me]?.until ?? now() + HOLD_MS, lines }),
    release: () => put(null),
    /** Test only: ends the current hold now. */
    expire: () => put(null),
    sell(lines) { box.set(SOLD, [...sold(), { at: now(), lines }]); put(null); },
    reset() { box.set(HOLDS, {}); box.set(SOLD, []); },
  };
}
