/* Small helpers shared by every file. */
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How far to move towards a target this frame; the same feel at any frame rate. */
export const follow = (rate, dt) => 1 - Math.exp(-dt * rate);

/** Mouse position from -1 to 1, with a smoothed copy in lx and ly. */
export const pointer = { x: 0, y: 0, lx: 0, ly: 0 };
addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / innerHeight - 0.5) * 2;
  },
  { passive: true },
);
export function easePointer(dt) {
  const k = follow(3, dt);
  pointer.lx += (pointer.x - pointer.lx) * k;
  pointer.ly += (pointer.y - pointer.ly) * k;
}
