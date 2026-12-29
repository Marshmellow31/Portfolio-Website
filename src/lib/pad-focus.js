/* Moves keyboard focus around a panel the way a d-pad expects: to the nearest
   control in that direction. Sliders change value on left and right. */
const ITEMS = 'button:not([disabled]), a[href], input';
const items = (panel) => [...panel.querySelectorAll(ITEMS)].filter((el) => el.offsetParent !== null);
const spot = (el) => { const r = (el.closest('label') || el).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom }; };

function slide(el, way) {
  const step = Number(el.step) || 0.05, v = Math.min(Number(el.max), Math.max(Number(el.min), Number(el.value) + way * step * 2));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));   // React listens to the event, not the property
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function moveFocus(panel, dir) {
  const list = items(panel), at = document.activeElement, first = panel.querySelector('[data-first]') || list[0];
  if (!list.includes(at)) { first?.focus(); return; }
  if (at.type === 'range' && (dir === 'left' || dir === 'right')) { slide(at, dir === 'right' ? 1 : -1); return; }
  const a = spot(at), flat = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
  let best = null, score = Infinity;
  for (const el of list) {
    if (el === at) continue;
    const b = spot(el), main = flat ? (b.x - a.x) * sign : (b.y - a.y) * sign, side = Math.abs(flat ? b.y - a.y : Math.max(0, b.l - a.x, a.x - b.r));
    if (main < 6 || (flat && side > 14)) continue;
    // land on the chosen option of a row, not whichever happens to be closest
    const s = main * (flat ? 1 : 3) + side - (!flat && el.getAttribute('aria-pressed') === 'true' ? 400 / 3 : 0) * (main < 90 ? 1 : 0);
    if (s < score) { score = s; best = el; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}

export function pressFocus(panel) {
  const at = document.activeElement;
  if (at && panel.contains(at) && at.matches(ITEMS)) { if (at.type !== 'range') at.click(); return true; }
  return false;
}
