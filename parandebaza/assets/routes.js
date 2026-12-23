// One place for addresses. On the site they are folders; in the single-page preview they are #names.
export const paths = { home: '', products: 'products/', cart: 'cart/', checkout: 'checkout/', failed: 'checkout/failed/', invoice: 'invoice/', magazine: 'magazine/', credits: 'credits/',
  about: 'about/', contact: 'contact/', faq: 'faq/', terms: 'terms/', shipping: 'shipping/', privacy: 'privacy/' };
export const productRoute = slug => `p-${slug}`;
export const articleRoute = slug => `m-${slug}`;
export const pathOf = name => name.startsWith('p-') ? `products/${name.slice(2)}/` : name.startsWith('m-') ? `magazine/${name.slice(2)}/` : paths[name];
export function href(name, { root = './', preview = false, sub = '' } = {}) {
  if (preview) return `#${name}${sub && `-${sub}`}`;
  return `${root}${pathOf(name)}${sub && `#${sub}`}`;
}
