// Product photos. A reference is either a store picture ("white-millet-mac") or one added in the panel ("up:...").
// Added photos are made smaller and kept in this browser's IndexedDB; on the real panel they are uploaded to the server.
import { products } from '../../assets/catalog.js';

const root = document.documentElement.dataset.root;
const urls = new Map(); // reference -> object URL
const MAX = 1200;

const open = new Promise(done => {
  try {
    const r = indexedDB.open('pb.panel.images', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('images');
    r.onsuccess = () => done(r.result);
    r.onerror = r.onblocked = () => done(null);
  } catch { done(null); }
});
const store = async mode => { const db = await open; return db?.transaction('images', mode).objectStore('images'); };

/** Resolves once saved photos can be shown. Without IndexedDB, photos last until the page is closed. */
export const ready = (async () => {
  const s = await store('readonly'); if (!s) return;
  await new Promise(done => {
    const r = s.openCursor();
    r.onsuccess = () => { const c = r.result; if (!c) return done(); urls.set(c.key, URL.createObjectURL(c.value)); c.continue(); };
    r.onerror = () => done();
  });
})().catch(() => {});

export const src = (ref, small = false) => ref?.startsWith('up:') ? urls.get(ref) ?? '' : ref ? `${root}assets/img/p/${ref}${small ? '-s' : ''}.webp` : '';
export const isPack = ref => /-(sack|pouch)$/.test(ref ?? ''); // cut-out packs are shown whole, photos fill their frame
const bowls = new Set(products.filter(p => p.brand).flatMap(p => [`${p.slug}-sack`, `${p.slug}-pouch`]));
/** Class of a picture's frame. Another brand's goods are cut out as a bowl with room around it, so they are drawn larger. */
export const fit = ref => !ref ? '' : !isPack(ref) ? ' fill' : bowls.has(ref) ? ' bowl' : '';

/** Turns a chosen file into a saved photo. Rejects when the browser cannot read it as a picture. */
export async function addPhoto(file) {
  if (!file.type.startsWith('image/')) throw new Error('not a picture');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  // Safari cannot write WebP and falls back to PNG, which keeps transparency too.
  const blob = await new Promise(done => c.toBlob(done, 'image/webp', .86));
  const ref = `up:${crypto.randomUUID()}`;
  urls.set(ref, URL.createObjectURL(blob));
  (await store('readwrite').catch(() => null))?.put(blob, ref);
  return ref;
}

/** Deletes added photos that no saved product uses. Called after a product is saved, when no form is open. */
export async function dropUnused(used) {
  const keep = new Set(used), gone = [...urls.keys()].filter(r => !keep.has(r));
  if (!gone.length) return;
  const s = await store('readwrite').catch(() => null);
  for (const r of gone) { URL.revokeObjectURL(urls.get(r)); urls.delete(r); s?.delete(r); }
}
