/* Nimmi, in blocks: long side-parted hair with brown ends, gold hoops, a white coat, black boots. */
import { box, flat, rnd, sculpt, slab } from './voxel.js';
import { ring } from './props.js';
import { addEyes, cloth, createPerson, hair, mouths, skin, U } from './person.js';

const T = window.THREE;
const C = {
  skin: '#d59f7c',
  skinLit: '#e6b592',
  skinDeep: '#c78f6c',
  blush: '#e39483',
  coat: '#fbf8ff',
  coatDeep: '#ddd2ec',
  top: '#8f66c4',
  trousers: '#4b2c70',
  lips: '#b8344a',
};
const pick = (list, x, y, z) => list[Math.floor(rnd(x, y, z) * list.length)];

function hairdo() {
  const tone = (x, y, z) =>
    pick(y < -1 ? ['#5a3527', '#6b4030', '#4c2c22'] : y < 2 ? ['#3a2420', '#462b24'] : ['#20161a', '#281c20', '#312327'], x, y >> 2, z >> 1);
  return sculpt(
    (set) => {
      // the crown
      for (let x = -6; x <= 6; x++)
        for (let z = -6; z <= 5; z++) {
          if (Math.abs(x) === 6 && (z === -6 || z === 5)) continue;
          const edge = Math.max(Math.abs(x), Math.abs(z));
          for (let y = 11; y <= (edge > 5 ? 11 : edge > 3 ? 12 : 13); y++) set(x, y, z, tone(x, y, z));
        }
      // the back and sides, falling past the shoulders
      box(set, -6, 6, -5, 11, -6, -6, tone);
      for (const s of [-1, 1]) {
        for (let z = -6; z <= 5; z++) {
          const end = z <= -2 ? -5 : z >= 3 ? -4 : 1;
          for (let y = end; y <= (z === 5 || z === -6 ? 10 : 11); y++) set(s * 7, y, z, tone(s * y, y, z));
        }
        for (let y = -4; y <= 10; y++) set(s * 6, y, 6, tone(s, y, 6));
      }
      // a side parting: the fringe sweeps across from the left
      const fringe = [6, 8, 9, 9, 10, 10, 10, 11, 11, 12, 11, 9, 7];
      fringe.forEach((from, i) => box(set, i - 6, i - 6, from, 11, 6, 6, tone));
    },
    hair,
    U,
  );
}

function head() {
  const g = new T.Group(); // y = 0 is the chin
  g.add(
    sculpt(
      (set) => {
        box(set, -6, 6, 0, 10, -5, 5, (x, y, z) => {
          const side = Math.abs(x) === 6;
          if (side && Math.abs(z) === 5) return null;
          if (y === 0 && (side || Math.abs(z) === 5)) return null;
          return y === 0 ? C.skinDeep : C.skinLit;
        });
        set(0, 4, 6, '#d39a72');
      },
      skin,
      U,
    ),
    hairdo(),
  );
  const glow = new T.MeshBasicMaterial({ color: C.blush, transparent: true, opacity: 0.5, depthWrite: false });
  for (const s of [-1, 1]) {
    const cheek = new T.Mesh(new T.CircleGeometry(U * 1.25, 32), glow);
    cheek.scale.y = 0.68;
    cheek.position.set(s * 4.1 * U, 3.3 * U, 5.55 * U);
    g.add(cheek);
  }
  const eyes = addEyes(g);
  const ink = flat('#17100f');
  for (const s of [-1, 1]) {
    eyes[s < 0 ? 0 : 1].add(slab(U * 0.7, 0.5, 0.4, ink, s * U * 0.65, U * 0.95, 0)); // lashes
    const brow = slab(U * 1.9, 0.85, 0.4, flat('#2a1d1f'), s * 2.9 * U, 7.75 * U, 5.62 * U);
    brow.rotation.z = s * 0.05;
    const tail = slab(U * 0.9, 0.7, 0.4, flat('#2a1d1f'), s * 4.1 * U, 7.65 * U, 5.62 * U);
    tail.rotation.z = -s * 0.35;
    const hoop = ring(1.7, 0.32, flat('#f2b84b', { roughness: 0.3 }));
    hoop.position.set(s * 6.5 * U, 0.6 * U, 6.75 * U);
    g.add(brow, tail, hoop);
  }
  const { mouth, smile } = mouths(C.lips);
  // a rounder grin than the shared one
  const half = (radius, colour, z) => {
    const m = new T.Mesh(new T.CircleGeometry(radius, 32, Math.PI, Math.PI), flat(colour));
    m.scale.y = 0.72;
    m.position.set(0, 2.5 * U, 5.55 * U + z);
    return m;
  };
  // and a softer closed smile
  const curve = new T.Mesh(new T.TorusGeometry(U * 1.7, 0.42, 10, 32, Math.PI * 0.6), flat(C.lips));
  curve.rotation.z = Math.PI * 1.2;
  curve.scale.y = 0.8;
  curve.position.set(0, 3.1 * U, 5.55 * U);
  mouth.clear();
  mouth.add(curve);
  smile.clear();
  smile.add(half(U * 1.75, C.lips, 0), half(U * 1.42, '#6b1f2a', 0.06), slab(U * 2.5, U * 0.36, 0.1, flat('#fffaf4'), 0, 2.26 * U, 5.55 * U + 0.1));
  g.add(mouth, smile);
  return { g, eyes, mouth, smile };
}

/** Tubes from the back of the neck to the chest, joining at the round end piece. */
function stethoscope() {
  const g = new T.Group();
  const rubber = flat('#3d2360', { roughness: 0.4 });
  const steel = flat('#c9cdd8', { roughness: 0.3, metalness: 0.3 });
  const tube = (points) => {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p.map((v) => v * U))));
    const mesh = new T.Mesh(new T.TubeGeometry(path, 40, 0.62, 10), rubber);
    mesh.castShadow = true;
    return mesh;
  };
  const join = [0, 2.9, 3.1];
  for (const s of [-1, 1])
    g.add(tube([[s * 1.2, 7, -2.6], [s * 2.7, 7, -0.6], [s * 2.6, 6.2, 2.8], [s * 1.4, 4.2, 3.1], join]));
  g.add(tube([join, [0.4, 1.9, 3.15], [1.4, 1.2, 3.15]]));
  const end = new T.Mesh(new T.CylinderGeometry(1.75, 1.75, 0.9, 28), steel);
  end.rotation.x = Math.PI / 2;
  end.position.set(1.7 * U, 0.9 * U, 3.1 * U);
  end.castShadow = true;
  g.add(end);
  return g;
}

function torso() {
  const g = new T.Group();
  g.add(
    sculpt(
      (set) => {
        box(set, -3, 3, 0, 6, -2, 2, (x, y, z) => {
          if (z === 2 && Math.abs(x) <= (y > 4 ? 1 : 0)) return C.top;
          if (z === 2 && Math.abs(x) === (y > 4 ? 2 : 1)) return C.coatDeep;
          return C.coat;
        });
        box(set, -1, 1, 7, 7, -1, 1, C.skin);
      },
      cloth,
      U,
    ),
    slab(U * 0.4, U * 1.3, 0.5, flat('#7a4fb0'), -2.4 * U, 3.9 * U, 2.7 * U), // a pen in the pocket
    stethoscope(),
  );
  return g;
}

/** The tails of the coat: open at the front so her knees have room. */
const tails = () =>
  sculpt(
    (set) =>
      box(set, -4, 4, -4, -1, -3, 3, (x, y, z) => {
        if (Math.abs(x) === 4 && Math.abs(z) === 3) return null;
        if (y === -1 && (Math.abs(x) === 4 || Math.abs(z) === 3)) return null;
        if (z > 0 && Math.abs(x) < 3) return y === -1 ? C.top : null;
        return y === -4 ? C.coatDeep : C.coat;
      }),
    cloth,
    U,
  );

const arm = (s) =>
  sculpt(
    (set) => {
      box(set, -1, 1, -5, 1, -1, 1, (x, y) => (y === 1 && x === s ? null : y === -5 ? C.coatDeep : C.coat));
      box(set, -1, 1, -7, -6, -1, 1, C.skinLit);
    },
    cloth,
    U * 0.92,
  );

const leg = () =>
  sculpt(
    (set) => {
      box(set, -1, 1, -4, 0, -1, 1, C.trousers);
      box(set, -1, 1, -5, -5, -1, 2, '#1d1722');
      box(set, -1, 1, -4, -4, -1, 1, '#1d1722');
    },
    cloth,
    U,
  );

export const createNimmi = () => createPerson({ head: head(), torso: torso(), arm, leg, skirt: tails() }, 0.8);
