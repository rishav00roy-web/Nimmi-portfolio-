/* Turns the scroll position into camera and acting. She starts in front of the desk,
   hops into her chair for the work, and hops back out to say goodbye. */
import { $, $$, clamp, ease, easePointer, follow, mix, pointer, span, still } from './util.js';
import { createStage, loop } from './stage.js';
import { createRoom } from './room.js';
import { createNimmi } from './nimmi.js';
import { createJobs } from './jobs.js';

const T = window.THREE;
const root = document.documentElement;

/** Where the camera stands for each section. sx pushes the picture right on wide screens, sy up on phones. */
const VIEWS = [
  { from: [34, 46, 196], at: [10, 33, 10], fov: 35, sx: 0.17, sy: 0.2, pull: 1.5 },
  { from: [26, 58, 128], at: [11, 42, 12], fov: 32, sx: 0.2, sy: 0.24, pull: 1.62 },
  { from: [-22, 52, 112], at: [0, 45, 4], fov: 30, sx: 0.24, sy: 0.26, pull: 1.75 },
  { from: [34, 46, 196], at: [10, 33, 10], fov: 35, sx: 0.17, sy: 0.23, pull: 1.55 },
];
const STAND = [24, 0, 60];
const SEAT = [0, 0, 3];

const stage = createStage();
if (stage) direct(stage);

const copy = $('#copy');
copy.hidden = !navigator.clipboard;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.email);
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Copy failed';
  }
  setTimeout(() => (copy.textContent = 'Copy email'), 2000);
});

function direct({ scene, cam, weak }) {
  scene.background = new T.Color('#dccbf2');
  const { sun } = createRoom(scene);
  const nimmi = createNimmi();
  const showJob = createJobs(scene);
  scene.add(nimmi.root);
  if (weak) sun.shadow.mapSize.set(512, 512);
  stage.ready([nimmi.root]);

  const sections = $$('[data-scene]');
  const jobs = $$('[data-job]');
  let waving = false;
  for (const button of $$('[data-wave]')) {
    button.addEventListener('pointerenter', () => (waving = true));
    button.addEventListener('pointerleave', () => (waving = false));
  }

  // tap her and she hops
  let hopAt = -9;
  const head = new T.Vector3();
  addEventListener('pointerdown', (e) => {
    if (still || e.target.closest('a, button')) return;
    head.set(0, 30, 0).applyMatrix4(nimmi.root.matrixWorld).project(cam);
    const x = (e.clientX / stage.W) * 2 - 1 - head.x;
    const y = 1 - (e.clientY / stage.H) * 2 - head.y;
    if (Math.hypot(x * cam.aspect, y) < 0.36) hopAt = performance.now() / 1000;
  });

  // the menu marks where you are
  const links = $$('.bar nav a');
  const bar = $('.bar');
  function markMenu() {
    const here = where < 0.5 ? null : sections[Math.min(2, Math.round(where) - 1)].id;
    bar.classList.toggle('on', where > 0.35);
    for (const a of links) {
      if (a.hash === `#${here}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }

  /** 0 in the hero, 1 in the work, 2 in about, 3 in contact, and everything between. */
  function progress() {
    return sections.reduce((sum, el) => {
      const k = clamp((stage.H - el.getBoundingClientRect().top) / stage.H);
      return sum + (still ? Math.round(k) : k);
    }, 0);
  }
  function currentJob() {
    const line = stage.tall ? stage.H * 0.7 : stage.H * 0.5;
    const hit = jobs.find((el) => {
      const r = el.getBoundingClientRect();
      return r.top < line && r.bottom > line;
    });
    return hit?.dataset.job;
  }

  const from = new T.Vector3();
  const at = new T.Vector3();
  const v = new T.Vector3();
  let where = progress();
  let landed = true;

  function placeCamera(t) {
    const i = Math.min(2, Math.floor(where));
    const k = ease(clamp(where - i));
    const [a, b] = [VIEWS[i], VIEWS[i + 1]];
    const num = (key) => mix(a[key], b[key], k);
    from.set(...a.from).lerp(v.set(...b.from), k);
    at.set(...a.at).lerp(v.set(...b.at), k);
    from.x += pointer.lx * 6 + Math.sin(t * 0.3);
    from.y += -pointer.ly * 3;
    const pull = stage.tall ? num('pull') : cam.aspect < 1.35 ? 1.18 : 1;
    cam.position.copy(from).sub(at).multiplyScalar(pull).add(at);
    cam.fov = num('fov');
    cam.lookAt(at);
    const { W, H, tall } = stage;
    cam.setViewOffset(W, H, tall ? 0 : -num('sx') * W, tall ? num('sy') * H : 0, W, H);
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
      if (sat === 0) nimmi.pose = where > 1.5 || waving || t % 9 < 4 ? 'wave' : 'stand';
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
    else nimmi.look(pointer.x * 0.6, -pointer.y * 0.6);
  }

  loop((now, dt) => {
    const t = still ? 1 : now / 1000;
    easePointer(still ? 0 : dt);
    where = mix(where, progress(), follow(7, dt));
    const job = where > 0.8 && where < 1.6 ? currentJob() : null;
    placeNimmi(t, job);
    nimmi.update(t, still ? 1 : dt);
    showJob(job, follow(9, dt), t);
    placeCamera(t);
    markMenu();
    stage.render(dt);
    root.classList.add('lit');
  });
}
