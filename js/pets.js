import { box, flat, sculpt } from './voxel.js';
import { clamp, ease, follow, mix } from './util.js';

const T = window.THREE;
const cream = '#fff3da', ink = '#2d1930';
const coats = [
  // species, coat, markings, collar, x and z relative to Nimmi, then muzzle and nose for the Labradors
  ['dog', '#ecc98a', '#d3a05c', '#b73560', -24, 3, '#f7e2b8', ink], // yellow Lab
  ['cat', '#afa6be', '#655775', '#704591', -11.5, 10],
  ['cat', '#ffae57', '#c3692d', '#207665', 0, 17],
  ['dog', '#80502f', '#5f3721', '#6f86d6', 12, 9, '#9c6a45', '#2b1512'], // chocolate Lab
  ['cat', '#ead2b9', '#825341', '#b33666', 24, 3],
];

function companion([kind, coat, mark, collar, x, z, muzzle = cream, nose], index, fur) {
  const dog = kind === 'dog';
  const root = new T.Group();
  root.name = kind + '-' + index;
  const shape = fill => sculpt(fill, fur, 1, 1);
  const body = shape(set => {
    box(set, -3, 3, 1, 7, -3, 2, coat);
    box(set, -2, 2, 2, 6, 3, 3, muzzle);
    for (const s of [-1, 1]) {
      box(set, s*4, s*4, 0, 3, -3, 0, mark);
    }
    box(set, -3, 3, 7, 7, -3, 3, collar);
    set(0, 7, 4, '#ffbf36');
  });
  const head = shape(set => {
    box(set, -5, 5, 0, 7, -4, 3, coat);
    for (const s of [-1, 1]) {
      if (dog) {
        // short ears that fold down close to the head
        box(set, Math.min(s*5, s*6), Math.max(s*5, s*6), 3, 7, -1, 2, mark);
        set(s*6, 2, 1, mark);
      } else {
        box(set, s*4-1, s*4+1, 8, 9, 0, 2, coat);
        set(s*5, 10, 1, mark);
        set(s*4, 8, 2, '#ed92a1');
        box(set, s*2, s*2, 6, 7, 3, 3, mark);
      }
      box(set, s*3, s*3, 3, 4, 4, 4, ink);
      set(s*4, 2, 4, '#ea9289');
    }
    box(set, -2, 2, 0, 2, 4, dog ? 6 : 4, muzzle);
    if (dog) {
      box(set, -1, 1, 2, 2, 7, 7, nose);
      set(0, 1, 7, nose);
      set(0, 0, 7, '#ef707f');
    } else {
      set(0, 2, 5, '#a64759');
      set(0, 7, 3, mark);
    }
  });
  head.position.set(0, 8, 1);
  const tail = shape(set => {
    if (dog) {
      box(set, -1, 1, 0, 5, -1, 1, coat); // thick at the base, like an otter's
      box(set, -1, 0, 6, 8, -1, 0, coat);
    } else {
      box(set, -1, 0, 0, 7, -1, 0, coat);
      box(set, -1, 0, 8, 10, -1, 0, mark);
    }
  });
  const side = x < 0 ? -1 : 1;
  tail.position.set(side*3, 2, -3);
  const paws = [-2, 2].map(x => shape(set => box(set, x-1, x+1, 0, 1, 2, 4, muzzle)));
  root.position.set(x, .85, z);
  root.add(body, head, tail, ...paws);
  return {root, body, paws, head, tail, x, z, side, dog, size: dog ? .92 : index === 2 ? .63 : .56};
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

  // The lanes run between the front edge of the desk and Nimmi's shoes.
  const ball = new T.Mesh(new T.IcosahedronGeometry(1.85, 1), flat('#db4668'));
  ball.name = 'fetch-ball';
  ball.castShadow = true;
  scene.add(ball);
  let start, deskAt, desk = 0, play = 0;

  function update(t, dt, where, nimmi, hopAt) {
    start ??= t;
    const presence = ease(clamp((Math.abs(where - 1.5) - 1.04) / .25));
    const working = where > .53 && where < 2.47;
    if (!working) deskAt = undefined;
    else deskAt ??= t;
    const seated = deskAt === undefined ? 0 : t - deskAt;
    // Keep the first greeting, then alternate short games with rests.
    const clock = (t - start) % 20;
    const run = working || (clock > 4 && clock < 15);
    play = clamp(play + (run ? dt : -dt) * .8);
    const chase = ease(play);
    const path = t * 1.28;
    const centre = 24 - 6 * (1 - presence);
    ball.visible = chase > .02;
    ball.scale.setScalar(chase);
    ball.position.set(centre + 22 * Math.sin(path), 2.5 + 3 * Math.abs(Math.sin(path * 4)), 49);

    // A single reversible flight path keeps the cat above the desk edge
    // on both ascent and descent, even when scrolling changes direction.
    const onDesk = working && seated % 15 > .48 && seated % 15 < 11;
    desk = clamp(desk + (onDesk ? dt : -dt) / .76);
    const height = 26.05 * desk + 47 * desk * (1 - desk);
    const approach = ease(clamp((desk - .44) / .56));
    const tapped = t - pickedAt < 2;
    const active = tapped ? picked : Math.floor(t / 4) % pets.length;
    const elapsed = tapped ? t - pickedAt : t % 4;
    const wave = nimmi.pose === 'wave';
    const glance = working && desk > .75 && (seated % 15 < 2.5 || (tapped && picked === 1));
    const focus = glance || (nimmi.pose === 'stand' && elapsed < 1.9);
    attention = mix(attention, focus ? 1 : 0, follow(7, dt));
    turn = mix(turn, glance ? -.66 : (pets[active].root.position.x / 32), follow(8, dt));
    if (attention > .01) nimmi.look(turn * attention, -attention);

    pets.forEach(({root, body, head, tail, paws, x, z, side, dog, size}, i) => {
      const phase = t * 2 + i * 1.7;
      const reply = i === active ? Math.sin(Math.PI * clamp(elapsed / 1.6)) : 0;
      const since = t - hopAt - .1 - i * .07;
      const u = clamp((since < .55 ? since : i === active ? elapsed - .18 : 1) / .48);
      const lift = 4 * u * (1-u);
      const oldX = root.position.x, oldZ = root.position.z;
      let px = x, pz = z, py = .85;
      if (dog) {
        const lag = i === 0 ? .48 : 1.08;
        px = mix(x, centre - stand[0] + 21 * Math.sin(path - lag), chase);
        pz = mix(z, (i === 0 ? -16 : -6.5) + Math.cos(path - lag), chase);
      } else if (i === 1) {
        px = mix(x - 6 * chase, -12 - stand[0], Math.max(1 - presence, desk));
        pz = mix(z, mix(50, 34, approach) - stand[2], Math.max(1 - presence, desk));
        py += height;
      } else {
        px += chase * (i === 2 ? 10 * Math.sin(t * .72) : -6 + 5 * Math.cos(t * .85));
        pz += chase * (i === 2 ? -2 : 6 + 2 * Math.sin(t));
      }
      const dx = px - oldX, dz = pz - oldZ;
      const speed = Math.hypot(dx, dz);
      const gait = clamp(speed / Math.max(.001, dt * 10)) * (i === 1 ? 1 - desk : 1);
      const stride = Math.sin(t * (dog ? 14 : 9) + i) * gait;
      const yaw = speed > .002 ? Math.atan2(dx, dz) : i === 1 && desk > .9 ? .53 : -x * .011;
      const delta = yaw - root.rotation.y;
      root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * follow(11, dt);
      root.position.set(px, py + Math.abs(stride) * .95 + lift * (dog ? 4 : 5) * presence, pz);
      root.scale.setScalar(size);
      body.rotation.x = .1 * stride;
      paws[0].position.z = stride * 1.9;
      paws[1].position.z = -stride * 1.9;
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
