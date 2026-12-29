/* The skeleton: a big head, a small body, and the poses it can take. nimmi.js dresses it. */
import { flat, slab } from './voxel.js';
import { clamp, mix } from './util.js';

const T = window.THREE;
/* One cube = U units. Few cubes, so every one has to matter. */
export const U = 1.8;
const matte = (roughness) => new T.MeshStandardMaterial({ vertexColors: true, roughness });
export const cloth = matte(0.85);
export const skin = matte(0.7);
export const hair = matte(0.8);
// people are rounder than furniture
for (const material of [cloth, skin, hair]) material.userData.soft = 16;

/** Dark eyes with a glint. They are returned so they can blink and look about. */
export function addEyes(g) {
  const eyes = [],
    ink = flat('#17100f', { roughness: 0.25 }),
    dot = new T.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [-1, 1]) {
    const e = new T.Group();
    e.position.set(s * 3 * U, 5.5 * U, 5.5 * U + 0.12);
    const iris = new T.Mesh(new T.SphereGeometry(1, 24, 16), ink);
    iris.scale.set(U * 0.56, U * 1.02, 0.34);
    e.add(iris);
    const d = slab(0.62, 0.62, 0.1, dot, 0.42, 0.95, 0.24);
    d.castShadow = false;
    e.add(d);
    g.add(e);
    eyes.push(e);
  }
  return eyes;
}

/* ---------- poses: [x, y, z] turns for each joint, y0 is hip height ---------- */
const SEAT = 23;
const FEET = 6.1 * U;
const STAND = {
  y0: FEET,
  spine: [0, 0, 0],
  head: [0, 0, 0],
  armR: [0.03, 0, -0.12],
  armL: [-0.03, 0, 0.12],
  legR: [0, 0, 0],
  legL: [0, 0, 0],
};
const SIT = { ...STAND, y0: SEAT, legR: [-1.5, 0.1, 0], legL: [-1.5, -0.1, 0] };
const POSES = {
  type: { ...SIT, spine: [0.06, 0, 0], head: [0.04, 0, 0], armR: [-1.22, 0, 0.16], armL: [-1.22, 0, -0.16] },
  cheer: { ...SIT, spine: [-0.04, 0, 0], head: [-0.08, 0, 0.06], armR: [-0.4, 0, -2.3], armL: [-0.4, 0, 2.3] },
  doubt: { ...SIT, head: [0.04, 0, 0.1], armR: [-1.12, 0, 0.2], armL: [-1.12, 0, -0.2] },
  listen: { ...SIT, head: [0, 0, 0.03], armR: [-1.12, 0, 0.2], armL: [-1.12, 0, -0.2] },
  stand: STAND,
  wave: { ...STAND, spine: [0, 0, 0.04], head: [-0.03, 0, 0.09], armR: [0.55, 0, -2.25], armL: [0, 0, 0.16] },
  jump: {
    ...STAND,
    y0: FEET + 1,
    spine: [0.08, 0, 0],
    head: [-0.08, 0, 0],
    armR: [-0.4, 0, -1.9],
    armL: [-0.4, 0, 1.9],
    legR: [-0.75, 0, 0],
    legL: [0.45, 0, 0],
  },
};
const HAPPY = new Set(['wave', 'jump', 'cheer']);
const JOINTS = Object.keys(STAND).filter((name) => name !== 'y0');

/**
 * Puts a person together. `parts` holds { head, torso, skirt, arm(side), leg() }.
 * `beat` shifts the timing of the small movements.
 */
export function createPerson(parts, beat = 0) {
  const root = new T.Group();
  root.rotation.order = 'YXZ'; // turn first, then tip over
  const body = new T.Group(); // squashes from the feet up when she lands
  const hips = new T.Group();
  const spine = new T.Group();
  const neck = new T.Group();
  const face = parts.head;
  root.add(body);
  body.add(hips);
  hips.add(spine);
  spine.add(parts.torso, neck);
  hips.add(parts.skirt);
  neck.position.y = 6.5 * U;
  neck.add(face.g);
  face.g.position.y = U * 0.5;

  const joints = { spine, head: neck };
  for (const [side, s] of [
    ['R', -1],
    ['L', 1],
  ]) {
    const shoulder = new T.Group();
    shoulder.position.set(s * 5.05 * U, 5 * U, 0);
    shoulder.add(parts.arm(s));
    spine.add(shoulder);
    const hip = new T.Group();
    hip.position.set(s * 1.75 * U, -0.6 * U, 0);
    hip.add(parts.leg());
    hips.add(hip);
    joints[`arm${side}`] = shoulder;
    joints[`leg${side}`] = hip;
  }

  let pose = 'type';
  let hipHeight = SEAT;
  let squash = 0;
  let blinkAt = 2 + beat;
  const now = Object.fromEntries(JOINTS.map((j) => [j, [...POSES.type[j]]]));
  const gaze = { x: 0, y: 0, tx: 0, ty: 0 };

  /** The small movements on top of a pose. */
  function life(t) {
    const extra = Object.fromEntries(JOINTS.map((j) => [j, [0, 0, 0]]));
    if (pose === 'type') {
      // bursts of typing with short pauses, like a person
      const busy = Math.sin(t * 0.9) + Math.sin(t * 0.37) > -0.7 ? 1 : 0;
      extra.armR = [Math.max(0, Math.sin(t * 17)) * -0.09 * busy, Math.sin(t * 2.3) * 0.07, 0];
      extra.armL = [Math.max(0, Math.sin(t * 14 + 1.7)) * -0.09 * busy, Math.sin(t * 1.9 + 1) * 0.07, 0];
      extra.head = [Math.sin(t * 1.1) * 0.02, Math.sin(t * 0.6) * 0.05, 0];
      return extra;
    }
    if (pose === 'wave') {
      extra.armR[2] = Math.sin(t * 8) * 0.34;
      extra.head[2] = Math.sin(t * 2) * 0.03;
    } else if (pose === 'cheer') {
      extra.armR[2] = Math.sin(t * 11) * 0.18;
      extra.armL[2] = -extra.armR[2];
    } else if (pose === 'doubt') {
      extra.head[1] = Math.sin(t * 8) * 0.2; // a small "not that one"
    } else if (pose === 'listen') {
      extra.head = [Math.sin(t * 0.8) * 0.02, Math.sin(t * 0.5) * 0.06, 0];
    }
    return extra;
  }

  return {
    root,
    get pose() {
      return pose;
    },
    set pose(name) {
      pose = name;
    },
    land() {
      squash = 1;
    },
    /** -1 to 1 each way. */
    look(x, y) {
      gaze.tx = clamp(x, -1, 1);
      gaze.ty = clamp(y, -1, 1);
    },
    update(seconds, dt) {
      const t = seconds + beat;
      const target = POSES[pose];
      const k = 1 - Math.exp(-dt * 9);
      for (const j of JOINTS) now[j] = now[j].map((v, i) => mix(v, target[j][i], k));
      hipHeight = mix(hipHeight, target.y0, k);
      squash *= 1 - k;

      const extra = life(t);
      for (const j of JOINTS) joints[j].rotation.set(...now[j].map((v, i) => v + extra[j][i]));
      hips.position.y = hipHeight;
      const breath = 1 + Math.sin(t * 2.1) * 0.008 - squash * 0.22;
      body.scale.set(2 - breath, breath, 2 - breath);

      const g = 1 - Math.exp(-dt * 7);
      gaze.x = mix(gaze.x, gaze.tx, g);
      gaze.y = mix(gaze.y, gaze.ty, g);
      neck.rotation.y += gaze.x * 0.75;
      neck.rotation.x -= gaze.y * 0.22;

      if (t > blinkAt + 0.13) blinkAt = t + 1.6 + Math.random() * 3.2;
      const blinking = t > blinkAt;
      face.eyes.forEach((eye, i) => {
        eye.scale.y = blinking ? 0.16 : 1;
        eye.position.x = (i ? 3 : -3) * U + gaze.x * 0.5;
        eye.position.y = 5.5 * U + gaze.y * 0.3;
      });
      face.smile.visible = HAPPY.has(pose);
      face.mouth.visible = !face.smile.visible;
    },
  };
}
