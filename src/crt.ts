import * as T from 'three';
import { parts, ticks } from './world';
import * as audio from './audio';
// The CRT: a 2D canvas, pushed through a shader with scanlines, a rolling bar and phosphor glow.
const cv = document.createElement('canvas'); cv.width = 768; cv.height = 584; const g = cv.getContext('2d')!;
const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.flipY = false;
const U = { map: { value: tex }, uT: { value: 0 }, uOn: { value: 0 }, uGl: { value: 0 } };
type Line = { s: string; c?: string }; let lines: Line[] = [], typing = '', bar = -1, blink = 0, dirty = true;
const C = { g: '#9dffce', y: '#ffd84d', r: '#ff7a6b', w: '#f1fff7', d: '#4fa98a' };
export function mount() {
  parts.screen.material = new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D map;uniform float uT,uOn,uGl;varying vec2 u;void main(){vec2 q=u;float o=max(uOn,.004);q.y=(q.y-.5)/o+.5;q.x+=uGl*.03*sin(q.y*60.+uT*50.)*step(.6,fract(q.y*3.+uT*2.));vec3 c=vec3(0.);if(q.y>0.&&q.y<1.){c.r=texture2D(map,q+vec2(.0012,0.)).r;c.g=texture2D(map,q).g;c.b=texture2D(map,q-vec2(.0012,0.)).b;c+=.32*texture2D(map,q,3.).rgb;}
    c*=.86+.14*sin(u.y*584.*2.2);c*=1.+.05*smoothstep(.1,0.,abs(fract(u.y+uT*.12)-.5));c+=vec3(.012,.05,.042)*uOn;c+=vec3(.8,1.,.9)*smoothstep(.2,0.,uOn)*step(.001,uOn)*smoothstep(.02,0.,abs(u.y-.5));vec2 e=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(0.),vec2(.03),1.-u);gl_FragColor=vec4(c*e.x*e.y*1.05+vec3(.008,.02,.02),1.);}` });
  ticks.add((dt, t) => { U.uT.value = t; U.uOn.value += (pow - U.uOn.value) * Math.min(1, dt * 9); U.uGl.value *= .9; blink += dt; if (blink > .5) { blink = 0; dirty = true; } if (dirty) { draw(); dirty = false; } });
}
let pow = 0; export const power = (v: number) => { pow = v; }; export const glitch = () => { U.uGl.value = 3; };
let cur = true;
function wrap(s: string, w: number) { const o: string[] = []; let l = ''; for (const x of s.split(' ')) { const n = l ? l + ' ' + x : x; if (g.measureText(n).width > w && l) { o.push(l); l = x; } else l = n; } o.push(l); return o; }
function draw() {
  g.fillStyle = '#062019'; g.fillRect(0, 0, 768, 584); g.font = '600 52px Crt, monospace'; g.textBaseline = 'top'; cur = !cur;
  const out: Line[] = []; for (const l of lines) wrap(l.s, 690).forEach(s => out.push({ s, c: l.c })); if (typing) wrap(typing, 690).forEach(s => out.push({ s }));
  const H = 57, max = bar >= 0 ? 7 : 9, vis = out.slice(-max); let y = 34; vis.forEach((l, i) => { g.fillStyle = l.c ?? C.g; g.fillText(l.s, 38, y); if (i === vis.length - 1 && cur) g.fillRect(42 + g.measureText(l.s).width, y + 8, 20, 38); y += H; });
  if (bar >= 0) { g.strokeStyle = C.g; g.lineWidth = 5; g.strokeRect(40, 484, 560, 50); g.fillStyle = C.y; for (let i = 0; i < Math.floor(bar / 4); i++) g.fillRect(48 + i * 22, 492, 17, 34); g.fillText(Math.floor(bar) + '%', 622, 482); }
  tex.needsUpdate = true;
}
export const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export function clear() { lines = []; typing = ''; bar = -1; dirty = true; }
// Paced by the clock, not by frames, so a slow device types at the same speed.
export async function say(s: string, c: keyof typeof C = 'g', speed = 24) {
  const t0 = performance.now(); let n = 0;
  while (n < s.length) { const k = Math.min(s.length, Math.floor((performance.now() - t0) / speed) + 1); if (Math.floor(k / 4) !== Math.floor(n / 4)) audio.fx('type', .22, .9 + Math.random() * .3); n = k; typing = s.slice(0, n); dirty = true; await wait(16); }
  typing = ''; lines.push({ s, c: C[c] }); dirty = true; await wait(260);
}
export async function progress(to: number, ms: number) { const a = Math.max(0, bar), t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); bar = a + (to - a) * k; dirty = true; if (k === 1) break; await wait(40); } }
