// The one dropdown of the panel. A button carries the attributes, the value and the `change` event, so pages read it like a <select>.
// Its list opens in the top layer: under the button on a wide screen, as a sheet from the bottom on a phone.
import { ic } from './icons.js';

const PHONE = '(max-width:760px)', GAP = 6;
let open = null, typedText = '', typedAt = 0;

/** `options` are [value, text]. */
export const select = (attrs, options, value) => {
  const at = Math.max(0, options.findIndex(([v]) => String(v) === String(value))), [now = '', text = ''] = options[at] ?? [];
  return `<span class="select"><button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" ${attrs} value="${now}"><span>${text}</span>${ic('chevron-down')}</button><span class="options" popover="manual" role="listbox">${options.map(([v, t], i) => `<span role="option" data-value="${v}" aria-selected="${i === at}"><span>${t}</span>${ic('check')}</span>`).join('')}</span></span>`;
};

const rowsOf = list => [...list.querySelectorAll('[role=option]')];
const point = i => { open.at = i; open.rows.forEach((r, k) => r.classList.toggle('at', k === i)); open.rows[i]?.scrollIntoView({ block: 'nearest' }); };
function place({ button, list }) {
  if (matchMedia(PHONE).matches) { list.removeAttribute('style'); return; }
  const b = button.getBoundingClientRect(), down = innerHeight - b.bottom - 16, up = b.top - 16, need = Math.min(list.scrollHeight, 340), over = down < need && up > down;
  list.style.cssText = `min-width:${b.width}px;right:${Math.max(8, document.documentElement.clientWidth - b.right)}px;max-height:${Math.min(340, over ? up : down)}px;${over ? `bottom:${innerHeight - b.top + GAP}px` : `top:${b.bottom + GAP}px`}`;
}
function show(button) {
  close();
  const list = button.parentElement.querySelector('.options'), rows = rowsOf(list), title = button.getAttribute('aria-label') ?? button.closest('.f,.inline')?.firstChild.textContent ?? '';
  open = { button, list, rows, at: 0 }; list.dataset.title = title; list.setAttribute('aria-label', title);
  list.showPopover?.(); list.classList.add('on'); button.setAttribute('aria-expanded', 'true');
  place(open); button.focus({ preventScroll: true }); point(Math.max(0, rows.findIndex(r => r.getAttribute('aria-selected') === 'true')));
}
function close() {
  if (!open) return;
  const { button, list } = open; open = null;
  list.classList.remove('on'); if (list.isConnected) list.hidePopover?.(); button.setAttribute('aria-expanded', 'false');
}
function take(row) {
  const { button, rows } = open, value = row.dataset.value; close();
  if (button.value === value) return;
  button.value = value; button.firstElementChild.innerHTML = row.firstElementChild.innerHTML;
  rows.forEach(r => r.setAttribute('aria-selected', r === row));
  button.dispatchEvent(new Event('change', { bubbles: true }));
}

// These run before the page's own handlers, which only see the `change`.
document.addEventListener('click', e => {
  const button = e.target.closest?.('.select>button'), row = e.target.closest?.('.options [role=option]');
  if (row && open) take(row); else if (button) open?.button === button ? close() : show(button);
  else if (open && !e.target.closest?.('.options')) { close(); if (matchMedia(PHONE).matches) { e.preventDefault(); e.stopPropagation(); } return; } else if (!open) return;
  // Inside a <label> the click would otherwise go to the button once more.
  e.preventDefault(); e.stopPropagation();
}, true);
document.addEventListener('keydown', e => {
  const button = e.target.closest?.('.select>button'); if (!button) return;
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], letter = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey;
  if (!open) { if (!step && !letter) return; show(button); if (step) { e.preventDefault(); e.stopPropagation(); return; } }
  const last = open.rows.length - 1;
  if (step) point(Math.max(0, Math.min(last, open.at + step)));
  else if (e.key === 'Home' || e.key === 'End') point(e.key === 'Home' ? 0 : last);
  else if (e.key === 'Enter' || e.key === ' ') take(open.rows[open.at]);
  else if (e.key === 'Escape') close();
  else if (e.key === 'Tab') { close(); return; }
  else if (letter) { typedText = Date.now() - typedAt < 700 ? typedText + e.key : e.key; typedAt = Date.now(); const i = open.rows.findIndex(r => r.textContent.trim().startsWith(typedText)); if (i >= 0) point(i); }
  else return;
  e.preventDefault(); e.stopPropagation();
}, true);
addEventListener('scroll', e => { if (open && !open.list.contains(e.target) && !matchMedia(PHONE).matches) place(open); }, true);
addEventListener('resize', () => { if (open) place(open); });
addEventListener('hashchange', close);
