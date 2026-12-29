/* One object for each job. The one you are reading about stands on her desk. */
import { box, flat, sculpt, slab } from './voxel.js';
import { ring } from './props.js';

const T = window.THREE;
const blocks = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const purple = flat('#7a4fb0');
const deep = flat('#4b2c70');
const white = flat('#fffdf8');
const gold = flat('#f2b84b');
const green = flat('#3fa473');
const steel = flat('#c9cdd8', { roughness: 0.3, metalness: 0.3 });

const group = (...parts) => new T.Group().add(...parts);
const tick = (x, y, z, k = 1) => {
  const short = slab(3 * k, 1.1 * k, 0.8, green, x - 1.4 * k, y - 0.4 * k, z);
  const long = slab(5.6 * k, 1.1 * k, 0.8, green, x + 1.5 * k, y + 0.7 * k, z);
  short.rotation.z = -0.8;
  long.rotation.z = 0.85;
  return [short, long];
};

/** OnPoint: a patient chart, checked line by line. */
function chart() {
  const g = group(slab(15, 20, 1.2, purple, 0, 10, 0), slab(13, 16.4, 0.5, white, 0, 9, 0.8), slab(6, 2.2, 1.6, steel, 0, 19.2, 0.7));
  [14.2, 10.6, 7, 3.4].forEach((y, i) => g.add(...tick(-4.4, y, 1.3, 0.4), slab(7 - (i % 2) * 2, 0.9, 0.4, deep, 1.6 - (i % 2), y, 1.1)));
  g.rotation.x = -0.12;
  return group(g);
}

/** Cognizant: a headset on its stand. */
function headset() {
  const band = ring(6.4, 0.9, deep, Math.PI);
  band.position.y = 11;
  const g = group(slab(9, 1.2, 7, gold, 0, 0.6, 0), slab(1.6, 17, 1.6, gold, 0, 9, 0), band);
  for (const s of [-1, 1]) {
    const cup = new T.Mesh(new T.CylinderGeometry(3.3, 3.3, 2.6, 32), purple);
    const pad = new T.Mesh(new T.CylinderGeometry(3, 3, 1.4, 32), white);
    for (const part of [cup, pad]) {
      part.rotation.z = Math.PI / 2;
      part.castShadow = true;
    }
    cup.position.set(s * 6.6, 9.4, 0);
    pad.position.set(s * 4.9, 9.4, 0);
    g.add(cup, pad);
  }
  const boom = slab(0.7, 0.7, 7.5, deep, -6.4, 6, 4);
  boom.rotation.x = 0.35;
  g.add(boom, slab(1.8, 1.8, 2.2, gold, -6.4, 4.8, 7.8));
  return g;
}

/** Vasta: a bar chart you could pick up. */
function bars() {
  const g = group(slab(21, 1.2, 8, white, 0, 0.6, 0));
  [[5, '#c9aee6'], [8, '#9c7bd0'], [7, '#f2b84b'], [13, '#7a4fb0'], [17, '#4b2c70']].forEach(([tall, colour], i) =>
    g.add(slab(3, tall, 3, flat(colour), -7.8 + i * 3.9, 1.2 + tall / 2, 0)),
  );
  return g;
}

/** Visit Health: a shield with a tick. */
function shield() {
  const half = [1, 3, 4, 5, 6, 7, 7, 8, 8, 8, 8, 8, 8, 8, 7];
  const body = sculpt(
    (set) =>
      half.forEach((w, y) =>
        box(set, -w, w, y, y, -1, 1, (x, _, z) => (Math.abs(x) >= w - 1 || y === 14 || y < 2 ? '#f2b84b' : z ? '#7a4fb0' : '#6b4596')),
      ),
    blocks,
    1.2,
    12,
  );
  body.position.y = 2.6;
  return group(slab(10, 1.4, 6, white, 0, 0.7, 0), body, slab(3, 11, 0.9, white, 0, 12, 2), slab(11, 3, 0.9, white, 0, 12.6, 2));
}

/** Mahavir Hospital: the ward itself. */
function hospital() {
  const body = sculpt(
    (set) => {
      const paint = (x, y, z) => (z === 4 && y % 4 === 2 && Math.abs(x) % 3 === 1 ? '#9fc4ee' : '#fffaf4');
      box(set, -10, 10, 0, 9, -3, 4, paint);
      box(set, -4, 4, 0, 16, -3, 5, (x, y, z) => (z === 5 && y < 5 && Math.abs(x) < 2 ? '#7a4fb0' : '#f3eafd'));
      box(set, -11, 11, 10, 10, -4, 5, '#8f66c4');
      box(set, -5, 5, 17, 17, -4, 6, '#8f66c4');
    },
    blocks,
    1.1,
    1,
  );
  const red = flat('#d9483b');
  return group(body, slab(2, 7, 0.8, red, 0, 12.4, 6.3), slab(7, 2, 0.8, red, 0, 12.4, 6.4));
}

export function createJobs(scene) {
  const all = { chart: chart(), headset: headset(), bars: bars(), shield: shield(), hospital: hospital() };
  const size = Object.fromEntries(Object.keys(all).map((id) => [id, 0]));
  for (const g of Object.values(all)) {
    g.position.set(26, 26.6, 28);
    g.visible = false;
    scene.add(g);
  }
  /** `k` is how far to move this frame; `t` keeps the object gently turning. */
  return (showing, k, t) => {
    const clear = Object.entries(size).every(([id, v]) => id === showing || v < 0.12); // one at a time
    for (const [id, g] of Object.entries(all)) {
      const goal = id === showing && clear ? 1 : 0;
      size[id] += (goal - size[id]) * k;
      g.visible = size[id] > 0.02;
      g.scale.setScalar(Math.max(0.001, size[id]));
      g.rotation.y = -0.12 + Math.sin(t * 0.7) * 0.22 + (1 - size[id]) * 2;
    }
  };
}
