import { useEffect, useRef } from 'react';
import './Cursor.css';

/* Desktop cursor: a dot that sits exactly on the pointer, and a ring that
   takes the shape of whatever it is over.

     idle            small ring trailing the dot
     button / link   ring wraps the control and leans toward the pointer
     [data-cursor]   ring fills in and names the action ("View", "Drive")
     pressed         everything tightens slightly

   Everything is written straight to the DOM, and the animation loop stops once
   the ring has caught up, so an idle page does no work. Mouse only: touch,
   reduced motion and forced colours keep the system cursor, and so do text
   fields, frames and the terminal. */

const NATIVE = 'input, textarea, select, iframe, hp-terminal, [contenteditable="true"], [data-native-cursor]';
const CONTROL = 'a, button, [role="button"], summary, label[for]';
const IDLE = 34;
const LABEL = 78;
const PAD = 7;
/* Wrapping anything bigger than this looks like a selection box, not a hover. */
const MAX_W = 300;
const MAX_H = 76;

export default function Cursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    const allowed = matchMedia('(hover: hover) and (pointer: fine)').matches
      && !matchMedia('(prefers-reduced-motion: reduce)').matches
      && !matchMedia('(forced-colors: active)').matches;
    if (!allowed) return undefined;

    const root = document.documentElement;
    const dot = dotRef.current, ring = ringRef.current, label = labelRef.current;
    const cur = { x: 0, y: 0, w: IDLE, h: IDLE, r: IDLE / 2 };
    const goal = { ...cur };
    let px = 0, py = 0, shown = false, down = false, raf = 0, last = 0;
    let control = null, mode = 'idle', radius = 0;

    const setShown = (on) => {
      if (shown === on) return;
      shown = on;
      root.classList.toggle('hp-cursor', on);
    };

    const read = (target) => {
      const el = target instanceof Element ? target : null;
      if (!el || el.closest(NATIVE)) { setShown(false); return; }
      if (!shown) { cur.x = px; cur.y = py; }
      setShown(true);

      const named = el.closest('[data-cursor]');
      const next = el.closest(CONTROL);
      control = null;
      if (named) {
        mode = 'label';
        if (label.textContent !== named.dataset.cursor) label.textContent = named.dataset.cursor;
      } else if (next && !next.disabled) {
        const box = next.getBoundingClientRect();
        if (box.width <= MAX_W && box.height <= MAX_H) {
          mode = 'wrap';
          control = next;
          radius = parseFloat(getComputedStyle(next).borderTopLeftRadius) || 4;
        } else mode = 'large';
      } else mode = 'idle';
      ring.dataset.mode = mode;
    };

    const aim = () => {
      if (mode === 'wrap' && control?.isConnected) {
        const box = control.getBoundingClientRect();
        const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
        goal.x = cx + (px - cx) * 0.1;
        goal.y = cy + (py - cy) * 0.16;
        goal.w = box.width + PAD * 2;
        goal.h = box.height + PAD * 2;
        goal.r = Math.min(goal.h / 2, radius + PAD);
      } else {
        const size = mode === 'label' ? LABEL : mode === 'large' ? IDLE * 1.5 : IDLE;
        goal.x = px; goal.y = py; goal.w = goal.h = size; goal.r = size / 2;
      }
      if (down) { goal.w *= 0.92; goal.h *= 0.92; }
    };

    const paint = () => {
      ring.style.width = `${cur.w.toFixed(1)}px`;
      ring.style.height = `${cur.h.toFixed(1)}px`;
      ring.style.borderRadius = `${cur.r.toFixed(1)}px`;
      ring.style.transform = `translate3d(${(cur.x - cur.w / 2).toFixed(1)}px, ${(cur.y - cur.h / 2).toFixed(1)}px, 0)`;
    };

    const tick = (now) => {
      /* Time-based easing, so it feels the same at 60 and 144 Hz. */
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      aim();
      const kPos = 1 - Math.exp(-dt * (mode === 'wrap' ? 20 : 16));
      const kSize = 1 - Math.exp(-dt * 18);
      let rest = 0;
      for (const key in goal) {
        const gap = goal[key] - cur[key];
        rest = Math.max(rest, Math.abs(gap));
        cur[key] += gap * (key === 'x' || key === 'y' ? kPos : kSize);
      }
      paint();
      raf = rest > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };

    const move = (e) => {
      if (e.pointerType !== 'mouse') { setShown(false); return; }
      px = e.clientX; py = e.clientY;
      dot.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      read(e.target);
      if (shown) wake();
    };
    /* The page can move under a still pointer. */
    let scrollFrame = 0;
    const scroll = () => {
      if (!shown || scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (!shown) return;
        read(document.elementFromPoint(px, py));
        wake();
      });
    };
    const press = (on) => () => { down = on; dot.dataset.down = on; if (shown) wake(); };
    const pressDown = press(true), pressUp = press(false);
    const leave = () => setShown(false);

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', pressDown, { passive: true });
    window.addEventListener('pointerup', pressUp, { passive: true });
    window.addEventListener('pointercancel', pressUp, { passive: true });
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('blur', leave);
    root.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(scrollFrame);
      root.classList.remove('hp-cursor');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', pressDown);
      window.removeEventListener('pointerup', pressUp);
      window.removeEventListener('pointercancel', pressUp);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('blur', leave);
      root.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className="hp-cursor-layer" aria-hidden="true">
      <div ref={ringRef} className="hp-cursor-ring" data-mode="idle">
        <span ref={labelRef} />
      </div>
      <div ref={dotRef} className="hp-cursor-dot"><i /></div>
    </div>
  );
}
