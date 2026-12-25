import * as T from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const ROOMS = ['rec', 'comp', 'intl', 'gifts', 'vault'] as const;
export const H = 4.4, base = (i: number) => (4 - i) * H;
const cv = document.querySelector<HTMLCanvasElement>('#c')!;
export const renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = T.NoToneMapping;
export const scene = new T.Scene();
export const cam = new T.PerspectiveCamera(30, 1, .5, 600);
export const parts: Record<string, T.Mesh> = {};
export const groups: Record<string, T.Group> = {};
export const mats: Record<string, T.ShaderMaterial> = {};
export const sky = { uT: { value: 0 }, uA: { value: 0 }, uS: { value: .55 } };
const FOG = new T.Color('#4a5cab');

/* All light in the rooms was simulated in Blender and baked, so the runtime shader only has to read it back. */
function baked(map: T.Texture, fog = 0) {
  return new T.ShaderMaterial({
    uniforms: { map: { value: map }, uB: { value: 1 }, uFog: { value: fog }, uC: { value: FOG } }, side: T.DoubleSide,
    vertexShader: `varying vec2 u;varying float d;varying vec3 w;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform sampler2D map;uniform float uB,uFog;uniform vec3 uC;varying vec2 u;varying float d;varying vec3 w;void main(){vec3 c=texture2D(map,u).rgb;c*=uB;float f=uFog*smoothstep(2.,24.,max(-w.z,abs(w.x-.7)*1.15-3.));gl_FragColor=vec4(mix(c,uC*(.85+.25*uB),f),1.);}`,
  });
}
export const glow = (hex: string, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k), toneMapped: false });

const big = Math.min(innerWidth, innerHeight) > 700 || (navigator as any).deviceMemory === undefined || (navigator as any).deviceMemory >= 6;
export async function load(tick: (p: number) => void) {
  const gl = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/')), tl = new T.TextureLoader(); let n = 0;
  const names = [...ROOMS, 'ext', 'cab', 'letters']; const total = names.length * 2 - 1; const step = <X,>(x: X) => { tick(++n / total * 100); return x; };
  await Promise.all(names.map(async k => {
    const [g, t] = await Promise.all([gl.loadAsync(`/world/${k}.glb`).then(step), k === 'letters' ? null : tl.loadAsync(`/world/${k}${!big && k !== 'cab' ? '_s' : ''}.webp`).then(step)]);
    const G = groups[k] = new T.Group(); G.add(g.scene); scene.add(G);
    if (t) { t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; mats[k] = baked(t, k === 'ext' ? 1 : 0); }
    g.scene.traverse(o => { const m = o as T.Mesh; if (!m.isMesh) return; if (mats[k]) m.material = mats[k]; const nm = m.name || m.parent!.name; parts[nm === 'static' ? k + '_static' : nm] = m; });
    const i = ROOMS.indexOf(k as any); if (i >= 0) G.position.y = base(i);
  }));
  // photographs go on the board untouched
  await Promise.all(['night', 'rocks', 'selfie'].map(async (f, i) => {
    const t = await tl.loadAsync(`/photos/${f}.jpg`); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; const im = t.image as HTMLImageElement, a = im.width / im.height, q = .53 / .55;
    if (a > q) { t.repeat.set(q / a, 1); t.offset.set((1 - q / a) / 2, 0); } else { t.repeat.set(1, a / q); t.offset.set(0, (1 - a / q) * (i === 1 ? .45 : .5)); }
    const m = parts['photo' + i]; m.material = new T.MeshBasicMaterial({ map: t, color: '#e9dcd6', side: T.DoubleSide });
  }));
  setup();
}
export const letters = { a: glow('#ffd9a0', .5), b: glow('#ffe2ae', 0) };
export let diana: T.Object3D, cab: T.Object3D; export let snow: T.Points;
const pmrem = new T.PMREMGenerator(renderer);
function setup() {
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
  const key = new T.DirectionalLight('#fff0dc', 1.5); key.position.set(1, 8, 6); scene.add(key);
  parts.letters.material = letters.a; const b = parts.letters_b; b.material = letters.b; groups.letters.position.set(.68, 23.72, .62); groups.letters.visible = false;
  for (let i = 0; i < 12; i++) parts['win' + i].material = glow('#2c3f86', .8);
  // lift car with its passenger
  cab = new T.Group(); cab.add(groups.cab); scene.add(cab); cab.position.set(3.2, base(0) + H + 1, -.5);
  diana = new T.Group(); const d = parts.diana; const w = new T.Vector3(); d.getWorldPosition(w); scene.updateMatrixWorld(); d.parent!.remove(d); d.position.set(0, 0, 0); diana.add(d); scene.add(diana);
  // sky
  const s = new T.Mesh(new T.SphereGeometry(200, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { ...sky, uC: { value: FOG } }, vertexShader: `varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 v;uniform float uT,uA,uS;uniform vec3 uC;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){float y=v.y;vec3 c=mix(uC*1.05,vec3(.030,.040,.155),smoothstep(-.02,.42,y));c=mix(c,vec3(.50,.27,.42),.30*exp(-pow((y-.02)*9.,2.)));
    vec2 q=vec2(atan(v.x,-v.z),y);vec2 g=q*vec2(70.,80.);vec2 i=floor(g),f=fract(g)-.5;float r=h(i);vec2 o=vec2(h(i+3.),h(i+7.))-.5;float sz=.04+.09*h(i+11.);
    float st=step(.80-.16*uA,r)*smoothstep(sz,0.,length(f-o*.7))*(.6+.4*sin(uT*2.+r*90.));c+=st*uS*(1.+uA*1.6)*smoothstep(.02,.2,y)*vec3(1.,.93,.82);
    float a=0.;for(int k=0;k<3;k++){float fk=float(k);float x=q.x*(2.2+fk)+uT*.05*(1.+fk);float b=.20+.07*fk+.09*(n(vec2(x,fk*7.+uT*.06))-.5)*2.;float d=y-b;a+=smoothstep(-.012,.01,d)*exp(-max(d,0.)*(9.+4.*fk))*(.45+.55*n(vec2(q.x*26.+fk*9.,uT*.35)));}
    c+=uA*a*mix(vec3(.10,.85,.55),vec3(.85,.25,.62),smoothstep(.2,.5,y))*.55;gl_FragColor=vec4(c,1.);}` }));
  scene.add(s);
  // falling snow, only outside
  const N = 1300, g = new T.BufferGeometry(), p = new Float32Array(N * 3), e = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); e[i] = Math.random(); }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
  snow = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: sky.uT, uY: { value: 0 }, uP: { value: 1 } },
    vertexShader: `attribute float e;uniform float uT,uY,uP;varying float a;void main(){vec3 p=position;float fr=step(.8,e);float z=mix(-4.-p.z*22.,.9+p.z*8.,fr);float y=fract(p.y-uT*(.022+.03*e)-uY/22.)*22.-11.+uY;float x=(fract(p.x+.012*sin(uT*.5+e*40.)+uT*.004)-.5)*34.+.7;a=smoothstep(4.3,5.2,y)*(.35+.6*e);vec4 q=modelViewMatrix*vec4(x,y,z,1.);gl_PointSize=min(uP*(22.+38.*e)/-q.z*3.,uP*(5.+5.*e));gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.93,.95,1.,a*smoothstep(.5,.15,d));}` }));
  snow.frustumCulled = false; scene.add(snow);
}

/* ---- post ---- */
const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 });
const comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new T.Vector2(256, 256), .34, .7, .93); comp.addPass(bloom);
export const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uTilt: { value: 1 }, uF: { value: .5 }, uA: { value: 1 }, uFlash: { value: 0 } },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uT,uTilt,uF,uA,uFlash;varying vec2 u;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+uT)*43758.5);}
  void main(){float b=uTilt*smoothstep(.16,.62,abs(u.y-uF))*.0085;vec3 c=texture2D(tDiffuse,u).rgb;
  if(b>.0004){vec3 s=c;float w=1.;float j=h(gl_FragCoord.xy*.37)*6.283;for(int i=1;i<17;i++){float f=float(i),r=sqrt(f/16.),a=f*2.39996+j;vec3 q=texture2D(tDiffuse,u+vec2(cos(a),sin(a)*uA)*r*b).rgb;float k=1.+dot(q,vec3(.6));s+=q*k;w+=k;}c=s/w;}
  c*=1.-.30*smoothstep(.45,1.05,length((u-.5)*vec2(1.,1.05))*1.25);c=mix(c,vec3(1.,.93,.78),uFlash);
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)*.022;gl_FragColor=vec4(c,1.);}` });
comp.addPass(lens);

/* ---- camera ---- */
export const eye = { x: 0, y: 40, z: 40, tx: 0, ty: 30, tz: 0 };
const wide = () => innerWidth / innerHeight > 1 && innerWidth >= 900;
const tan = Math.tan(15 * Math.PI / 180);
const fit = (w: number, h: number) => Math.max(w / (2 * tan * cam.aspect), h / (2 * tan));
type View = typeof eye;
export function view(name: string): View {
  const a = cam.aspect, W = wide();
  const look = (x: number, y: number, z: number, d: number, py = .12, sx = 0): View => ({ x: x + sx, y: y + py * d * .1, z: z + d, tx: x + sx, ty: y, tz: z });
  if (name.startsWith('room')) { const i = +name[4], s = Math.min(400, innerWidth * .32) + innerWidth * .04 + 26, d = Math.max(fit(4.95, W ? 5.5 : 5.2), W ? fit(6.8 / (1 - s / innerWidth), 1) : 0), vh = 2 * tan * d; return look(0, base(i) + 2.02 - (W ? 0 : vh * .115), 0, d, .12, W ? -vh * a * .5 + 4.35 : 0); }
  if (name === 'gate') { const d = fit(11.5, 12), vh = 2 * tan * d; return look(.68, 23.2 - vh * (W ? .02 : .12), 0, d, -.35, W ? -vh * a * .14 : 0); }
  if (name === 'all') { const d = fit(17, 34), vh = 2 * tan * d; return look(.7, 14.5 + (W ? 0 : vh * .02), 0, d, .5); }
  if (name === 'party') { const d = fit(11.4, W ? 17 : 14), vh = 2 * tan * d; return look(.68, 23.6 + (W ? 1.6 : vh * .1), 0, d, -.75); }
  if (name === 'crt') { const d = fit(1.22, W ? 1.3 : 1.2), vh = 2 * tan * d; return look(1.1, base(1) + 1.55 - (W ? 0 : vh * .15), -1.26, d, .05, W ? -vh * a * .16 : 0); }
  if (name === 'desk') { const d = fit(2.1, 1.9), vh = 2 * tan * d; return look(.6, base(0) + 1.1 - (W ? 0 : vh * .1), -1, d, 1.6); }
  if (name === 'box') { const d = fit(1.9, 2.2), vh = 2 * tan * d; return look(0, base(4) + 1.2 - (W ? 0 : vh * .06), -1.55, d, .5); }
  return { ...eye };
}
export let now = 'gate';
export const setNow = (n: string) => { now = n; };
export function snap(n: string) { now = n; Object.assign(eye, view(n)); }
export function fly(n: string, dur = 1.6, ease = 'power3.inOut') { now = n; gsap.killTweensOf(eye); return gsap.to(eye, { ...view(n), duration: calm ? .01 : dur, ease }); }

/* ---- picking ---- */
const ray = new T.Raycaster(), ndc = new T.Vector2(); export const ptr = { x: 0, y: 0 };
type Hot = { o: T.Object3D; r: number; f: () => void; on: () => boolean };
const hots: Hot[] = []; const v3 = new T.Vector3(), box3 = new T.Box3();
export function hot(name: string, r: number, f: () => void, on = () => true) { hots.push({ o: parts[name], r, f, on }); }
export function aim(e: { clientX: number; clientY: number }) { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); return ray; }
export function centre(o: T.Object3D, out = v3) { box3.setFromObject(o); return box3.getCenter(out); }
function find(e: PointerEvent) { aim(e); let best: Hot | undefined, bd = 1e9; for (const h of hots) { if (!h.on()) continue; const c = centre(h.o); const d = ray.ray.distanceToPoint(c); if (d < h.r && d / h.r < bd) { bd = d / h.r; best = h; } } return best; }
export const guard = { busy: false, down: null as null | ((e: PointerEvent) => boolean) };
let sx = 0, sy = 0, st = 0;
cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = performance.now(); if (guard.down?.(e)) st = 0; });
cv.addEventListener('pointerup', e => { if (!st || guard.busy || Math.hypot(e.clientX - sx, e.clientY - sy) > 14) return; find(e)?.f(); });
addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; if (e.pointerType === 'mouse' && e.target === cv && !guard.busy) cv.style.cursor = find(e) ? 'pointer' : ''; });

/* ---- loop ---- */
export const ticks = new Set<(dt: number, t: number) => void>();
let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0;
export function size() {
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); comp.setPixelRatio(dpr); comp.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * dpr / 2, innerHeight * dpr / 2);
  lens.uniforms.uA.value = cam.aspect; if (snow) (snow.material as T.ShaderMaterial).uniforms.uP.value = innerHeight / 900 * dpr * 1.1;
}
addEventListener('resize', () => { size(); if (!gsap.isTweening(eye)) Object.assign(eye, view(now)); });
let px = 0, py = 0, last = 0, T0 = 0;
export function frame(t: number, render = true) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; T0 += dt; sky.uT.value = T0; lens.uniforms.uT.value = T0 % 7;
  px += ((calm ? 0 : ptr.x * .55 + Math.sin(T0 * .35) * .16) - px) * Math.min(1, dt * 3); py += ((calm ? 0 : -ptr.y * .3 + Math.sin(T0 * .27) * .08) - py) * Math.min(1, dt * 3);
  const d = (eye.z - eye.tz) / 12; cam.position.set(eye.x + px * d, eye.y + py * d, eye.z); cam.lookAt(eye.tx + px * .12, eye.ty + py * .1, eye.tz); cam.updateMatrixWorld();
  if (snow) (snow.material as T.ShaderMaterial).uniforms.uY.value = eye.ty;
  ticks.forEach(f => f(dt, T0)); if (render) comp.render(dt);
  return dt;
}
export function run() {
  let ft = 16; requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); if (document.hidden) return; const dt = frame(t); ft += (dt * 1000 - ft) * .05; if (ft > 27 && dpr > 1 && ++slow > 90) { slow = 0; ft = 16; dpr = Math.max(1, dpr - .35); size(); } });
}
