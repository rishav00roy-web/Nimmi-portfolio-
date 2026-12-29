/* Modelling tools: draw with cubes, get one mesh out. The heavy maths is Rust (see rust/), compiled to wasm/shapes.wasm. */
const T = window.THREE;

const { instance } = await WebAssembly.instantiateStreaming(fetch(new URL('../wasm/shapes.wasm', import.meta.url)));
const shapes = instance.exports;

/** A steady random number from 0 to 1 for each spot. `speckle` in rust/src/mesh.rs is the same. */
export const rnd = (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
/** Picks a colour for a cube, the same one every time. */
export const pick = (list, x, y, z) => list[Math.floor(rnd(x, y, z) * list.length)];

let fine = true;
/** Keep plain cubes, for machines that draw without a graphics chip. Call before building anything. */
export const keepBlocky = () => (fine = false);

/**
 * Cubes in, one soft shape out. `fill` is given a function that sets the colour at x, y, z; no colour removes the cube.
 * `soft` is how often the corners are relaxed: 0 keeps hard cubes, 4 rounds the edges like a vinyl toy,
 * 10 and up turns stair-steps into curves.
 */
export function sculpt(fill, material, size = 1, soft = material.userData.soft ?? 4) {
  const cells = [];
  const colours = new Map(); // each colour and its place in the palette
  fill((x, y, z, c) => {
    if (c && !colours.has(c)) colours.set(c, colours.size);
    cells.push(x, y, z, c ? colours.get(c) : -1);
  });
  const palette = [...colours.keys()].flatMap((c) => new T.Color(c).toArray());
  // wasm memory can move when it grows, so each view is made right after its address is known
  const view = (Kind, address, length) => new Kind(shapes.memory.buffer, address, length);
  const cellsAt = shapes.cells(cells.length / 4);
  view(Int32Array, cellsAt, cells.length).set(cells);
  const paletteAt = shapes.palette(colours.size);
  view(Float64Array, paletteAt, palette.length).set(palette);

  const faces = shapes.sculpt(size, fine ? soft : 0);
  const corners = faces * 4;
  const triples = (address) => view(Float32Array, address, corners * 3).slice();
  const Index = corners > 65535 ? Uint32Array : Uint16Array;
  const mesh = new T.Mesh(
    shape(
      triples(shapes.positions()),
      triples(shapes.normals()),
      triples(shapes.colours()),
      Index.from(view(Uint32Array, shapes.triangles(), faces * 6)),
    ),
    material,
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A geometry from finished lists of numbers. */
function shape(positions, normals, colours, triangles) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(positions, 3));
  g.setAttribute('normal', new T.BufferAttribute(normals, 3));
  g.setAttribute('color', new T.BufferAttribute(colours, 3));
  g.setIndex(new T.BufferAttribute(triangles, 1));
  return g;
}

export const box = (set, x0, x1, y0, y1, z0, z1, c) => {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
};

export const flat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
/** A box with soft edges. `round` is the radius, `steps` how many cuts each edge gets. */
function softBox(w, h, d, round = Math.min(w, h, d) * 0.22, steps = 1) {
  if (!fine) return new T.BoxGeometry(w, h, d);
  const cuts = steps * 2 + 1;
  const g = new T.BoxGeometry(1, 1, 1, cuts, cuts, cuts);
  const { position, normal } = g.attributes;
  const inner = [w / 2 - round, h / 2 - round, d / 2 - round];
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i);
    const side = n.toArray().map(Math.sign);
    n.fromArray(n.toArray().map((v, a) => v - (side[a] * 0.5) / cuts)).normalize();
    position.setXYZ(i, ...n.toArray().map((v, a) => side[a] * inner[a] + v * round));
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
export const slab = (w, h, d, m, x, y, z) => {
  const b = new T.Mesh(softBox(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = true;
  return b;
};

/**
 * Everything in `group` that never moves becomes one mesh, colours baked into its corners.
 * A hundred small draws turn into one. Pictures (materials with a map) are left alone.
 */
export function bake(group) {
  group.updateMatrixWorld(true);
  const parts = [];
  group.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.map) parts.push(o);
  });
  const count = (list) => parts.reduce((sum, o) => sum + list(o.geometry).count, 0);
  const order = (g) => g.index ?? g.attributes.position;
  const corners = count((g) => g.attributes.position);
  const positions = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const colours = new Float32Array(corners * 3);
  const triangles = new Uint32Array(count(order));
  let corner = 0;
  let next = 0;
  for (const o of parts) {
    const { material } = o;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const { position, normal, color } = g.attributes;
    positions.set(position.array, corner * 3);
    normals.set(normal.array, corner * 3);
    if (material.vertexColors) colours.set(color.array, corner * 3);
    else for (let i = 0; i < position.count; i++) material.color.toArray(colours, (corner + i) * 3);
    for (let i = 0; i < order(g).count; i++) triangles[next++] = corner + (g.index ? g.index.array[i] : i);
    corner += position.count;
    o.removeFromParent();
  }
  const mesh = new T.Mesh(
    shape(positions, normals, colours, triangles),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
