import { box, flat, sculpt } from './voxel.js';
import { clamp, ease, follow, mix } from './util.js';

const T = window.THREE;
const cream = '#fff3da', ink = '#2d1930';
const coats = [
  // species, coat, markings, collar, x and z relative to Nimmi
  ['dog', '#efb961', '#b86b32', '#b73560', -24, 3],
  ['cat', '#afa6be', '#655775', '#704591', -11.5, 10],
  ['cat', '#ffae57', '#c3692d', '#207665', 0, 17],
  ['dog', '#d89a6c', '#6a392a', '#5363ab', 12, 9],
  ['cat', '#ead2b9', '#825341', '#b33666', 24, 3],
];

function companion([kind, coat, mark, collar, x, z], index, fur) {
  const dog = kind === 'dog';
  const root = new T.Group();
  root.name = kind + '-' + index;
  const shape = fill => sculpt(fill, fur, 1, 1);
  const body = shape(set => {
    box(set, -3, 3, 1, 7, -3, 2, coat);
    box(set, -2, 2, 2, 6, 3, 3, cream);
    for (const s of [-1, 1]) {
      box(set, s*2-1, s*2+1, 0, 1, 2, 4, cream);
      box(set, s*4, s*4, 0, 3, -3, 0, mark);
    }
    box(set, -3, 3, 7, 7, -3, 3, collar);
    set(0, 7, 4, '#ffbf36');
  });
  const head = shape(set => {
    box(set, -5, 5, 0, 7, -4, 3, coat);
    for (const s of [-1, 1]) {
      if (dog) {
        box(set, s*5-1, s*5+1, 2, 7, -2, 3, mark);
        box(set, s*6-1, s*6+1, 0, 5, 0, 2, mark);
      } else {
        box(set, s*4-1, s*4+1, 8, 9, 0, 2, coat);
        set(s*5, 10, 1, mark);
        set(s*4, 8, 2, '#ed92a1');
        box(set, s*2, s*2, 6, 7, 3, 3, mark);
      }
      box(set, s*3, s*3, 3, 4, 4, 4, ink);
      set(s*4, 2, 4, '#ea9289');
    }
    box(set, -2, 2, 0, 2, 4, dog ? 5 : 4, cream);
    if (dog) {
      box(set, -1, 1, 2, 2, 6, 6, ink);
      set(0, 1, 6, ink);
      set(0, 0, 6, '#ef707f');
    } else {
      set(0, 2, 5, '#a64759');
      set(0, 7, 3, mark);
    }
  });
  head.position.set(0, 8, 1);
  const tail = shape(set => {
    box(set, -1, 0, 0, 7, -1, 0, coat);
    box(set, -1, 0, 8, 10, -1, 0, dog ? cream : mark);
  });
  const side = x < 0 ? -1 : 1;
  tail.position.set(side*3, 2, -3);
  root.add(body, head, tail);
  return {root, head, tail, x, z, side, dog, size: dog ? .86 : index === 2 ? .63 : .56};
}

// Only gather around her when she is standing in front of the desk.
export function createPets(scene, stand) {
  const fur = flat('#ffffff', { vertexColors: true });
  const pets = coats.map((coat, i) => companion(coat, i, fur));
  const group = new T.Group();
  group.name = 'companions';
  group.position.set(...stand);
  group.add(...pets.map(p => p.root));
  scene.add(group);
  const point = new T.Vector3();
  let picked = -1, pickedAt = -10, attention = 0, turn = 0;

  function tap(x, y, cam, t) {
    if (!group.visible) return false;
    let closest = .065, hit = -1;
    pets.forEach(({head}, i) => {
      point.set(0, 3, 0).applyMatrix4(head.matrixWorld).project(cam);
      const d = Math.hypot((x - point.x) * cam.aspect, y - point.y);
      if (point.z < 1 && d < closest) { closest = d; hit = i; }
    });
    if (hit < 0) return false;
    picked = hit;
    pickedAt = t;
    return true;
  }

  function update(t, dt, where, nimmi, hopAt) {
    const presence = ease(clamp((Math.abs(where - 1.5) - 1.04) / .25));
    group.visible = presence > .01;
    if (!group.visible) { attention = 0; return 0; }
    const tapped = t - pickedAt < 2;
    const active = tapped ? picked : Math.floor(t / 4) % pets.length;
    const elapsed = tapped ? t - pickedAt : t % 4;
    const wave = nimmi.pose === 'wave';
    const focus = nimmi.pose === 'stand' && elapsed < 1.9;
    attention = mix(attention, focus ? 1 : 0, follow(7, dt));
    turn = mix(turn, pets[active].x / 32, follow(8, dt));
    if (attention > .01) nimmi.look(turn * attention, -attention);
    pets.forEach(({root, head, tail, x, z, side, dog, size}, i) => {
      const phase = t * 2 + i * 1.7;
      const reply = i === active ? Math.sin(Math.PI * clamp(elapsed / 1.6)) : 0;
      // A short staggered jump in response to her hop, or a single greeting.
      const since = t - hopAt - .1 - i * .07;
      const u = clamp((since < .55 ? since : i === active ? elapsed - .18 : 1) / .48);
      const lift = 4 * u * (1-u);
      root.position.set(x, .85 + lift * (dog ? 4 : 5), z);
      root.scale.setScalar(size * presence);
      root.rotation.y = -x * .011;
      head.rotation.set(-.09 - .38 * reply - .05 * Math.sin(phase), -x * .019 * reply,
        .05 * Math.sin(phase) + side * reply * (dog ? .18 : .32));
      tail.rotation.z = -side * (.87 + (dog ? .48 : .24) * Math.sin(phase * (dog ? 4 : 1.3) + 2 * reply));
      tail.rotation.x = -.25 - .24 * reply;
      if (wave) head.rotation.x -= .13 * (1 + Math.sin(t * 8 + i));
    });
    return presence;
  }
  return { tap, update };
}
