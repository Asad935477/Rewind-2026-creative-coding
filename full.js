// Every tool in a list that lies over the periodic table. The last screen of the scroll is empty, so the table comes back from underneath.
import { INK, mod } from './kit.js';
import { TOOLS, KINDS } from './table.js';

const root = document.querySelector('#full'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rows = new Map(), EASE = 'cubic-bezier(.1,.9,.2,1)';
let up = false, still = false, idle = 0, done = null, lit = null, H = 0;
const add = (tag, parent, text = '', cls = '') => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; parent.append(el); return el; };
function build() {
  const body = add('div', root, '', 'body'), top = add('div', body, '', 'top'), real = TOOLS.filter((t) => t.real).length;
  add('h2', top, 'My stack is a periodic table'); add('p', top, `${real} of my ${TOOLS.length} tools share a symbol with a real element, so they sit where that element sits. The other ${['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][TOOLS.length - real] ?? TOOLS.length - real} are waiting to be discovered.`);
  for (const [kind, [label, paper, ink]] of Object.entries(KINDS)) {
    const part = add('section', body); add('h3', part, label); const ul = add('ul', part);
    for (const t of TOOLS.filter((x) => x.kind === kind)) { const li = add('li', ul), b = add('b', li); li.style.setProperty('--paper', INK[paper]); li.style.setProperty('--ink', INK[ink]); add('small', b, t.no); b.append(t.sign); add('span', add('h4', li, t.name), t.real ? t.element : `${t.element}, not discovered yet`); add('p', li, t.note); rows.set(t.name, li); }
  }
  const rule = add('section', body, '', 'rule'); add('h3', rule, 'The rules');
  add('p', rule, 'A symbol starts with the first letter of the name, and its letters come in the order of the name. That is how chemists do it too. Numbers 1 to 118 are real. From 119 on nobody has found anything yet, so I put my own there. There is no J anywhere in the periodic table, which is bad luck for JavaScript.');
  add('div', root, '', 'gap').setAttribute('aria-hidden', 'true');
}
export const height = (h) => { H = h; root.style.height = h + 'px'; };
export const open = () => up;
const past = () => up ? Math.max(0, (root.scrollTop - (root.scrollHeight - 2 * H)) / H) : 1; // how much of the table is showing again, 0 to 1
export const covers = () => up && still && past() <= 0; // nothing of the wall can be seen
export const leaving = () => past() > 0.5;
export function show(name, closed) {
  if (up) return; if (!rows.size) build(); up = true; still = false; done = closed; root.hidden = false; root.scrollTop = 0; lit?.classList.remove('on'); lit = rows.get(name) ?? null;
  if (lit) { lit.classList.add('on'); root.scrollTop = lit.offsetTop - (H - lit.offsetHeight) / 2; }
  root.focus({ preventScroll: true }); if (calm) { still = true; return; } root.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, easing: EASE }).finished.then(() => { still = true; }, () => {});
}
export function hide(quick) { // quick: something else takes the wall at once
  if (!up) return; clearTimeout(idle); const end = () => { root.hidden = true; }; up = false; still = false; const tell = done; done = null;
  if (quick || calm || root.scrollTop >= root.scrollHeight - H - 2) end(); else root.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 420, easing: EASE, fill: 'forwards' }).finished.then((a) => { if (!up) end(); a.cancel(); }, () => {});
  tell?.();
}
root.addEventListener('scroll', () => {
  if (!up) return; clearTimeout(idle); const p = past(); if (p > 0.985) return hide(); // the list is gone, the table is back
  if (p > 0.25) idle = setTimeout(() => { if (up && past() > 0.25) root.scrollTo({ top: root.scrollHeight, behavior: calm ? 'auto' : 'smooth' }); }, 220); // nobody should get stuck halfway
}, { passive: true });
// On every beat one symbol you can see swaps its two colors.
let flip = null;
export function beat(b) {
  flip?.classList.remove('flip'); flip = null; if (!up || calm) return; const top = root.scrollTop, seen = [...rows.values()].filter((li) => li.offsetTop > top - 20 && li.offsetTop + li.offsetHeight < top + H + 20); if (seen.length) { flip = seen[mod(b * 5, seen.length)]; flip.classList.add('flip'); }
}
export function keys(e) { if (document.activeElement === root || e.ctrlKey || e.metaKey || e.altKey) return; if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) root.focus({ preventScroll: true }); } // the arrows scroll the list, wherever the focus is
