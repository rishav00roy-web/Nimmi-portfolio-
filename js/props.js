/* Things in the room that came over from the night desk: pots, books, mug, chair, plant. */
import { box, flat, rnd, sculpt, slab } from './voxel.js';
import { clamp } from './util.js';

const T = window.THREE;
const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
const satin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05 });

const pick = (list, x, y, z) => list[Math.floor(rnd(x, y, z) * list.length)];

export const gloss = (color, options = {}) => flat(color, { roughness: 0.35, ...options });

/** Something round, as if thrown on a wheel. `outline` lists [radius, height] from the bottom up. */
export function thrown(outline, material) {
  const mesh = new T.Mesh(
    new T.LatheGeometry(
      outline.map(([r, y]) => new T.Vector2(r, y)),
      48,
    ),
    material,
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** A bent bar: part of a ring, for handles and rims. */
export function ring(radius, thick, material, arc = Math.PI * 2) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, thick, 14, 48, arc), material);
  mesh.castShadow = true;
  return mesh;
}
/** A pot with a rolled rim, a painted band and soil inside. Heights and radii are in finished units. */
function createPot({ foot, top, tall, body, band, rim }) {
  const pot = new T.Group();
  const at = (k) => foot + (top - foot) * Math.sin(k * Math.PI * 0.5);
  const wall = (from, to, swell = 0) =>
    Array.from({ length: 9 }, (_, i) => {
      const k = from + ((to - from) * i) / 8;
      return [at(k) + swell, k * tall];
    });
  const lip = top * 1.09;
  pot.add(
    thrown([[0, 0], [foot * 0.92, 0], ...wall(0.03, 1)], body),
    thrown(wall(0.4, 0.54, 0.05), band),
    thrown(
      [
        [top * 0.98, tall * 0.84],
        [lip, tall * 0.86],
        [lip * 1.015, tall * 0.92],
        [lip, tall * 0.98],
        [lip * 0.96, tall],
        [lip * 0.9, tall * 0.98],
        [lip * 0.87, tall * 0.9],
      ],
      rim,
    ),
    thrown(
      [
        [lip * 0.9, tall * 0.9],
        [0, tall * 0.94],
      ],
      flat('#3b2a2a', { side: T.DoubleSide }),
    ),
  );
  return pot;
}

const PAGES = ['#f1e7d3', '#e6dabf'];

/** One book. Its spine faces us; the pages show on top, set in from the cover. */
export function createBook({ wide, tall, cover, band, mark, deep = 11 }) {
  return sculpt(
    (set) => {
      box(set, 0, wide - 1, 0, tall, 0, deep, (x, y, z) => {
        const side = x === 0 || x === wide - 1;
        const spine = z === deep;
        if (!side && !spine) return y === tall || y === 0 ? null : pick(PAGES, x, 1, z);
        if (y === tall - 3 || y === 3) return band;
        if (spine && !side && y > tall * 0.4 && y < tall * 0.4 + mark) return band;
        return cover;
      });
    },
    matte,
    0.62,
  );
}

export function createMug() {
  const mug = new T.Group();
  const white = gloss('#f1f2f8', { side: T.DoubleSide });
  mug.add(
    thrown(
      [
        [0, 0],
        [2.1, 0],
        [2.4, 0.25],
        [2.5, 0.7],
        [2.5, 5.2],
        [2.42, 5.36],
        [2.28, 5.3],
        [2.2, 5],
        [2.2, 3],
      ],
      white,
    ),
    thrown(
      [
        [2.52, 2.1],
        [2.54, 2.2],
        [2.54, 3.3],
        [2.52, 3.4],
      ],
      gloss('#7a4fb0'),
    ),
    thrown(
      [
        [2.25, 4.5],
        [0, 4.5],
      ],
      gloss('#5a3324', { side: T.DoubleSide, roughness: 0.2 }),
    ),
  );
  const handle = ring(1.35, 0.3, white, Math.PI * 1.1);
  handle.position.set(2.45, 2.75, 0);
  handle.rotation.z = -Math.PI * 0.55;
  handle.scale.y = 1.15;
  mug.add(handle);
  mug.position.set(-21, 26.6, 19);
  return mug;
}

/** A racing seat: winged back, headrest, piping, and a star foot on wheels. */
export function createChair() {
  const red = ['#e9a63a', '#e09b2e', '#e9a63a'];
  const chair = sculpt(
    (set) => {
      // the seat, with raised edges
      box(set, -10, 10, 17, 19, -9, 9, (x, y, z) => {
        const ax = Math.abs(x);
        if (ax === 10 && Math.abs(z) === 9) return null;
        return ax > 6 ? '#6b4596' : pick(red, x, y, z >> 1);
      });
      for (const s of [-1, 1]) box(set, s * 9, s * 10, 20, 20, -7, 8, '#6b4596');
      // the back: narrow at the waist, wide at the shoulders, a headrest on top
      for (let y = 20; y <= 50; y++) {
        const half = y < 24 ? 8 : y < 30 ? 8 : y < 41 ? 10 : y < 43 ? 7 : 6;
        const back = -10 - Math.floor((y - 20) / 6); // it leans back, clear of his hair
        for (let x = -half; x <= half; x++) {
          const ax = Math.abs(x);
          const slot = y > 40 && y < 43 && ax > 2 && ax < 6;
          if (slot || (y === 50 && ax === half) || (y === 40 && ax === 10)) continue;
          const bolster = ax > half - 3 && y < 41;
          const piping = ax === half - 3 && y < 41;
          const colour = piping ? '#fff0cf' : bolster ? '#6b4596' : pick(red, x >> 1, y >> 1, 4);
          set(x, y, back, colour);
          set(x, y, back - 1, '#573680');
          if (bolster && !piping) set(x, y, back + 1, colour);
          if (y > 45 && ax < 4) set(x, y, back + 1, '#6b4596'); // head cushion
        }
      }
      box(set, -3, 3, 27, 29, -13, -13, '#7a4fb0'); // a badge on the back
      // the lift and the star foot
      box(set, -1, 1, 6, 16, -1, 1, (x, y) => (y > 11 ? '#3b3f55' : '#8f97b8'));
      box(set, -2, 2, 4, 6, -2, 2, '#2a2c3a');
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (let i = 2; i <= 11; i++) {
          const y = i < 6 ? 4 : 3;
          for (const w of [-1, 0]) set(dx * i + (dx ? 0 : w), y, dz * i + (dz ? 0 : w), '#2a2c3a');
          if (i > 9)
            for (const w of [-1, 0])
              box(
                set,
                dx * i + (dx ? 0 : w),
                dx * i + (dx ? 0 : w),
                0,
                2,
                dz * i + (dz ? 0 : w),
                dz * i + (dz ? 0 : w),
                '#14151d',
              );
        }
    },
    satin,
    0.86,
  );
  return chair;
}

/** A big leafy plant in a coral pot. */
export function createPlant() {
  const greens = ['#2f8a5f', '#3fa473', '#277050'].map((c) => new T.Color(c));
  const vein = new T.Color('#6fd49a');
  const stalk = new T.Color('#1f5a41');
  const plant = createPot({
    foot: 4.8,
    top: 7.2,
    tall: 10,
    body: flat('#7a4fb0'),
    band: flat('#f2b84b'),
    rim: flat('#8f66c4', { side: T.DoubleSide }),
  });

  // every leaf is one bent strip: a thin stem that opens into a blade, folded along its vein
  const ALONG = 26;
  const ACROSS = [-1, -0.72, -0.4, -0.07, 0.07, 0.4, 0.72, 1];
  const pos = [];
  const col = [];
  const idx = [];
  for (let leaf = 0; leaf < 13; leaf++) {
    const turn = leaf * 2.4 + 0.4;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const reach = 8.5 + (leaf % 4) * 2.2;
    const height = 9.5 + ((leaf * 7) % 21) * 0.85;
    const start = pos.length / 3;
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG;
      const r = reach * u ** 0.85;
      const y = 8.5 + height * Math.sin(u * 2.05);
      const blade = clamp((u - 0.36) / 0.64);
      const half = 0.22 + 3.3 * Math.sin(blade ** 0.8 * Math.PI) ** 0.85;
      for (const w of ACROSS) {
        const out = w * half;
        pos.push(cos * r - sin * out, y + Math.abs(w) * half * 0.26, sin * r + cos * out);
        const colour = u < 0.38 ? stalk : Math.abs(w) < 0.1 ? vein : greens[leaf % 3];
        col.push(colour.r, colour.g, colour.b);
      }
      if (i === ALONG) continue;
      const row = start + i * ACROSS.length;
      for (let k = 0; k < ACROSS.length - 1; k++) {
        const here = row + k;
        const next = here + ACROSS.length;
        idx.push(here, next, here + 1, here + 1, next, next + 1);
      }
    }
  }
  const strips = new T.BufferGeometry();
  strips.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  strips.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  strips.setIndex(idx);
  strips.computeVertexNormals();
  const leaves = new T.Mesh(
    strips,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }),
  );
  leaves.castShadow = leaves.receiveShadow = true;
  plant.add(leaves);
  plant.position.set(51, 0, -8);
  return plant;
}
