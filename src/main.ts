import './style.css';
import * as T from 'three';
import gsap from 'gsap';
import * as w from './world';
import * as audio from './audio';
import * as crt from './crt';
import * as gifts from './gifts';

const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const { wait } = crt; const slipEl = $('#slip'), sheet = $('#sheet');
const DEPT = [['#d9432f', '#fff4ea'], ['#e8a512', '#241a33'], ['#167a65', '#fff4ea'], ['#2c51d0', '#fff4ea'], ['#6a3a8c', '#fff4ea']];
const tint = (i: number) => { document.documentElement.style.setProperty('--dept', DEPT[i][0]); document.documentElement.style.setProperty('--on', DEPT[i][1]); };

/* ---------- printed matter ---------- */
type Btn = [string, () => void, boolean?];
function slip(o: { t: string; p?: string; b?: Btn[]; html?: string; low?: boolean } | null) {
  slipEl.hidden = true; if (!o) return; slipEl.classList.toggle('low', !!o.low);
  slipEl.innerHTML = `<h2 tabindex="-1">${o.t}</h2>${o.p ? `<p>${o.p}</p>` : ''}${o.html ?? ''}`;
  if (o.b?.length) { const d = document.createElement('div'); d.className = 'go'; for (const [t, f, q] of o.b) { const b = document.createElement('button'); b.className = 'b' + (q ? ' q' : ''); b.textContent = t; b.onclick = () => { audio.fx('tap', .7); f(); }; d.append(b); } slipEl.append(d); }
  void slipEl.offsetWidth; slipEl.hidden = false;
}
let shut: (() => void) | null = null;
function open(html: string, onShut?: () => void) { sheet.innerHTML = html; sheet.hidden = false; sheet.scrollTop = 0; w.guard.busy = true; audio.duck(.45); shut = () => { sheet.hidden = true; w.guard.busy = false; shut = null; audio.duck(.9); onShut?.(); }; sheet.querySelectorAll<HTMLElement>('[data-x]').forEach(b => b.onclick = () => { audio.fx('tap', .7); shut?.(); }); (sheet.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }); }
sheet.addEventListener('click', e => { if (e.target === sheet) shut?.(); });
addEventListener('keydown', e => { if (e.key === 'Escape') shut?.(); });
let tt = 0; function toast(b: string, p: string, err = false, ms = 5200) { const t = $('#toast'); t.hidden = true; t.className = err ? 'err' : ''; t.innerHTML = `<b>${b}</b>${p}`; void t.offsetWidth; t.hidden = false; clearTimeout(tt); tt = window.setTimeout(() => { t.hidden = true; }, ms); }
$('#toast').onclick = () => { $('#toast').hidden = true; };

/* ---------- the lift ---------- */
let floor = -1, best = -1, riding = false;
const NAME = ['4', '3', '2', '1', 'B'], FULL = ['Records', 'Computing', 'International office', 'Gift testing', 'Basement'];
const SPOT: [number, number, number][] = [[1.42, -.36, 1], [-1.55, -.5, 1], [.86, -.3, .82], [1.72, -.5, .95], [-1.3, -.75, 1]];
const liftEl = $('#lift'); NAME.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.title = FULL[i]; b.setAttribute('aria-label', `Floor ${n}, ${FULL[i]}`); b.disabled = true; b.onclick = () => { if (i !== floor) void ride(i); }; liftEl.append(b); });
const light = (i: number, v: number, d = .5) => gsap.to(w.mats[w.ROOMS[i]].uniforms.uB, { value: v, duration: d });
function flickerOn(i: number) { const u = w.mats[w.ROOMS[i]].uniforms.uB; gsap.killTweensOf(u); gsap.timeline().to(u, { value: .75, duration: .05 }).to(u, { value: .3, duration: .08 }).to(u, { value: .9, duration: .05 }).to(u, { value: .55, duration: .1 }).to(u, { value: 1, duration: .35 }); }
function hop(o: T.Object3D, to: T.Vector3, h = .8, d = .55, s?: number) { const a = o.position.clone(), k = { t: 0 }; if (s) gsap.to(o.scale, { x: s, y: s, z: s, duration: d }); return gsap.to(k, { t: 1, duration: w.calm ? .01 : d, ease: 'none', onUpdate: () => { o.position.lerpVectors(a, to, k.t); o.position.y += Math.sin(k.t * Math.PI) * h; const q = 1 + Math.sin(k.t * Math.PI) * .09; o.scale.y = o.scale.x * q; }, onComplete: () => { gsap.fromTo(o.scale, { y: o.scale.x * .86 }, { y: o.scale.x, duration: .3, ease: 'back.out(4)' }); audio.fx('tap', .35, .7); } }); }
const inCab = (y: number) => new T.Vector3(3.2, y, -.95);
async function ride(i: number) {
  if (riding) return; riding = true; const from = floor; stop(); slip(null); shut?.(); w.guard.busy = true; $('#labels').innerHTML = ''; tint(i);
  liftEl.querySelectorAll('button').forEach((b, k) => { b.toggleAttribute('aria-current', k === i); });
  const y0 = from < 0 ? w.cab.position.y : w.base(from), y1 = w.base(i), y = { v: y0 };
  if (from >= 0) { await hop(w.diana, new T.Vector3(3.2, y0, .25), .9, .5, 1); await hop(w.diana, inCab(y0), .3, .3); light(from, .3); } else w.diana.position.copy(inCab(y0));
  audio.fx('lift', .6); const dur = w.calm ? .3 : Math.min(3, 1.5 + Math.abs(y1 - y0) * .13);
  const v = w.view('room' + i); w.fly('room' + i, dur + .35, 'power2.inOut'); gsap.to(w.eye, { keyframes: { z: [w.eye.z, Math.max(v.z, 22), v.z] }, duration: dur + .35, ease: 'power1.inOut', overwrite: 'auto' });
  audio.floor(i); gsap.to(w.lens.uniforms.uTilt, { value: .28, duration: dur });
  await gsap.to(y, { v: y1, duration: dur, ease: 'power2.inOut', onUpdate: () => { w.cab.position.y = y.v; w.diana.position.y = y.v; } });
  audio.fx('ding', .45); flickerOn(i); const s = SPOT[i]; await hop(w.diana, new T.Vector3(3.2, y1, .3), .3, .3); await hop(w.diana, new T.Vector3(s[0], y1, s[1]), .9, .55, s[2]);
  floor = i; best = Math.max(best, i); liftEl.hidden = false; $('#tools').hidden = false; liftEl.querySelectorAll('button').forEach((b, k) => { b.disabled = k > best; }); riding = false; w.guard.busy = false; ROOM[i]();
}
let stop: () => void = () => { };

/* ---------- 4: records ---------- */
const done = [false, false, false, false, false];
function records() { slip({ t: 'This is only the last quarter', p: 'Everything she’s given away, in alphabetical order. Your own case file is on the desk.', b: [['Read the file', file], ...(done[0] ? [['Back to the lift', () => ride(1), true] as Btn] : [])] }); }
async function file() {
  slip(null); w.guard.busy = true; await w.fly('desk', 1.1); audio.fx('tap', .8);
  open(`<article class="doc"><header><h2>Case 001:<br>The Giver</h2><span>Form 24/12<br>in triplicate</span></header>
  <dl><dt>Subject</dt><dd>Diana Zhelikhovska</dd><dt>Age</dt><dd>25, as of 24 December</dd><dt>Occupation</dt><dd>Former international executive. Coder. Professional giver.</dd><dt>Motive</dt><dd>None found. We looked quite hard.</dd></dl>
  <blockquote>“I am a giver. It is also my doom.”</blockquote>
  <p>So the subject has identified the problem, documented the problem, and decided to continue the problem.</p><p>Impressive.</p>
  <p><b>Prescribed treatment:</b> receive gifts. Occasionally. Without arguing.</p>
  <div class="ink" aria-hidden="true">INCURABLE</div><div class="go"><button class="b" id="stampit">Stamp it</button></div></article>`, () => { void w.fly('room0', 1); records(); });
  $('#stampit').onclick = async () => { const b = $<HTMLButtonElement>('#stampit'); b.disabled = true; audio.fx('stamp', 1); $('.ink').classList.add('hit'); gsap.fromTo('.doc', { y: 7 }, { y: 0, duration: .35, ease: 'elastic.out(1,.3)' }); done[0] = true; await wait(1100); b.disabled = false; b.textContent = 'Down to Computing'; b.onclick = () => { shut?.(); void ride(1); }; b.focus(); };
}
const shots = [['night', 'Exhibit A. Night, altitude, eye contact. She knew we were there.', 932, 964], ['rocks', 'Exhibit B. Subject at rest. It’s the only known footage.', 881, 1000], ['selfie', 'Exhibit C. Sunglasses, worn decoratively. See also exhibit B.', 1000, 942]] as const;
function photo(i: number) { const s = shots[i]; audio.fx('tap'); open(`<figure class="photo"><img src="/photos/${s[0]}.jpg" width="${s[2]}" height="${s[3]}" alt="Diana"><figcaption>${s[1]}</figcaption><div class="go" style="padding:10px 4px 0"><button class="b" data-x>Pin it back up</button></div></figure>`); }

/* ---------- 3: computing ---------- */
function computing() { slip({ t: 'This machine has one job', p: 'Install version 25.0. It’s been asked to keep its opinions to itself.', b: [['Switch it on', install], ...(done[1] ? [['Back to the lift', () => ride(2), true] as Btn] : [])] }); }
let run = 0;
async function install() {
  slip(null); const id = ++run; const ok = () => id === run; stop = () => { run++; }; w.guard.busy = true; crt.clear(); void w.fly('crt', 1.5); await wait(900); crt.power(1); audio.fx('ding', .3, .6); w.guard.busy = false;
  const S = async (s: string, c?: any) => { if (ok()) await crt.say(s, c); };
  await S('DIANA.EXE', 'w'); await S('version 24.0 found', 'd'); await S('installing 25.0'); if (!ok()) return; await crt.progress(61, 1500); await S('installer has offered to carry something', 'y'); if (!ok()) return; await crt.progress(99, 1300); await S('99%. paused. helping another installer', 'y'); await wait(900); if (!ok()) return; await crt.progress(100, 900); audio.fx('accept', .5); await wait(500); if (!ok()) return;
  crt.clear(); await S('25.0 IS NEW AND IMPROVED', 'w'); await S('+ unlimited permission to say no'); await S('+ better boundaries (trial)'); await S('known issues:', 'r'); await S('- keeps opening new projects', 'r'); await S('- gives everything away', 'r'); if (!ok()) return; await wait(500); prompt();
}
const used = new Set<string>();
function prompt() {
  slip({ t: 'A gift is waiting for you', p: 'It would like to know what to do.', low: true, b: ([['Give it back', () => cmd('back')], ['Turn 25 off and on', () => cmd('off')], ['Accept the gift', () => cmd('ok')]] as Btn[]).filter(b => !used.has(b[0])) });
}
async function cmd(k: string) {
  slip(null); const id = ++run; stop = () => { run++; }; const S = async (s: string, c?: any) => { if (id === run) await crt.say(s, c); }; crt.clear();
  if (k === 'back') { used.add('Give it back'); await S('> give_back()', 'w'); audio.fx('nope'); crt.glitch(); await S('function removed in 25.0', 'r'); await S('reason for removal: you', 'r'); }
  if (k === 'off') { used.add('Turn 25 off and on'); await S('> restart 25', 'w'); crt.power(0); audio.fx('lift', .5, .5); await wait(1700); crt.power(1); crt.clear(); audio.fx('ding', .3, .6); await wait(500); await S('still 25.', 'y'); await S('honestly it suits you'); }
  if (k === 'ok') {
    await S('> accept(gift)', 'w'); await S('accepting'); if (id !== run) return; await crt.progress(80, 1000); audio.fx('gong', .5); crt.glitch(); await S('ALERT. subject is typing:', 'r'); await S('“i’ll code smth for you”', 'y'); await wait(700); await S('blocked. one-way transfer only', 'r'); if (id !== run) return; await crt.progress(100, 700); audio.fx('accept', .6); await S('gift accepted. she hated it', 'w'); if (id !== run) return; done[1] = true;
    slip({ t: 'Version 25.0 is running', p: 'The generosity bug can’t be fixed. It appears to be load-bearing.', low: true, b: [['Down to the phones', () => ride(2)]] }); return;
  }
  if (id === run) { await wait(900); if (id === run) prompt(); }
}

/* ---------- 2: international ---------- */
function international() { slip({ t: 'You know these phones', p: 'From your time as AIESEC International Vice President. For fifteen seconds, don’t answer them. That’s the whole test.', b: [['Start ignoring', phones], ...(done[2] ? [['Back to the lift', () => ride(3), true] as Btn] : [])] }); }
const ASK = ['Quick question!', 'It’s only five minutes', 'You’re so good at this', 'Urgent (it isn’t)', 'Could you just…', 'Everyone else said no', 'Tiny favour', 'You’d be perfect for it', 'Hello? Diana?', 'It’s about a spreadsheet', 'We made you an admin', 'No pressure. By noon'];
const FAIL = [['You picked up', 'You’re now chairing a committee. It meets on Sundays.'], ['You picked up again', 'You’ve agreed to a tiny favour. It has 200 attendees.'], ['Diana', 'We could see your hand moving the whole time.'], ['Well, that’s another one', 'Congratulations on your fourth unpaid job.']];
let fails = 0, playing = false;
function phones() {
  playing = true; let t = 15, last = 0, n = 0; const L = $('#labels'), ring = new Map<number, { el: HTMLElement; end: number; off?: () => void }>(); const v = new T.Vector3();
  slip({ t: 'Don’t.', html: '<p class="count" aria-hidden="true">15</p><p><small>Hands where we can see them.</small></p>', low: true }); const c = slipEl.querySelector('.count')!; const order = [...ASK].sort(() => Math.random() - .5);
  const tick = (dt: number, T0: number) => {
    t -= dt; last -= dt; c.textContent = String(Math.max(0, Math.ceil(t)));
    if (last <= 0 && t > 1) { last = Math.max(.42, 1.15 - (15 - t) * .055); const free = [...Array(11).keys()].filter(i => !ring.has(i)); const i = free[Math.floor(Math.random() * free.length)]; if (i !== undefined) { const el = document.createElement('span'); el.textContent = order[n++ % order.length]; L.append(el); ring.set(i, { el, end: t - 2.6, off: audio.fx('ring', .28, .85 + Math.random() * .4) as any }); } }
    ring.forEach((r, i) => { const p = w.parts['phone' + i]; const a = Math.sin(T0 * 58 + i) * .11; p.rotation.z = a; p.position.y = p.userData.y + Math.abs(a) * .35; p.getWorldPosition(v); v.y += .3; v.project(w.cam); const x = Math.min(innerWidth - r.el.offsetWidth - 8, Math.max(8, (v.x + 1) / 2 * innerWidth - 20)), y = (1 - v.y) / 2 * innerHeight - 40 - ((i * 3) % 5) * 38; r.el.style.transform = `translate(${x}px,${y}px)`; if (t < r.end) { r.el.remove(); p.rotation.z = 0; p.position.y = p.userData.y; ring.delete(i); } });
    if (t <= 0) end(true);
  };
  const end = (win: boolean) => { if (!playing) return; playing = false; w.ticks.delete(tick); ring.forEach((r, i) => { r.off?.(); r.el.remove(); const p = w.parts['phone' + i]; p.rotation.z = 0; p.position.y = p.userData.y; }); ring.clear(); pick = () => { }; stop = () => { };
    if (win) { done[2] = true; audio.fx('accept', .8); slip({ t: 'You didn’t answer', p: 'Fifteen seconds, eleven phones, and the world carried on without you. Please sit with that.', b: [['Now for the hard floor', () => ride(3)]] }); }
    else { const f = FAIL[Math.min(fails++, 3)]; audio.fx('nope'); hop(w.diana, w.diana.position.clone(), .35, .35); slip({ t: f[0], p: f[1], b: [['Try ignoring them again', phones], ...(fails > 1 ? [['Leave them ringing', () => { done[2] = true; void ride(3); }, true] as Btn] : [])] }); } };
  pick = () => end(false); stop = () => { if (playing) { playing = false; w.ticks.delete(tick); L.innerHTML = ''; ring.forEach((r, i) => { r.off?.(); w.parts['phone' + i].rotation.z = 0; }); } }; w.ticks.add(tick);
}
let pick = () => { };

/* ---------- 1: gift testing ---------- */
const IN = ['An evening with nothing in it. Not even plans.', 'A compliment. It’s non-refundable, so don’t argue with it.', 'The last varenyk. Everyone saw. It’s still yours.', 'Help. From somebody else, for a change.', 'Applause, for no reason. No, sit down. It’s for you.', 'This one’s here because of you. You know what you did.', 'A nap with no moral attached.', 'A thank-you. Say “you’re welcome” and stop there.', 'One free afternoon, already signed off.', 'The good chair.'];
const E403 = [['Error 403: gift return forbidden', 'You’re the recipient. We’ve sent two more so you can practise.'], ['Error 403, again', 'That’s how you ended up with more gifts. Do you see the pattern?'], ['Error 403. Diana. Please', 'The pipe has started a support group.'], ['The returns pipe has resigned', 'It cited you by name. Accept what’s left.']];
let got = 0, back = 0, ready: Promise<void> | null = null;
function testing() {
  if (done[3]) { slip({ t: 'Gift acceptance testing', p: 'You passed this one. We still don’t know how.', b: [['To the basement', () => ride(4)], ['Do it again', () => { done[3] = false; testing(); }, true]] }); return; }
  slip({ t: 'Please accept five gifts', p: 'They’re coming down the tube. Tap one to accept it. There’s a returns pipe on the right, and we’d rather you didn’t.', b: [['Send them down', () => void begin()]] });
}
const tally = () => { const n = gifts.count(); slipEl.querySelector('.count')!.textContent = String(got); slipEl.querySelector('small')!.textContent = `accepted. ${n ? n + ' still to go.' : ''}${back ? ` ${back} attempted ${back > 1 ? 'returns' : 'return'}.` : ''}`; };
async function begin() {
  slip({ t: 'Tap to accept', html: '<p><span class="count">0</span> <small>accepted.</small></p>', low: true, b: [['Accept the next one', () => gifts.acceptNext(), true]] }); await (ready ??= gifts.init()); got = back = 0; gifts.active(true); stop = () => gifts.active(false);
  gifts.ev.accept = () => { toast('Accepted', IN[got % IN.length]); got++; tally(); if (!(got % 2)) hop(w.diana, w.diana.position.clone(), .35, .35); if (!gifts.count()) void passed(); };
  gifts.ev.ret = () => { const e = E403[Math.min(back, 3)]; back++; audio.fx('gong', .75); toast(e[0], e[1], true); gsap.fromTo(w.eye, { x: w.eye.x + .12 }, { x: w.eye.x, duration: .5, ease: 'elastic.out(1,.2)' }); if (back >= 4) gifts.cork(); for (let k = 0; k < (back >= 4 ? 1 : 2); k++) setTimeout(() => { gifts.drop('pipe'); tally(); }, 900 + k * 380); };
  for (let k = 0; k < 5; k++) { await wait(k ? 420 : 200); gifts.drop(); } tally();
}
async function passed() { await wait(1500); if (floor !== 3 || gifts.count()) return; done[3] = true; gifts.active(false); stop = () => { }; $('#toast').hidden = true; audio.fx('accept', .9); slip({ t: 'You received something and didn’t give it back', p: back ? `It took ${got} gifts and ${back} attempted ${back > 1 ? 'returns' : 'return'}, but it’s in the records now. Scientists remain sceptical.` : 'No attempted returns. We’ve checked the footage twice. Scientists remain sceptical.', b: [['One more floor', () => ride(4)]] }); }

/* ---------- B: the box ---------- */
function basement() { audio.warm(); slip({ t: 'There’s one box left', p: 'It isn’t a test. We checked the label twice, and it’s for you.', b: [['Open it', () => void finale()]] }); }
const line = (s: string, hold: number) => { const p = document.createElement('p'); p.textContent = s; $('#lines').append(p); gsap.fromTo(p, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1.1 }); gsap.to(p, { opacity: 0, delay: hold, duration: .9, onComplete: () => p.remove() }); };
let gl: T.PointLight, played = false;
const loopOn = () => { if (!played) { played = true; audio.resumeLoop(true); } };
async function finale() {
  played = false;  slip(null); liftEl.hidden = true; $('#tools').hidden = true; $('#toast').hidden = true; w.guard.busy = true; await audio.finale(); const t0 = performance.now(); const at = (s: number) => wait(Math.max(0, s * 1000 - (performance.now() - t0)));
  // music clock: harp 0-13s, strings 13-24, build 24-33, tutti 34, G major 49, birthday tune 54
  void w.fly('box', 5, 'power1.inOut'); const u = w.mats.vault.uniforms.uB; gsap.to(u, { value: .55, duration: 3 }); gsap.to(w.lens.uniforms.uTilt, { value: 1.1, duration: 4 });
  const lid = w.parts.boxlid; for (let k = 0; k < 3; k++) gsap.to(lid.rotation, { z: k % 2 ? -.03 : .03, duration: .07, yoyo: true, repeat: 5, delay: 2.2 + k * 1.3 });
  await at(1.5); line('For once', 2.6); await at(5.6); line('you don’t have to give anything back.', 3.8);
  const c = w.centre(w.parts.boxbase, new T.Vector3()).clone(); c.y += .1; gl ??= new T.PointLight('#ffd27a', 0, 9); gl.position.copy(c).y += .5; w.scene.add(gl); const beam = burst(c);
  await at(10.6); audio.fx('whoosh', .7); gsap.to(lid.rotation, { x: -1.9, duration: 1.6, ease: 'power2.inOut' }); gsap.to(lid.position, { y: lid.position.y + 1.5, z: lid.position.z - .4, duration: 1.7, ease: 'power2.out' }); gsap.to(lid.scale, { x: 0, y: 0, z: 0, duration: .5, delay: 1.2 }); gsap.to(u, { value: 1.5, duration: 2.2 }); gsap.to(beam.a, { value: 1, duration: 1.8 });
  await at(14); void hop(w.diana, w.diana.position.clone(), .5, .5); await at(15.2); await hop(w.diana, new T.Vector3(3.2, 0, .3), .9, .6, 1); await hop(w.diana, inCab(0), .3, .3); w.cab.position.y = 0;
  // the whole building lights up as she rises through it
  const end = 22.75, y = { v: 0 }, mv = 15.4; const rm = w.view('room0'), e0 = { ...w.eye }; const d = Math.max(20, rm.z); void e0;
  gsap.to(w.eye, { x: 1.0, tx: 1.0, z: d, tz: 0, duration: 4, ease: 'power2.inOut' }); gsap.to(w.eye, { ty: 23.6, y: 23.2, duration: mv, ease: 'power1.inOut' });
  let lit = 4; gsap.to(y, { v: end, duration: mv, ease: 'power1.inOut', onUpdate: () => { w.cab.position.y = Math.min(y.v, 18.2); w.diana.position.y = Math.min(y.v, 18.2); while (lit > 0 && y.v > w.base(lit - 1) - 2.2) { lit--; const m = w.mats[w.ROOMS[lit]].uniforms.uB; gsap.killTweensOf(m); gsap.to(m, { value: 1.12, duration: .8 }); cheer(lit); } beam.y.value = y.v; } });
  await at(20); line('This is just what it looks like', 3); await at(25.5); line('when it comes back around.', 3.4);
  await at(30.8); w.setNow('party'); const V = w.view('party'); gsap.to(w.eye, { ...V, duration: 3.6, ease: 'power2.inOut' }); w.diana.position.set(.95, 24.95, -1.35); w.diana.visible = false;
  // tutti
  await at(33.7); gsap.fromTo(w.lens.uniforms.uFlash, { value: .75 }, { value: 0, duration: 1.4 }); gsap.to(w.letters.a.color, { r: 1.5, g: 1.0, b: .5, duration: .1 }); w.sky.uS.value = 1.2; gsap.to(w.sky.uA, { value: 1, duration: 3 }); gsap.to(w.mats.ext.uniforms.uB, { value: 1.25, duration: 1.5 });
  w.diana.visible = true; w.diana.scale.setScalar(.01); gsap.to(w.diana.scale, { x: 1.15, y: 1.15, z: 1.15, duration: .6, ease: 'back.out(2.4)' });
  for (let k = 0; k < 12; k++) setTimeout(() => { const m = w.parts['win' + k].material as T.MeshBasicMaterial; gsap.to(m.color, { r: 1.7, g: 1.05, b: .42, duration: .35 }); }, k * 580);
  const party = setInterval(() => gifts.confetti(new T.Vector3(-3 + Math.random() * 7.4, 23, 1.3), 46, 1.5), 1160); const bop = setInterval(() => void hop(w.diana, new T.Vector3(.95, 24.95, -1.35), .42, .42), 1160);
  await at(38.4); // turn the sign over
  w.groups.letters.visible = true; const A = w.parts.letters, B = w.parts.letters_b; B.scale.y = .001; gsap.to(A.scale, { y: .001, duration: .35, ease: 'power2.in', onComplete: () => { A.visible = false; w.letters.b.color.setRGB(1.6, 1.12, .55); gsap.to(B.scale, { y: 1, duration: .8, ease: 'back.out(2)' }); audio.fx('accept', .7); } });
  await at(49); clearInterval(party); clearInterval(bop); gsap.fromTo(w.lens.uniforms.uFlash, { value: .35 }, { value: 0, duration: 2 }); gsap.to(w.eye, { ...w.view('all'), duration: 9, ease: 'power1.inOut' }); w.setNow('all'); gsap.to(w.lens.uniforms.uTilt, { value: .9, duration: 6 }); beam.a.value = 0;
  await at(55.5); letter();
  await at(79); loopOn();
}
function cheer(i: number) { const n = [['clerk_rec', 'secret_rec'], ['clerk_comp'], ['clerk_int1', 'clerk_int2'], ['clerk_gift'], []][i]; n.forEach((k, j) => { const o = w.parts[k]; if (o) gsap.to(o.position, { y: '+=.28', duration: .19, yoyo: true, repeat: 9, delay: j * .1, ease: 'power2.out' }); }); }
function burst(c: T.Vector3) {
  // a column of paper-gold light that follows her up the building
  const N = 420, g = new T.BufferGeometry(), p = new Float32Array(N * 3), e = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); e[i] = Math.random(); }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1)); const a = { value: 0 }, y = { value: 0 };
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: w.sky.uT, uA: a, uY: y, uC: { value: c }, uP: { value: innerHeight * Math.min(devicePixelRatio, 2) / 900 } }, vertexShader: `attribute float e;uniform float uT,uA,uY,uP;uniform vec3 uC;varying float v;varying float k;void main(){float l=fract(position.y+uT*(.10+.12*e));float a=position.x*6.283+uT*(.5+e)+l*5.;float r=.08+l*(.55+.9*e);vec3 q=uC+vec3(cos(a)*r,l*3.1+uY,sin(a)*r*.7);v=uA*smoothstep(0.,.08,l)*smoothstep(1.,.5,l);k=e;vec4 m=modelViewMatrix*vec4(q,1.);gl_PointSize=uP*(34.+60.*e)/-m.z*2.4;gl_Position=projectionMatrix*m;}`, fragmentShader: `varying float v;varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.5,.85,.25),vec3(1.5,1.3,.9),k)*v*smoothstep(.5,.0,d),1.);}` })); m.frustumCulled = false; w.scene.add(m); return { a, y };
}
function letter() {
  open(`<article class="doc letter"><p>Dear Diana,</p>
  <p>You said being a giver is your doom. We’ve been through the files, and we’d like to disagree.</p>
  <p>People who give the way you do make every room they walk into a bit warmer. Mostly nobody says so, because you’ve already moved on to the next person. So we’re putting it on the record: it gets noticed. You get noticed.</p>
  <p>We hope 25 is generous to you first. We hope it brings you things you didn’t have to earn, organise or fix. And when it does, we hope you just let them land.</p>
  <p>Happy birthday. And, as a completely separate matter, merry Christmas.</p>
  <p class="uk" lang="uk">З днем народження, Діано. З Різдвом.</p>
  <div class="go"><button class="b" id="fold">Fold it up and keep it</button></div></article>`, last); $('#fold').onclick = () => { audio.fx('ding', .5); shut?.(); };
}
function last() {
  tint(0); $('#tools').hidden = false;
  slip({ t: 'One last thing', p: 'We know you’re already planning what to code in return. We’ve known since floor 3. Your code editor has been gift-wrapped.', low: true, b: [['Wander round again', () => again()], ['Conduct the orchestra', mixer, true]] });
}
function again() { loopOn(); slip(null); const A = w.parts.letters, B = w.parts.letters_b; void A; void B; gsap.to(w.mats.ext.uniforms.uB, { value: 1, duration: 1 }); w.parts.boxlid.rotation.set(0, 0, 0); w.parts.boxlid.scale.setScalar(1); w.parts.boxlid.position.copy(w.parts.boxlid.userData.p); floor = -1; w.diana.scale.setScalar(1); w.cab.position.y = w.base(0) + 1; w.eye.z = Math.max(w.eye.z, 20); for (let i = 0; i < 5; i++) light(i, .3); void ride(0); }
const live = [true, true, true, true, true];
function mixer() { loopOn(); open(`<article class="doc"><header><h2>Conduct the orchestra</h2><span>all five<br>floors</span></header><p>Every floor was playing one part of Shchedryk, by Mykola Leontovych. It’s the Ukrainian song the rest of the world calls Carol of the Bells. The name comes from <i lang="uk">щедрий</i>, which means generous. Naturally.</p><div class="mix">${audio.NAMES.map((n, i) => `<button aria-pressed="${live[i]}" data-i="${i}"><span>${n}</span><span>${live[i] ? 'playing' : 'resting'}</span></button>`).join('')}</div><div class="go"><button class="b" data-x>Take a bow</button></div></article>`); audio.duck(1, .3);
  live.forEach((v, i) => audio.desk(i, v)); sheet.querySelectorAll<HTMLButtonElement>('.mix button').forEach(b => b.onclick = () => { const i = +b.dataset.i!; live[i] = !live[i]; audio.desk(i, live[i]); b.setAttribute('aria-pressed', String(live[i])); b.lastElementChild!.textContent = live[i] ? 'playing' : 'resting'; }); }

/* ---------- six secret files ---------- */
const SEC: Record<string, [string, string]> = {
  secret_ext: ['The star', 'Installed so Santa can find the building on a busy night. You were born in the middle of his shift. He still brings it up.'],
  secret_rec: ['Agent Night Shift', 'On the payroll since 1987 and has filed nothing. Morale is excellent.'],
  secret_comp: ['The senior engineer', 'Has fixed more bugs than the rest of the floor combined, by saying nothing and looking disappointed.'],
  secret_int: ['The model employee', 'Accepts water. Accepts light. Has never once offered to help. We’re asking you to study the plant.'],
  secret_gift: ['The small Department', 'There’s another building in there, investigating a smaller Diana. She’s giving everything away too. It goes down quite far.'],
  secret_vault: ['The mouse', 'Came for the cheese. Was given the cheese. Said thank you and ate it. See how easy that was?'],
}; const HINT: Record<string, string> = { secret_ext: 'Something on the roof', secret_rec: 'Someone asleep on the job, floor 4', secret_comp: 'Someone who listens, floor 3', secret_int: 'Someone who only takes, floor 2', secret_gift: 'Something small, floor 1', secret_vault: 'Somebody with dinner plans, basement' };
const found = new Set<string>();
function secret(k: string) { const o = w.parts[k]; gsap.fromTo(o.scale, { x: 1.18, y: .8, z: 1.18 }, { x: 1, y: 1, z: 1, duration: .8, ease: 'elastic.out(1.2,.35)' }); audio.fx(found.has(k) ? 'tap' : 'ding', .6); found.add(k); $('#secrets').textContent = `Files ${found.size}/6`; toast(SEC[k][0], SEC[k][1], false, 8000); if (found.size === 6) setTimeout(() => { audio.fx('accept'); toast('All six files found', 'Curiosity like that deserves a reward. Open Secret files and take the orchestra.', false, 9000); }, 8200); }
$('#secrets').onclick = () => { audio.fx('tap'); open(`<article class="doc"><header><h2>Secret files</h2><span>${found.size} of 6</span></header><ul class="files">${Object.keys(SEC).map(k => `<li><b>${found.has(k) ? SEC[k][0] : 'Still classified'}</b>${found.has(k) ? SEC[k][1] : HINT[k]}</li>`).join('')}</ul><div class="go">${found.size === 6 ? '<button class="b" id="orc">Conduct the orchestra</button>' : ''}<button class="b" data-x>Close the drawer</button>${best >= 0 ? '<button class="b q" id="roof">Look at the roof</button>' : ''}</div></article>`); const r = document.querySelector<HTMLElement>('#roof'); if (r) r.onclick = () => { shut?.(); slip({ t: 'The roof', p: 'Nice night for it.', low: true, b: [['Back inside', () => { void w.fly('room' + Math.max(0, floor), 1.6); (ROOM[floor] ?? last)(); }]] }); void w.fly('gate', 1.8); }; const q = document.querySelector<HTMLElement>('#orc'); if (q) q.onclick = () => { shut?.(); mixer(); }; };
$('#mute').onclick = e => { const b = e.currentTarget as HTMLElement, v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Unmute' : 'Mute'; audio.mute(v); };

const ROOM = [records, computing, international, testing, basement];
/* ---------- arrival ---------- */
async function boot() {
  audio.preload(); const msg = ['Checking who she’s helping', 'Asking her to sit down', 'Asking again', 'She’s bringing snacks', 'Nearly there. She held the door']; const bar = $<HTMLProgressElement>('#load progress');
  w.size(); await Promise.all([w.load(p => { bar.value = p; $('#loadmsg').textContent = msg[Math.min(4, Math.floor(p / 21))]; }), document.fonts.load('600 52px Crt'), document.fonts.load('900 40px Sign')]);
  crt.mount(); for (let i = 0; i < 11; i++) { const p = w.parts['phone' + i]; p.userData.y = p.position.y; } w.parts.boxlid.userData.p = w.parts.boxlid.position.clone();
  for (let i = 0; i < 5; i++) w.mats[w.ROOMS[i]].uniforms.uB.value = .3; w.diana.position.copy(inCab(w.cab.position.y));
  w.ticks.add((dt, t) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) w.parts[`reel${i}${j}`].rotation.z -= dt * (1.1 + i * .5) * (j ? 1 : -1); w.parts.globe.rotation.y = Math.sin(t * .4) * .3; w.parts.record.rotation.y -= dt * 2.4; w.parts.letters.visible && Math.random() < .012 && gsap.fromTo(w.letters.a.color, { g: .45 }, { g: w.letters.a.color.g, duration: .12 }); void t; });
  w.letters.a.color.setRGB(1.25, .82, .42);
  w.hot('folder', .42, () => void file(), () => floor === 0); w.hot('stamp', .16, () => { audio.fx('stamp'); gsap.fromTo(w.parts.stamp.position, { y: w.parts.stamp.position.y + .15 }, { y: w.parts.stamp.position.y, duration: .15 }); }, () => floor === 0); [0, 1, 2].forEach(i => w.hot('photo' + i, .36, () => photo(i), () => floor === 0)); w.hot('screen', .6, () => { if (!slipEl.hidden && !run) void install(); }, () => floor === 1); for (let i = 0; i < 11; i++) w.hot('phone' + i, .3, () => pick(), () => floor === 2 && playing);
  w.hot('boxbase', .4, () => { if (!slipEl.hidden) void finale(); }, () => floor === 4); Object.keys(SEC).forEach(k => w.hot(k, k === 'secret_int' ? .55 : .34, () => secret(k), () => (k === 'secret_ext' ? w.now === 'gate' || w.now === 'all' : floor === ['secret_rec', 'secret_comp', 'secret_int', 'secret_gift', 'secret_vault'].indexOf(k) && !playing)));
  ['clerk_rec', 'clerk_comp', 'clerk_int1', 'clerk_int2', 'clerk_gift'].forEach((k, i) => { const o = w.parts[k], y = o.position.y; w.hot(k, .38, () => { audio.fx('tap', .6, 1.2); gsap.fromTo(o.position, { y }, { y: y + .22, duration: .16, yoyo: true, repeat: 1, ease: 'power2.out' }); }, () => floor === [0, 1, 2, 2, 3][i] && !playing); });
  w.renderer.compile(w.scene, w.cam); w.snap('gate'); if (!w.calm) { w.eye.y += 9; w.eye.ty += 15; } w.run(); await wait(250); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 900);
  void w.fly('gate', 3.6, 'power2.out'); await wait(w.calm ? 100 : 2300);
  slip({ t: 'An unusual human has been detected', p: 'Diana Zhelikhovska, 25. Born on 24 December, Santa’s busiest night, and has been giving people things ever since. The Department would like a word.', b: [['Ring the bell', async () => { slip(null); await audio.start(); audio.fx('ding', .9); audio.floor(0); await wait(900); void ride(0); }]], html: '<p><small>Turn your sound on. There’s an orchestra in the walls.</small></p>' });
}
void boot();
(window as any).__d = { w, audio, gifts, gsap, ride: (i: number) => ride(i), finale, st: () => ({ floor, best, riding }) };
