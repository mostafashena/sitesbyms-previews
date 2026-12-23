// The weight field for goods that go on the scale: several weighings of one load add up. `parts` are grams; the last one is being typed.
import { ic, amount, typed, num, kilo } from './ui.js';

export const weighed = parts => parts.reduce((s, g) => s + g, 0);
const past = parts => parts.slice(0, -1).map((g, i) => `<button type="button" class="part" data-unweigh="${i}" aria-label="حذف توزین ${num(i + 1)}، ${kilo(g)}">${kilo(g)}${ic('x')}</button>`).join('');
const inside = parts => `${amount('data-weigh', parts.at(-1) / 1000, 'کیلو', 'وزن روی باسکول به کیلو')}<span class="parts">${past(parts)}<button type="button" class="link" data-weigh-next hidden>${ic('plus')}توزین بعدی</button><small data-weigh-sum></small></span>`;
/** The field itself. The form it is in calls weighInput and weighClick, and syncWeigh after drawing. */
export const weighField = (label, parts) => `<div class="f weigh"><span>${label}</span><div data-weighbox>${inside(parts)}</div></div>`;

export function syncWeigh(li, parts) {
  const box = li.querySelector('[data-weighbox]'); if (!box) return;
  box.querySelector('[data-weigh-next]').hidden = !(parts.at(-1) > 0);
  box.querySelector('[data-weigh-sum]').textContent = parts.length > 1 && weighed(parts) >= 0 ? `جمع ${num(parts.length)} توزین: ${kilo(weighed(parts))}` : '';
}
/** Reads a typed weight into `parts`. False when the event was not for this field. */
export function weighInput(e, parts) {
  if (!parts || !e.target.matches('[data-weigh]')) return false;
  parts[parts.length - 1] = Math.round(typed(e.target) * 1000);
  return true;
}
/** Starts another weighing, or removes one. False when the event was not for this field. */
export function weighClick(e, parts) {
  const box = e.target.closest('[data-weighbox]'), off = e.target.closest('[data-unweigh]'), next = e.target.closest('[data-weigh-next]');
  if (!parts || !box || !(off || next)) return false;
  if (next) parts.push(0); else parts.splice(Number(off.dataset.unweigh), 1);
  box.innerHTML = inside(parts); box.querySelector('[data-weigh]').focus();
  return true;
}
