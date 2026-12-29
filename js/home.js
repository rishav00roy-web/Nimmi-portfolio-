/* Turns the scroll position into camera and acting. She starts in front of the desk,
   hops into her chair for the work, and hops back out to say goodbye. */
import { $, $$, clamp, ease, easePointer, follow, mix, pointer, span, still } from './util.js';
import { createStage, goFlat, loop } from './stage.js';
import { createRoom } from './room.js';
import { createNimmi } from './nimmi.js';
import { createPets } from './pets.js';
import { createJobs } from './jobs.js';

const T = window.THREE;
const root = document.documentElement;

/** Where the camera stands for each section. sx pushes the picture right on wide screens, sy up on phones. */
const VIEWS = [
  { from: [34, 46, 196], at: [10, 33, 10], fov: 35, sx: 0.17, sy: 0.26, pull: 1.5 },
  { from: [26, 58, 128], at: [11, 42, 12], fov: 32, sx: 0.2, sy: 0.24, pull: 1.62 },
  { from: [-22, 52, 112], at: [0, 45, 4], fov: 30, sx: 0.24, sy: 0.26, pull: 1.75 },
  { from: [34, 46, 196], at: [10, 33, 10], fov: 35, sx: 0.17, sy: 0.26, pull: 1.55 },
];
// The About section shows the rug and the desk together on wide screens.
const ROOM_VIEW = { from: [12, 55, 205], at: [14, 25, 4], fov: 33, sx: .17 };
const STAND = [24, 0, 60];
const SEAT = [0, 0, 3];

// Reduced motion is a complete still experience, not an empty canvas.
let stage;
if (still) goFlat();
else {
  try {
    stage = createStage();
    if (stage) direct(stage);
  } catch (error) {
    console.warn('The 3D room could not start; using a still view.', error);
    goFlat();
  }
}

function direct({ scene, cam, weak }) {
  scene.background = new T.Color('#dccbf2');
  const { sun } = createRoom(scene);
  const nimmi = createNimmi();
  const showJob = createJobs(scene);
  scene.add(nimmi.root);
  const pets = createPets(scene, STAND);
  let gathering = 0;
  if (weak) sun.shadow.mapSize.set(512, 512);
  stage.ready([nimmi.root]);

  const reading = window.portfolioReading;
  let waving = false;
  for (const button of $$('[data-wave]')) {
    const wave = () => { waving = true; };
    const rest = () => { waving = false; };
    button.addEventListener('pointerenter', wave);
    button.addEventListener('pointerleave', rest);
    button.addEventListener('focus', wave);
    button.addEventListener('blur', rest);
  }

  // tap her and she hops
  let hopAt = -9;
  const head = new T.Vector3();
  addEventListener('pointerdown', (e) => {
    if (still || e.target.closest('a, button')) return;
    if (pets.tap(e.clientX / stage.W * 2 - 1, 1 - e.clientY / stage.H * 2, cam, performance.now() / 1000)) return;
    head.set(0, 30, 0).applyMatrix4(nimmi.root.matrixWorld).project(cam);
    const x = (e.clientX / stage.W) * 2 - 1 - head.x;
    const y = 1 - (e.clientY / stage.H) * 2 - head.y;
    if (Math.hypot(x * cam.aspect, y) < 0.36) hopAt = performance.now() / 1000;
  });

  const from = new T.Vector3();
  const at = new T.Vector3();
  const v = new T.Vector3();
  let where = reading.progress;
  let landed = true;

  function placeCamera(t) {
    const i = Math.min(2, Math.floor(where));
    const k = ease(clamp(where - i));
    const view = index => index === 2 && !stage.tall ? ROOM_VIEW : VIEWS[index];
    const a = view(i), b = view(i + 1);
    const num = (key) => mix(a[key], b[key], k);
    from.set(...a.from).lerp(v.set(...b.from), k);
    at.set(...a.at).lerp(v.set(...b.at), k);
    from.x += pointer.lx * 3.5 + Math.sin(t * 0.3) * .45;
    from.y += -pointer.ly * 2;
    // Include the kitten to the left of the laptop and the prop on the right.
    const extraPull = Math.max(0, .72 / cam.aspect - 1) * (1 - gathering);
    const pull = stage.tall ? num('pull') * (1 + extraPull) : mix(
      cam.aspect < 1.35 ? 1.18 : 1,
      Math.max(1.12, 1.62 / cam.aspect),
      gathering,
    );
    cam.position.copy(from).sub(at).multiplyScalar(pull).add(at);
    cam.fov = num('fov');
    cam.lookAt(at);
    const { W, H, tall } = stage;
    cam.setViewOffset(W, H, tall ? mix(-.045, .09, gathering) * W : -num('sx') * W, tall ? num('sy') * H : 0, W, H);
  }

  function placeNimmi(t, job) {
    // 0 standing, 1 seated
    const sat = where < 1.5 ? span(where, 0.2, 0.8) : 1 - span(where, 2.25, 0.85 + 2);
    const inAir = sat > 0 && sat < 1;
    const k = ease(sat);
    nimmi.root.position.set(mix(STAND[0], SEAT[0], k), Math.sin(sat * Math.PI) * 34, mix(STAND[2], SEAT[2], k));
    if (inAir) nimmi.pose = 'jump';
    else {
      if (!landed) nimmi.land();
      if (sat === 0) nimmi.pose = waving || t % 12 < 2.4 ? 'wave' : 'stand';
      else nimmi.pose = where < 1.5 && !job ? 'type' : 'listen';
    }
    landed = !inAir;
    const hop = (t - hopAt) / 0.6;
    if (!inAir && hop > 0 && hop < 1) {
      nimmi.root.position.y += Math.sin(hop * Math.PI) * 11;
      if (sat === 0) nimmi.pose = 'jump';
      landed = false;
    }
    if (sat === 1 && job) nimmi.look(0.62, -0.5);
    else nimmi.look(pointer.lx * 0.55, -pointer.ly * 0.55);
  }

  loop((now, dt) => {
    if (stage.failed) return false;
    try {
      const t = still ? 1 : now / 1000;
      easePointer(still ? 0 : dt);
      where = mix(where, reading.progress, follow(8, dt));
      const job = reading.job;
      placeNimmi(t, job);
      gathering = pets.update(t, dt, where, nimmi, hopAt);
      nimmi.update(t, still ? 1 : dt);
      showJob(job, follow(12, dt), t);
      placeCamera(t);
      stage.render(dt);
      if (!root.classList.contains('scene-live')) root.classList.add('lit', 'scene-live');
    } catch (error) {
      console.warn('The 3D room stopped; using a still view.', error);
      goFlat();
      return false;
    }
  });
}
