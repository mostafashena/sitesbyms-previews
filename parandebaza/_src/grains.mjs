// Writes the brand book's grain pattern as small tiles that repeat without a seam.
//   grains-light, grains-dark: one quiet grain colour, for any background
//   grains-brand: green grains crossed by the diagonal of yellow ones, for the brand green
import { writeFileSync } from 'node:fs';

const DX = 92, DY = 57.04, COLS = 7;
function tile(cols, rows, fill) {
  const w = cols * DX, h = rows * DY, out = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const odd = r % 2, k = r % rows;
    out.push(`<path transform="translate(${c * DX + odd * 46} ${+(r * DY).toFixed(2)}) rotate(${odd ? 35 : -35})" ${fill(c % cols, k)}d="M0-20C11-10 12 6 0 20C-12 6-11-10 0-20Z"/>`);
    if (odd && !c) out.push(`<path transform="translate(${-46} ${+(r * DY).toFixed(2)}) rotate(35)" ${fill(cols - 1, k)}d="M0-20C11-10 12 6 0 20C-12 6-11-10 0-20Z"/>`);
  }
  return [w, h, out.join('')];
}
const save = (name, [w, h, body], attrs) => writeFileSync(new URL(`../assets/img/${name}.svg`, import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${+h.toFixed(2)}" viewBox="0 0 ${w} ${+h.toFixed(2)}"><g ${attrs}>${body}</g></svg>\n`);

save('grains-light', tile(1, 2, () => ''), 'fill="#fff" fill-opacity=".055"');
save('grains-dark', tile(1, 2, () => ''), 'fill="#00391D" fill-opacity=".07"');
// Every row moves the yellow grain half a column to the right-hand start, so 14 rows close the diagonal.
const yellow = (c, r) => (c * 2 + (r % 2) + r) % (COLS * 2) === 0;
save('grains-brand', tile(COLS, 14, (c, r) => yellow(c, r) ? 'fill="#F4B400" ' : ''), 'fill="#0B6B3C"');
