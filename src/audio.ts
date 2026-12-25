// Five sections of an orchestra, one per floor, playing in lock-step.
// Riding the lift down fades the next section in.
const STEMS = ['snow', 'sneak', 'gears', 'intl', 'rush'] as const;
const LEN = 46.4, PRE = 0.5;
let ctx: AudioContext | undefined, master: GainNode, bus: GainNode;
const buf = new Map<string, AudioBuffer>(), gains: GainNode[] = [], raw = new Map<string, Promise<ArrayBuffer>>();
const FX = ['ding', 'tap', 'stamp', 'nope', 'accept', 'gong', 'ring', 'lift', 'whoosh', 'type'];
export const NAMES = ['Harp and glockenspiel', 'Plucked strings', 'Woodwinds and marimba', 'Horns and trumpets', 'Racing strings and timpani'];
const url = (n: string) => `/audio/${n}.m4a`;
const grab = (n: string) => { if (!raw.has(n)) raw.set(n, fetch(url(n)).then(r => r.arrayBuffer())); return raw.get(n)!; };
export function preload() { STEMS.forEach(grab); FX.forEach(f => grab('fx_' + f)); setTimeout(() => grab('finale'), 6000); }
async function dec(n: string) { if (!buf.has(n)) buf.set(n, await ctx!.decodeAudioData((await grab(n)).slice(0))); return buf.get(n)!; }
let muted = false, level = 0, solo = -1, started = false;
export async function start() {
  try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback'); } catch { /* older browsers */ }
  ctx = new AudioContext(); void ctx.resume();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 6; master.connect(lim).connect(ctx.destination);
  bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master);
  document.addEventListener('visibilitychange', () => document.hidden ? ctx!.suspend() : ctx!.resume());
  FX.forEach(f => void dec('fx_' + f));
  const bs = await Promise.all(STEMS.map(dec)); const t = ctx.currentTime + .1;
  bs.forEach((b, i) => { const s = ctx!.createBufferSource(), g = ctx!.createGain(); s.buffer = b; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + LEN; g.gain.value = 0; s.connect(g).connect(bus); s.start(t, PRE); gains[i] = g; });
  started = true; mix();
}
function mix() { if (!started) return; gains.forEach((g, i) => { const v = solo > -2 && i > level ? 0 : i === level ? 1.15 : level - i > 2 ? .6 : .8; g.gain.setTargetAtTime(v, ctx!.currentTime, 1.1); }); }
export function floor(n: number) { level = n; mix(); }
export function desk(i: number, on: boolean) { solo = -2; gains[i]?.gain.setTargetAtTime(on ? 1 : 0, ctx!.currentTime, .15); }
export function duck(v: number, s = .4) { if (ctx) bus.gain.setTargetAtTime(v, ctx.currentTime, s); }
export function fx(n: string, v = .8, rate = 1) { const b = buf.get('fx_' + n); if (!ctx || !b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(master); s.start(); return () => g.gain.setTargetAtTime(0, ctx!.currentTime, .03); }
let fin: AudioBufferSourceNode | undefined, fg: GainNode | undefined;
export async function finale() { if (!ctx) return; const b = await dec('finale'); duck(0, .7); fin = ctx.createBufferSource(); fin.buffer = b; const g = fg = ctx.createGain(); g.gain.value = 1.05; fin.connect(g).connect(master); fin.start(ctx.currentTime + .9); }
export function resumeLoop(all = false) { fg?.gain.setTargetAtTime(0, ctx!.currentTime, .6); duck(.75, 2); if (all) { solo = -2; gains.forEach(g => g.gain.setTargetAtTime(1, ctx!.currentTime, 2)); } }
export function mute(v: boolean) { muted = v; if (ctx) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, .05); }
export const warm = () => { if (ctx) void dec('finale'); };
export const peek = () => ({ state: ctx?.state, gains: gains.map(g => +g.gain.value.toFixed(2)) });
