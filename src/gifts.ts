import * as T from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type RAPIERT from '@dimforge/rapier3d-compat';
import { scene, base, aim, guard, ticks, cam } from './world';
import * as audio from './audio';
// Real rigid-body physics on the testing table. Throwing a gift into the returns pipe is possible. It is not wise.
type G = { b: RAPIERT.RigidBody; m: T.Group; r: number; open?: boolean; ret?: number; age: number };
let R: typeof RAPIERT, W: RAPIERT.World, live: G[] = [], held: G | null = null, moved = 0, hp = new T.Vector3(), t0 = 0, acc = 0, on = false;
const Y = base(3), root = new T.Group(); const pipe = new T.Vector3(1.75, Y + 1.75, -1.5);
export const ev = { accept: (_: T.Vector3) => { }, ret: () => { }, land: () => { } };
export let corked = false; export const cork = () => { corked = true; };
const COL = [['#e8412f', '#fff4ea'], ['#ffc02e', '#c9182b'], ['#27a87c', '#ffd84d'], ['#f390b4', '#22307c'], ['#fff1dd', '#e8412f'], ['#7f5bd6', '#ffc02e']];
const mk = (c: string) => new T.MeshPhysicalMaterial({ color: c, roughness: .38, clearcoat: .5, clearcoatRoughness: .3 });
function model(s: number, h: number, k: number) {
  const [a, b] = COL[k % COL.length], A = mk(a), B = mk(b), g = new T.Group(); const add = (ge: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(ge, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new RoundedBoxGeometry(s, h * .8, s, 4, .022), A, 0, -h * .1, 0); const lid = new T.Group(); lid.name = 'lid'; g.add(lid);
  add(new RoundedBoxGeometry(s * .2, h * .81, s * 1.02, 2, .012), B, 0, -h * .1, 0); add(new RoundedBoxGeometry(s * 1.02, h * .81, s * .2, 2, .012), B, 0, -h * .1, 0);
  const L = (ge: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(ge, m); o.position.set(x, y, z); lid.add(o); return o; };
  L(new RoundedBoxGeometry(s * 1.08, h * .24, s * 1.08, 4, .022), A, 0, h * .38, 0); L(new RoundedBoxGeometry(s * .22, h * .25, s * 1.1, 2, .012), B, 0, h * .38, 0); L(new RoundedBoxGeometry(s * 1.1, h * .25, s * .22, 2, .012), B, 0, h * .38, 0);
  for (const q of [-1, 1]) { const o = L(new T.TorusGeometry(s * .15, s * .055, 12, 28), B, q * s * .16, h * .5 + s * .12, 0); o.rotation.z = q * .5; o.scale.y = .8; }
  L(new T.SphereGeometry(s * .085, 16, 12), B, 0, h * .5 + s * .06, 0); return g;
}
export async function init() {
  R = (await import('@dimforge/rapier3d-compat')).default as any; await R.init(); W = new R.World({ x: 0, y: -9.8, z: 0 }); scene.add(root);
  const fix = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => W.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, Y + y, z).setFriction(.8).setRestitution(.12));
  fix(-.1, .89, -1.45, 1.35, .05, .65); fix(0, -.1, -1.6, 2.3, .1, 1.7); fix(0, 2, -2.62, 2.4, 2, .1); fix(0, 2, .12, 2.4, 2, .1); fix(-2.4, 2, -1.6, .1, 2, 1.7); fix(2.4, 2, -1.6, .1, 2, 1.7); fix(0, 4.1, -1.6, 2.4, .1, 1.7);
  for (const [z, hz] of [[-.72, .02], [-2.18, .02]]) fix(-.1, .97, z, 1.35, .045, hz); fix(-1.44, .97, -1.45, .02, .045, .65); fix(1.24, .97, -1.45, .02, .045, .65);
  ticks.add(dt => { if (!on) return; acc += dt; while (acc > 1 / 90) { acc -= 1 / 90; sub(); } for (const g of live) if (!g.open) { const p = g.b.translation(), q = g.b.rotation(); g.m.position.set(p.x, p.y, p.z); g.m.quaternion.set(q.x, q.y, q.z, q.w); } });
}
function sub() {
  if (held) { const p = held.b.translation(), v = new T.Vector3(hp.x - p.x, hp.y - p.y, hp.z - p.z).multiplyScalar(14); if (v.length() > 11) v.setLength(11); held.b.setLinvel(v, true); const a = held.b.angvel(); held.b.setAngvel({ x: a.x * .93, y: a.y * .93, z: a.z * .93 }, true); }
  for (const g of [...live]) {
    g.age += 1 / 90; if (g.open) continue; const p = g.b.translation(), d = Math.hypot(p.x - pipe.x, p.y - pipe.y, p.z - pipe.z);
    if (!corked && d < .95 && p.x > .85 && !g.ret && g.age > 1.6) { const v = g.b.linvel(); g.b.setLinvel({ x: v.x + (pipe.x - p.x) * .8, y: v.y + (pipe.y - p.y) * .9 + .1, z: v.z + (pipe.z - p.z) * .8 }, true); if (d < .5) swallow(g); }
    if (p.y < Y - 2) { g.b.setTranslation({ x: 0, y: Y + 2, z: -1.4 }, true); g.b.setLinvel({ x: 0, y: 0, z: 0 }, true); }
  }
  W.timestep = 1 / 90; W.step();
}
function swallow(g: G) {
  g.ret = 1; g.open = true; if (held === g) held = null; W.removeRigidBody(g.b); live = live.filter(x => x !== g); const m = g.m;
  gsap.to(m.position, { x: pipe.x + .5, y: pipe.y, z: pipe.z, duration: .22 }); gsap.to(m.scale, { x: .3, y: .3, z: .3, duration: .25, onComplete: () => { root.remove(m); } }); ev.ret();
}
let k = 0;
export function drop(from: 'in' | 'pipe' = 'in') {
  const s = .34 + Math.random() * .12, h = .26 + Math.random() * .16, m = model(s, h, k++); root.add(m);
  const x = from === 'in' ? -1.42 : 1.25, y = Y + (from === 'in' ? 2.35 : 1.75), z = from === 'in' ? -1.62 : -1.45;
  const b = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinvel(from === 'in' ? 1.0 + Math.random() * 1.1 : -3 - Math.random() * 1.8, from === 'in' ? -1 : 1.4 + Math.random(), .25 * (Math.random() - .3)).setAngvel({ x: Math.random() * 4 - 2, y: Math.random() * 6 - 3, z: Math.random() * 4 - 2 }).setCcdEnabled(true));
  W.createCollider(R.ColliderDesc.roundCuboid(s / 2 - .02, h / 2 - .02, s / 2 - .02, .02).setDensity(1.2).setFriction(.7).setRestitution(.16), b);
  if (from === 'pipe') { m.scale.setScalar(.3); gsap.to(m.scale, { x: 1, y: 1, z: 1, duration: .35 }); }
  live.push({ b, m, r: Math.max(s, h) * .75, age: 0 }); audio.fx('tap', .5, .7 + Math.random() * .4);
}
export const count = () => live.length;
export function acceptNext() { const g = live.find(x => !x.open); if (g) accept(g); }
const conf: { m: T.InstancedMesh; p: { p: T.Vector3; v: T.Vector3; r: T.Vector3; l: number }[] }[] = [];
export function confetti(at: T.Vector3, n = 70, sp = 1) {
  const m = new T.InstancedMesh(new T.PlaneGeometry(.045, .07), new T.MeshBasicMaterial({ side: T.DoubleSide }), n), p = []; const c = new T.Color(), cs = ['#e8412f', '#ffc02e', '#35c08d', '#fff1dd', '#f390b4', '#6f8cff'];
  for (let i = 0; i < n; i++) { m.setColorAt(i, c.set(cs[i % 6])); const a = Math.random() * 6.28; p.push({ p: at.clone(), v: new T.Vector3(Math.cos(a) * Math.random() * 1.9, 1.6 + Math.random() * 2.6, Math.sin(a) * Math.random() * 1.3 + .3).multiplyScalar(sp), r: new T.Vector3(Math.random() * 6, Math.random() * 6, 0), l: 0 }); }
  m.frustumCulled = false; scene.add(m); conf.push({ m, p });
}
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3();
ticks.add(dt => { for (let i = conf.length - 1; i >= 0; i--) { const c = conf[i]; let a = false; c.p.forEach((q, j) => { q.l += dt; q.v.y -= 4.2 * dt; q.v.multiplyScalar(1 - 1.3 * dt); q.p.addScaledVector(q.v, dt); q.r.x += 7 * dt; q.r.y += 5 * dt; const s = Math.max(0, 1 - Math.max(0, q.l - 1.7) * 1.6); if (s > 0) a = true; M.compose(q.p, Q.setFromEuler(E.set(q.r.x, q.r.y, 0)), S.setScalar(s)); c.m.setMatrixAt(j, M); }); c.m.instanceMatrix.needsUpdate = true; if (!a) { scene.remove(c.m); c.m.dispose(); conf.splice(i, 1); } } });
function accept(g: G) {
  if (g.open) return; g.open = true; if (held === g) held = null; W.removeRigidBody(g.b); const m = g.m, p = m.position; live = live.filter(x => x !== g); audio.fx('accept', .85, .95 + Math.random() * .1);
  const e = new T.Euler(0, .5, 0), q = new T.Quaternion().setFromEuler(e), a = m.quaternion.clone(), o = { t: 0 };
  gsap.to(o, { t: 1, duration: .4, ease: 'power2.out', onUpdate: () => { m.quaternion.slerpQuaternions(a, q, o.t); } }); gsap.to(p, { x: -.1, y: Y + 2.0, z: -.9, duration: .45, ease: 'back.out(1.6)' }); gsap.to(m.scale, { x: 1.7, y: 1.7, z: 1.7, duration: .45, ease: 'back.out(1.6)' });
  const lid = m.getObjectByName('lid')!; gsap.to(lid.position, { y: 1.1, z: .5, delay: .5, duration: .5, ease: 'power2.out' }); gsap.to(lid.rotation, { x: -2.6, delay: .5, duration: .6 });
  gsap.delayedCall(.52, () => { confetti(new T.Vector3(-.1, Y + 2.15, -.8)); ev.accept(p); }); gsap.to(m.scale, { x: 0, y: 0, z: 0, delay: 1.25, duration: .35, ease: 'back.in(2)', onComplete: () => { root.remove(m); } });
}
const pl = new T.Plane(new T.Vector3(0, 0, 1), 1.35), cvs = document.querySelector('#c')!;
export function active(v: boolean) {
  on = v; if (!v) { guard.down = null; held = null; return; }
  guard.down = e => { const r = aim(e).ray; let b: G | null = null, bd = 9; for (const g of live) { if (g.open) continue; const d = r.distanceToPoint(g.m.position); if (d < g.r + .1 && d < bd) { bd = d; b = g; } } if (!b) return false; held = b; moved = 0; t0 = performance.now(); pl.constant = -b.m.position.z; r.intersectPlane(pl, hp); (cvs as HTMLElement).setPointerCapture(e.pointerId); return true; };
}
cvs.addEventListener('pointermove', ev0 => { const e = ev0 as PointerEvent; if (!held) return; moved += Math.abs(e.movementX) + Math.abs(e.movementY); pl.constant = 1.45; aim(e).ray.intersectPlane(pl, hp); hp.y = Math.max(Y + 1.1, Math.min(Y + 3.6, hp.y)); hp.x = Math.max(-2.1, Math.min(2.0, hp.x)); });
const up = () => { const g = held; held = null; if (g && moved < 9 && performance.now() - t0 < 420) accept(g); }; cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', () => { held = null; });
void cam;
