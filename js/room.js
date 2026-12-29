/* Her consulting room in the morning: desk, window, remedy shelf and an eye chart. */
import { bake, box, flat, rnd, sculpt, slab } from './voxel.js';
import { createBook, createChair, createMug, createPlant, thrown } from './props.js';

const T = window.THREE;
const blocks = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const WALL_Z = -60;

function picture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function createDesk() {
  const desk = new T.Group();
  const top = sculpt(
    (set) => box(set, -21, 21, 0, 0, 0, 13, (x, y, z) => (rnd(x >> 2, 0, z) > 0.5 ? '#e2b27e' : '#d9a66f')),
    blocks,
    2,
  );
  top.position.set(0, 25.6, 13);
  const paint = flat('#f7f0ff');
  desk.add(top, ...[-39, 39].map((x) => slab(3, 25, 24, paint, x, 12.4, 26)));
  desk.add(slab(74, 13, 1.4, paint, 0, 17.5, 16));

  // her laptop, seen from behind
  const laptop = new T.Group();
  const shell = flat('#efe7fa', { roughness: 0.4 });
  const lid = new T.Group();
  lid.add(slab(21, 13, 0.8, shell, 0, 6.5, 0));
  for (const [w, h] of [[4.4, 1.4], [1.4, 4.4]]) lid.add(slab(w, h, 0.3, flat('#7a4fb0'), 0, 6.8, 0.5)); // a cross
  lid.position.z = 5.4;
  lid.rotation.x = 0.32;
  laptop.add(slab(21, 0.9, 12, shell, 0, 0.45, 0), lid);
  laptop.position.set(0, 26.6, 21);
  desk.add(laptop);

  const mug = createMug();
  mug.position.set(-22, 26.6, 24);
  desk.add(mug);
  return desk;
}

function createWindow() {
  const g = new T.Group();
  const sky = picture(8, 256, (c) => {
    const fade = c.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, '#a9c8f5');
    fade.addColorStop(0.55, '#f4d7ea');
    fade.addColorStop(1, '#ffe0ac');
    c.fillStyle = fade;
    c.fillRect(0, 0, 8, 256);
  });
  const view = new T.Mesh(new T.PlaneGeometry(74, 54), new T.MeshBasicMaterial({ map: sky, toneMapped: false }));
  view.position.set(0, 0, 0.3);
  const sun = new T.Mesh(new T.CircleGeometry(6, 40), new T.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false }));
  sun.position.set(14, -4, 0.5);
  const town = sculpt(
    (set) => {
      for (let i = -18; i <= 18; i++) {
        const tall = 2 + Math.floor(rnd(i >> 2, 4, 1) * 8);
        for (let y = 0; y < tall; y++) set(i, y, 0, rnd(i, y, 7) > 0.85 ? '#fff0c4' : '#b79bd6');
      }
    },
    new T.MeshBasicMaterial({ vertexColors: true }),
    2,
    0,
  );
  town.castShadow = town.receiveShadow = false;
  town.scale.z = 0.1;
  town.position.set(0, -26, 0.8);
  const paint = flat('#fdfaff');
  g.add(view, sun, town);
  for (const [w, h, x, y] of [[80, 3, 0, 27], [84, 3.4, 0, -27], [3, 54, -38, 0], [3, 54, 38, 0], [2, 54, 0, 0]])
    g.add(slab(w, h, 4, paint, x, y, 1.5));
  g.position.set(50, 68, WALL_Z);
  return g;
}

/** Books and rows of amber remedy bottles. */
function createShelf() {
  const g = new T.Group();
  const wood = flat('#d9a66f');
  const glass = flat('#a8621f', { roughness: 0.2 });
  const cap = flat('#fffaf0');
  const label = flat('#fff3d6');
  for (const y of [0, 24]) g.add(slab(56, 1.8, 11, wood, 0, y, 0));
  const bottle = (x, y, k) => {
    const b = new T.Group();
    b.add(
      thrown([[0, 0], [2, 0], [2.2, 0.4], [2.2, 6], [1.9, 6.8], [1, 7.4], [1, 8.2], [0, 8.2]], glass),
      thrown([[2.24, 1.8], [2.26, 1.9], [2.26, 4.6], [2.24, 4.7]], label),
      thrown([[1.3, 7.9], [1.3, 9.6], [0, 9.7]], cap),
    );
    b.scale.setScalar(k);
    b.position.set(x, y, 0.6);
    g.add(b);
  };
  for (let i = 0; i < 9; i++) bottle(-23.5 + i * 5.8, 24.9, 0.95 + rnd(i, 3, 1) * 0.35);
  for (let i = 0; i < 4; i++) bottle(4 + i * 6, 0.9, 1.25);
  let x = -25;
  [
    [7, 22, '#6b4596', '#f2d9a0'],
    [5, 19, '#fff0d8', '#7a4fb0'],
    [6, 24, '#2f8a5f', '#e9d9a8'],
    [5, 18, '#e9a63a', '#6b4596'],
    [7, 21, '#9c7bd0', '#fff6e6'],
    [5, 23, '#4b2c70', '#f2b84b'],
  ].forEach(([wide, tall, cover, band]) => {
    const book = createBook({ wide, tall, cover, band, mark: 5 });
    book.position.set(x, 0.9, -3.4);
    g.add(book);
    x += wide * 0.62 + 0.15;
  });
  g.position.set(-92, 58, WALL_Z + 6);
  return g;
}

/** An eye chart that spells her name. */
function createChart() {
  const map = picture(420, 600, (c, w, h) => {
    c.fillStyle = '#fffdf8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b1540';
    c.textAlign = 'center';
    let y = 150;
    for (const [row, size] of [['N', 170], ['I M', 120], ['M I P', 88], ['A W A R', 64], ['N I M M I', 42], ['P A W A R', 28]]) {
      c.font = `700 ${size}px Supreme, sans-serif`;
      c.fillText(row, w / 2, y);
      y += size * 0.52 + 38;
    }
    c.fillStyle = '#e9a63a';
    c.fillRect(60, 395, w - 120, 5);
  });
  const g = new T.Group();
  const sheet = new T.Mesh(new T.PlaneGeometry(25, 35.7), new T.MeshStandardMaterial({ map, roughness: 0.9 }));
  sheet.position.z = 1;
  g.add(slab(27, 37.7, 1.4, flat('#7a4fb0'), 0, 0, 0), sheet);
  g.position.set(-14, 72, WALL_Z + 1);
  return g;
}

function createRug() {
  const rug = sculpt(
    (set) =>
      box(set, -17, 17, 0, 0, -6, 6, (x, y, z) => {
        if (Math.abs(x) === 17 && z % 2) return null; // the fringe
        const band = Math.abs(z);
        return band === 4 ? '#fff0cf' : band === 2 ? '#e9a63a' : '#8f66c4';
      }),
    blocks,
    2.4,
  );
  rug.scale.y = 0.2;
  rug.position.set(16, 0.3, 58);
  rug.castShadow = false;
  return rug;
}

export function createRoom(scene) {
  const floor = new T.Mesh(new T.PlaneGeometry(900, 500), flat('#c9aee6', { roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  const wall = new T.Mesh(new T.PlaneGeometry(900, 400), flat('#dccbf2', { roughness: 0.95 }));
  wall.position.set(0, 200, WALL_Z);
  floor.receiveShadow = wall.receiveShadow = true;
  const skirting = slab(900, 7, 2, flat('#fdfaff'), 0, 3.5, WALL_Z + 1);

  const plant = createPlant();
  plant.position.set(62, 0, -20);
  plant.scale.setScalar(1.25);
  const chair = createChair();
  chair.position.set(0, 0, 3);
  const things = new T.Group();
  things.add(createDesk(), createWindow(), createShelf(), createChart(), createRug(), plant, chair, skirting);
  scene.add(floor, wall, bake(things));

  const sun = new T.DirectionalLight('#fff1dd', 2.3);
  sun.position.set(70, 120, 130);
  sun.target.position.set(0, 30, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 90, bottom: -80, near: 20, far: 360 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target, new T.HemisphereLight('#ffffff', '#d9cdea', 1.75));
  return { sun };
}
