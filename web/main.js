import { Pet, BUILD } from './pet.js';
import { loadParts, pose, paintBamboo, paintLure, shadow, zzz, stars, BOX, POLE_X, LURE } from './draw.js';
import { load3d, pose3d, paintBamboo3d, bamboo3dHeight } from './draw3d.js';
import { furShader, furState, stroke, settle, hearts } from './fur.js';
import { Smoke } from './smoke.js';
import { Visits } from './visits.js';
import { host } from './host.js';
import { Ball, Duo } from './play.js';
import { outfit, paintBall } from './wear.js';
import { voice } from './sound.js';

const $ = q => document.querySelector(q), W = BOX.w * 2, H = BOX.h * 2, canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const stage = $('#stage'), body = $('#panda'), old = $('#before'), fx = $('#fx'), pole = $('#bamboo'), stalk = $('#lure');
for (const c of [body, old, fx]) { c.width = W; c.height = H }
let K = 2;   // pixels per design unit: only what the screen can show, full detail while his fur is being stroked
function detail(k) { if (Math.abs(k - K) < .01) return; K = k; for (const c of [body, layer, fx]) { c.width = Math.round(BOX.w * k); c.height = Math.round(BOX.h * k) } }
const paper = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(K, 0, 0, K, BOX.x * K, BOX.y * K) };
const g = body.getContext('2d'), gf = fx.getContext('2d'), layer = canvas(), h = layer.getContext('2d'), tiny = Object.assign(document.createElement('canvas'), { width: 66, height: 80 }).getContext('2d', { willReadFrequently: true });
const fur = { ...furState(), l: layer }, ruffle = furShader();
const opt = { size: 180, speed: 1, bamboo: true, bambooAt: .82, style: '2d', lure: false, panels: false, every: 60, stay: 5, sound: true, friend: false, hat: 'auto', scarf: 'auto', ...await host.settings() }; for (const k of ['size', 'speed', 'bambooAt', 'every', 'stay']) opt[k] = +opt[k]; opt.bamboo = opt.bamboo !== false && opt.bamboo !== 'false'; opt.lure = opt.lure === true || opt.lure === 'true';
const yes = v => v === true || v === 'true'; opt.sound = opt.sound !== false && opt.sound !== 'false'; opt.friend = yes(opt.friend);
const in3d = () => opt.style === '3d';
const hourNow = () => { const h = new URLSearchParams(location.search).get('hour'); return h === null ? new Date().getHours() : +h };

const world = { screens: [], windows: [], bamboo: null, lure: null }; let pet = null, view = null, cur = { x: -9999, y: -9999, down: false }, last = null, solid = false, visible = true;

// ---- the tall bamboo: half the screen, on the floor of the screen he is on ----
function plant() {
  if (!view) return; const s = pet.s, k = Math.min(2, devicePixelRatio || 1);
  stalk.width = stalk.height = 260 * s * k; stalk.style.width = stalk.style.height = 260 * s + 'px'; const l = stalk.getContext('2d'); l.setTransform(s * k, 0, 0, s * k, 60 * s * k, 40 * s * k); paintLure(l);
  tree.grab = null; world.bamboo = opt.bamboo ? { x: view.x + view.w * opt.bambooAt, y: view.floor, h: view.h * .5 } : null; pole.hidden = !world.bamboo; if (!world.bamboo) return;
  const U = in3d() ? bamboo3dHeight(world.bamboo.h / s) : world.bamboo.h / s, w = in3d() ? 402 : 300, head = in3d() ? 60 : 10; world.bamboo.h = U * s; pole.units = { w, h: U + head }; pole.width = w * s * k; pole.height = (U + head + 10) * s * k;
  Object.assign(pole.style, { width: w * s + 'px', height: (U + head + 10) * s + 'px', transformOrigin: `50% ${(U + head) * s}px` });
  const c = pole.getContext('2d'); c.setTransform(s * k, 0, 0, s * k, w * s * k / 2, (U + head) * s * k); shadow(c, 34); if (in3d()) paintBamboo3d(c, U); else paintBamboo(c, U); placeTree();
}
const poleSlice = c => { if (!pole.units || !pet.pole) return; const b = pet.pole, u = pole.units; c.save(); c.translate(POLE_X, (b.y - pet.y) / pet.s); if (pet.dir > 0) c.scale(-1, 1); c.beginPath(); c.rect(-15.5, -u.h, 31, u.h + 10); c.clip(); c.drawImage(pole, -u.w / 2, -u.h, u.w, u.h + 10); c.restore() };

// it can be moved: hold the trunk and drag. It leans a little while it moves, unless he is on it.
const tree = { grab: null, x: 0, tilt: 0, v: 0, shown: 0 };
const placeTree = () => { const b = world.bamboo, u = pole.units; if (b) pole.style.transform = `translate(${b.x - view.x - u.w * pet.s / 2}px,${b.y - view.y - u.h * pet.s}px) rotate(${tree.tilt}rad)` };
const onTree = (x, y) => { const b = world.bamboo; return !!b && Math.abs(x - b.x) < Math.max(10, 16 * pet.s) && y < b.y && y > b.y - b.h };
function dragTree(x) { const b = world.bamboo, m = 90 * pet.s; b.x = Math.max(view.x + m, Math.min(view.x + view.w - m, x - tree.grab.off)); opt.bambooAt = (b.x - view.x) / view.w; placeTree(); kick() }
function sway(dt) {
  const b = world.bamboo; if (!b) return; const vx = dt ? (b.x - tree.x) / dt : 0; tree.x = b.x; const goal = pet.pole ? 0 : Math.max(-.09, Math.min(.09, -vx / 9000));
  if (pet.pole) tree.tilt = tree.v = 0; else for (let i = 0; i < 4; i++) { tree.v += ((goal - tree.tilt) * 150 - tree.v * 5) * dt / 4; tree.tilt += tree.v * dt / 4 }
  if (!tree.grab && Math.abs(tree.tilt) + Math.abs(tree.v) < .002) tree.tilt = tree.v = 0;
  if (tree.shown !== tree.tilt) { tree.shown = tree.tilt; placeTree() }
}

// ---- the bamboo cursor: a stalk hanging from your pointer ----
let lostAt = 0;
function lure() {
  const inView = cur.x >= view.x && cur.x < view.x + view.w && cur.y >= view.y && cur.y < view.y + view.h, busy = pet.held || tree.grab || bye || away, now = performance.now(); if (inView) lostAt = now;
  world.lure = opt.lure && !busy && cur.x > -9000 && now - lostAt < 8000 ? { x: cur.x + LURE.x * pet.s, y: cur.y + LURE.y * pet.s } : null;      // he remembers where it went for a while
  stalk.hidden = !world.lure || !inView || pet.nibble || pet.prize; if (!stalk.hidden) stalk.style.transform = `translate(${cur.x - view.x - 60 * pet.s}px,${cur.y - view.y - 40 * pet.s}px)`;
}

// ---- his place on the screen ----
const pivot = p => p.mode === 'roll' || p.mode === 'jet' ? [0, -140] : p.mode === 'wrestle' ? [0, -90] : [p.grip.x, p.grip.y];
function matrix(p = pet) {
  const s = p.s, [px, py] = pivot(p), q = p.squash, deg = p.rot * 180 / Math.PI;
  return new DOMMatrix().translate(p.x - view.x, p.y - view.y).scale(1 + q * .6, 1 - q).translate(px * s, py * s).rotate(deg).translate(-px * s, -py * s).scale(p.dir > 0 && FLIP.has(look(p)) ? -s : s, s);
}
const FLIP = new Set(['walk', 'climb', 'slide', 'sleep', 'hug', 'paw']);
const look = (p = pet) => p.mode === 'held' ? p.hold : p.mode === 'fall' ? 'held' : p.mode === 'roll' ? 'sit' : p.mode === 'wrestle' ? 'wave' : p.mode === 'yawn' && in3d() ? 'stand' : p.mode;
const toHim = (x, y) => matrix().inverse().transformPoint(new DOMPoint(x - view.x, y - view.y));
let stale = true;
function touching(x, y) { if (Math.hypot(x - pet.x, y - pet.y + 150 * pet.s) > 260 * pet.s) return false; if (stale) { stale = false; tiny.clearRect(0, 0, 66, 80); tiny.drawImage(layer, 0, 0, 66, 80) } const p = toHim(x, y), a = (p.x + BOX.x) / 5 | 0, b = (p.y + BOX.y) / 5 | 0; return a >= 0 && b >= 0 && a < 66 && b < 80 && tiny.getImageData(a, b, 1, 1).data[3] > 40 }

// ---- the ball ----
const ballEl = $('#ball'); let drawnBall = '';
function ball(on = !world.ball) {
  if (!on) { world.ball = null; ballEl.hidden = true; return }
  const side = pet.x - view.x > view.w / 2 ? -1 : 1; world.ball = new Ball({ x: pet.x + side * 260 * pet.s, y: view.y + view.h * .3, r: 34 * pet.s }); world.ball.vx = -side * 220; drawnBall = '';
}
function rollBall(dt) {
  const b = world.ball; if (!b) return; const hard = b.step(dt, world, view); if (hard > 250) say('boing'); if (hard > 700) smoke.dust(b.x - view.x, b.y - view.y, pet.s, .2);
  const k = Math.min(2, devicePixelRatio || 1), d = Math.ceil(b.r * 2), key = `${d} ${b.turn.toFixed(2)}`;
  if (key !== drawnBall) { drawnBall = key; ballEl.width = ballEl.height = d * k; Object.assign(ballEl.style, { width: d + 'px', height: d + 'px' }); const c = ballEl.getContext('2d'); c.setTransform(k, 0, 0, k, d / 2 * k, d / 2 * k); paintBall(c, b.r, b.turn) }
  ballEl.hidden = false; ballEl.style.transform = `translate(${b.x - view.x - d / 2}px,${b.y - view.y - d}px)`;
}
const onBall = (x, y) => { const b = world.ball; return !!b && Math.hypot(x - b.x, y - b.y + b.r) < Math.max(14, b.r * 1.25) };

// ---- the second panda (2D only) ----
const mateEl = $('#friend'), mateLayer = canvas(), mateFur = { ...furState(), l: mateLayer, wear: { hat: 'bow', scarf: 'none' } }, duo = new Duo(); let mate = null;
mateEl.width = W; mateEl.height = H;
const mateWorld = () => ({ screens: [view], windows: world.windows, bamboo: null, lure: null, ball: world.ball, hour: world.hour });
function join() {
  mate ||= new Pet({ size: opt.size * .82, speed: opt.speed }); mate.resize(opt.size * .82); mate.speed = opt.speed;
  const x = Math.max(view.x + 80, Math.min(view.x + view.w - 80, pet.x + (pet.x - view.x > view.w / 2 ? -1 : 1) * 320 * pet.s)); mate.arrive(x, view.floor, 'wave'); mateEl.hidden = false; smoke.bomb(x - view.x, view.floor - view.y - 150 * mate.s, mate.s);
}
function part() { if (!mate) return; smoke.bomb(mate.x - view.x, mate.y - view.y - 140 * mate.s, mate.s); duo.stop(pet, mate); mate = null; mateEl.hidden = true }
function friendStep(dt, t) {
  const wanted = opt.friend && !in3d(); if (!wanted) return part(); if (!mate) join();
  if (!mate.held && (mate.x < view.x || mate.x > view.x + view.w)) join();
  mate.step(dt, mateWorld()); if (duo.wanted) gather(); if (!pet.held && !mate.held) duo.step(dt, pet, mate, world);
  for (const p of mate.puffs.splice(0)) smoke.dust(p.x - view.x, p.y - view.y, mate.s, p.power);
  const name = look(mate), c = mateLayer.getContext('2d'), m = mateEl.getContext('2d'), k = Math.max(.6, Math.min(2, mate.s * (devicePixelRatio || 1) * 1.25));
  for (const el of [mateLayer, mateEl]) if (el.width !== Math.round(BOX.w * k)) { el.width = Math.round(BOX.w * k); el.height = Math.round(BOX.h * k) }
  const set = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(k, 0, 0, k, BOX.x * k, BOX.y * k) };
  set(c); pose(name, c, args(mate, name, t + 1.7, [0, 0]), mateFur);
  set(m); if (mate.on && mate.mode !== 'roll') shadow(m, { sleep: 140, eat: 120, sit: 120 }[name] || 88); m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(mateLayer, 0, 0);
  if (name === 'sleep') { m.setTransform(k, 0, 0, k, BOX.x * k, BOX.y * k); zzz(m, mate.dir > 0 ? -48 : 48, -168, t) }
  mateEl.style.transform = `${matrix(mate)} translate(${-BOX.x}px,${-BOX.y}px)`; hear(mate, mateEars, 1.3);
}
// you asked for a wrestle: wake them up and bring the second one to wherever the first is
function gather() {
  if (!pet.on || !mate.on || mate.held) return;
  if (mate.on.id !== pet.on.id) { const x = Math.max(pet.on.x0, Math.min(pet.on.x1, pet.x + (pet.x - pet.on.x0 > pet.on.x1 - pet.x ? -1 : 1) * 220 * pet.s)); Object.assign(mate, { x, y: pet.y, on: pet.on, vx: 0, vy: 0 }); mate.set('stand', 5); smoke.bomb(x - view.x, pet.y - view.y - 140 * mate.s, mate.s) }
  for (const p of [pet, mate]) if (['sleep', 'eat', 'yawn', 'cry', 'dizzy'].includes(p.mode)) p.set('stand', 5); else p.dazed = false;
}
const onMate = (x, y) => { if (!mate) return false; const p = matrix(mate).inverse().transformPoint(new DOMPoint(x - view.x, y - view.y)); return (p.x / 100) ** 2 + ((p.y + 135) / 140) ** 2 < 1 };

// ---- his noises ----
const speaker = voice(), ears = {}, mateEars = {}, say = (name, pitch) => { if (opt.sound && !away) speaker.play(name, pitch) };
function hear(p, me, pitch = 1) {
  const beat = p.mode === 'eat' ? Math.floor(p.t / .9) : p.mode === 'sleep' ? Math.floor((p.t + 3) / 5.2) : 0;
  if (p.mode !== me.mode) { if (p.mode === 'held' || p.mode === 'wave' || p.mode === 'wrestle') say('squeak', pitch); else if (p.mode === 'dizzy' || p.mode === 'cry') say('whimper', pitch); else if (p.mode === 'yawn') say('yawn', pitch); if (me.mode === 'fall' && p.on) say('thud') }
  else if (beat !== me.beat) { if (p.mode === 'eat') say('munch'); else if (p.mode === 'sleep') say('snore', pitch) }
  me.mode = p.mode; me.beat = beat;
}
const args = (p, name, t, gaze) => { const swing = p.spin * .06; return { t, ph: p.ph, since: p.t, blanket: world.hour < 5, look: gaze, lag: Math.max(-.7, Math.min(.7, swing * (p.dir > 0 && FLIP.has(name) ? -1 : 1))), fall: p.mode === 'fall' ? Math.min(1, Math.abs(p.vy) / 1200) : 0, fast: p.mode === 'fall' || Math.abs(p.spin) > 5, dazed: p.dazed && p.mode === 'sit', power: p.phase === 'warm' ? Math.min(.45, p.t * .5) : p.phase === 'up' ? 1 : .6, got: p.prize, pole: poleSlice } };

// ---- your hand ----
function onCursor(c) {
  cur = c; if (!pet || !view || away) return;
  if (opt.lure) { lure(); kick() }
  if (mate?.held || world.ball?.held) { if (c.down) { mate?.drag(Math.max(view.x + 40, Math.min(view.x + view.w - 40, c.x)), c.y); world.ball?.drag(c.x, c.y) } else if (performance.now() - pressed > 90) letGo(); return kick() }
  if (pet.held || tree.grab) { if (c.down) { if (pet.held) pet.drag(c.x, c.y); else dragTree(c.x) } else if (performance.now() - pressed > 90) letGo(); return }
  const on = touching(c.x, c.y), any = on || onBall(c.x, c.y) || onMate(c.x, c.y) || onTree(c.x, c.y); if (any !== solid) { solid = any; host.solid(any) } stage.style.cursor = any ? 'grab' : '';
  if (!on || c.down) { last = null; return }
  const a = toHim(c.x, c.y), q = [(a.x + BOX.x) * 2, (a.y + BOX.y) * 2]; if (last) { kick(); stroke(fur, last[0], last[1], q[0], q[1]); const d = Math.hypot(q[0] - last[0], q[1] - last[1]); if (d) { fur.pet = Math.min(1, fur.pet + d / 2600); fur.lean += (Math.max(-1, Math.min(1, a.x / 80)) - fur.lean) * .2; if (fur.pet > .25 && pet.mode === 'walk') pet.set('stand', 4); if (fur.pet > .4) pet.comfort(); if (fur.pet > .25 && in3d() && pet.mode === 'sit' && !pet.dazed) pet.set('stand', 3); if (fur.pet > .25 && (pet.mode === 'stand' || pet.mode === 'sit')) pet.plan = Math.max(pet.plan, pet.t + 1.5) } } last = q;
}
let pressed = 0;
addEventListener('pointerdown', e => { if (e.target.closest?.('.bar, .win b') || e.button || !pet || pet.held || away) return; const { x, y } = cur;
  if (onBall(x, y) || (!touching(x, y) && onMate(x, y))) { stage.setPointerCapture?.(e.pointerId); pressed = performance.now(); if (onBall(x, y)) world.ball.grab(x, y); else { mate.poke(); mate.grab(x, y) } stage.style.cursor = 'grabbing'; return kick() }
  const him = touching(x, y); if (!him && !onTree(x, y)) return; stage.setPointerCapture?.(e.pointerId); pressed = performance.now(); if (!him) { tree.grab = { off: x - world.bamboo.x }; tree.x = world.bamboo.x; stage.style.cursor = 'grabbing'; return kick() } pet.poke(); pet.grab(x, y); kick(); last = null; stage.style.cursor = 'grabbing' });
const letGo = () => { if (world.ball?.held) { world.ball.release(); stage.style.cursor = ''; return kick() } if (mate?.held) { mate.release(mateWorld()); stage.style.cursor = ''; return kick() } if (tree.grab) { tree.grab = null; stage.style.cursor = ''; host.save({ bambooAt: opt.bambooAt }); return kick() } if (!pet?.held) return; pet.release(world); kick(); stage.style.cursor = '' };
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
addEventListener('contextmenu', e => { e.preventDefault(); if (pet && (touching(cur.x, cur.y) || onBall(cur.x, cur.y) || onMate(cur.x, cur.y) || onTree(cur.x, cur.y))) host.menu() });

// ---- the desktop around him ----
let placing = false;
async function showOn(s) { if (placing) return; placing = true; await host.place(s); view = s; placing = false; plant(); pole.animate([{ opacity: 0 }, { opacity: 1 }], 350) }
const screenOf = (x, y) => { const m = p => Math.max(p.x - x, 0, x - p.x - p.w) + Math.max(p.y - y, 0, y - p.y - p.h); return world.screens.reduce((a, b) => m(b) < m(a) ? b : a) };
function onWorld(w) {
  world.screens = w.screens; world.windows = w.windows; if (!w.screens.length) return;
  if (!pet) { const s = w.screens[0]; pet = new Pet({ x: s.x + s.w * .55, y: s.y + s.h * .3, size: opt.size, speed: opt.speed, style: opt.style }); globalThis.panda = { pet, get mate() { return mate }, duo, world, fur, opt, apply, act, visits, smoke, get away() { return away } }; come(); return }
  if (away) return;
  if (pet.on) { awake = performance.now() + 400; kick() }
  const now = w.screens.find(s => s.x === view?.x && s.y === view?.y && s.w === view?.w && s.h === view?.h && s.floor === view?.floor); if (!now) showOn(screenOf(pet.x, pet.y - 80));
}
async function apply(o) {
  if (o.style === '3d') await load3d(); const before = JSON.stringify([opt.size, opt.bamboo, opt.bambooAt, opt.style]); Object.assign(opt, o); opt.friend = yes(opt.friend); opt.sound = opt.sound !== false && opt.sound !== 'false'; host.panels(opt.panels); if (!pet) return;
  pet.resize(opt.size); pet.speed = opt.speed; pet.build = BUILD[opt.style]; if (view) { if (JSON.stringify([opt.size, opt.bamboo, opt.bambooAt, opt.style]) !== before) plant(); lure() } watched = '';
  if (opt.every !== visits.every || opt.stay !== visits.stay) { visits.plan(opt.every, opt.stay, Date.now()); if (away) { if (opt.every) host.away(visits.wait(Date.now())); else host.call() } }
  kick();
}
function act(a) {
  if (!pet) return; if (a === 'come') return come(); if (a === 'bye') return goodbye();
  if (a === 'lure') { apply({ lure: !opt.lure }); host.save({ lure: opt.lure }); if (away) come(); return }
  if (a === 'ball') { if (away) come().then(() => ball(true)); else { ball(); kick() } return }
  if (a === 'wrestle') { const o = { friend: true, lure: false, style: '2d' }; host.save(o); apply(o).then(async () => { if (away) await come(); if (mate) duo.stop(pet, mate); if (world.ball) world.ball.fun = 0; pet.ask('sit', world); duo.ask('wrestle'); kick() }); return }
  if (a === 'sound' || a === 'friend') { const o = { [a]: !opt[a] }; apply(o); host.save(o); return }
  if (away) { come(a); return } bye = false; pet.ask(a, world); kick();
}

// ---- his visits: he comes with a puff, plays, says goodbye and is gone until next time ----
const visits = new Visits({ every: opt.every, stay: opt.stay }), smoke = new Smoke(stage), bubble = $('#say'); let away = true, bye = false, said = '';
async function come(then = 'wave') {
  const s = cur.x > -9000 ? screenOf(cur.x, cur.y) : world.screens[0], moved = s !== view; visits.come(Date.now()); visible = true; bye = false;
  if (!away && !moved) { if (pet.held) return; pet.ask(then, world); return kick() }          // already here: he just says hi
  if (moved) await showOn(s);
  const x = view.x + view.w * (.3 + .4 * Math.random()); pet.arrive(x, view.floor, then); away = false; stage.classList.remove('gone'); was = ''; prev = performance.now(); fur.pet = 0; watched = '';
  smoke.bomb(x - view.x, view.floor - view.y - 150 * pet.s, pet.s); kick();
}
function goodbye() { if (away || !pet || pet.held) return; bye = true; pet.dazed = false; lure(); if (pet.mode === 'climb' || pet.mode === 'slide' || !pet.on) pet.ask('wave', world); else pet.wave(); kick() }
function vanish() { part(); ball(false); away = true; bye = false; stage.classList.add('gone'); if (solid) { solid = false; host.solid(false) } smoke.bomb(pet.x - view.x, pet.y - view.y - 140 * pet.s, pet.s) }
function talk() {
  const text = pet.mode !== 'wave' || away ? '' : bye ? 'Bye bye! See you soon!' : 'Hi! Let\u2019s play!'; if (text !== said) { said = text; if (text) bubble.textContent = text; bubble.classList.toggle('on', !!text) }
  if (text) bubble.style.transform = `translate(${Math.max(90, Math.min(view.w - 90, pet.x - view.x))}px,${Math.max(50, pet.y - view.y - 318 * pet.s)}px) translate(-50%,-100%)`;
}


// Only one screen can be drawn at a time, so he walks out of one completely and then comes in from the edge of the next, as if behind the frame.
function cross() {
  const s = screenOf(pet.held ? pet.held.tx : pet.x, pet.held ? pet.held.ty : pet.y - 80); if (s.x === view.x && s.y === view.y) return; if (pet.held) return showOn(s);
  const w = 125 * pet.s, right = s.x >= view.x + view.w - 4, left = s.x + s.w <= view.x + 4;
  if (right) { if (pet.x < s.x + w) return; pet.shift(s.x - w + 2, world) } else if (left) { if (pet.x > s.x + s.w - w) return; pet.shift(s.x + s.w + w - 2, world) }
  showOn(s);
}

// ---- drawing ----
// he is drawn at full speed only while something moves; asleep, the app itself is nearly asleep too
let raf = 0, timer = 0, awake = 0;
function kick() { clearTimeout(timer); if (!raf && visible) raf = requestAnimationFrame(frame) }
let prev = 0, drawn = 0, was = '', mix = 1, watched = '', watchAt = 0;
const RATE = { wave: 40, cry: 40, sleep: 10, sit: 20, stand: 20, eat: 30 };
function frame(ms) {
  raf = 0; if (!visible) return; if (!view || placing) { prev = ms; return kick() }
  if (away) { smoke.step(Math.min(.05, (ms - prev) / 1000)); prev = ms; if (smoke.busy) return kick(); visible = false; host.away(visits.leave(Date.now())); return }
  const busy = world.ball?.moving || mate?.held || (mate && !RATE[mate.mode]) || fur.live || mix < 1 || fur.hearts.length || Math.abs(pet.squash) > .004 || tree.grab || tree.tilt || smoke.busy || ms < awake, rate = !busy && RATE[pet.mode]; if (rate) timer = setTimeout(kick, 1000 / rate - 8); else kick(); if (ms - drawn < 11) return;
  world.hour = hourNow(); const dt = Math.min(.1, Math.max(0, (ms - prev) / 1000)), t = ms / 1000; prev = drawn = ms; if (opt.lure) lure(); pet.step(dt, world); sway(dt);
  smoke.step(dt); for (const p of pet.puffs.splice(0)) p.trail ? smoke.trail(p.x - view.x, p.y - view.y, pet.s) : smoke.dust(p.x - view.x, p.y - view.y, pet.s, p.power);
  if (bye && pet.held) { bye = false; visits.until = Date.now() + 6e4 } if (bye && pet.mode === 'wave' && pet.t > 2.5) { vanish(); return talk() }
  if (!bye && visits.due(Date.now(), pet.held || tree.grab || fur.pet > .3)) goodbye();
  cross(); talk(); rollBall(dt); friendStep(dt, t); hear(pet, ears);
  const name = look(), key = name + (FLIP.has(name) ? pet.dir : ''); if (key !== was) { if (was) { const o = old.getContext('2d'); o.clearRect(0, 0, W, H); o.drawImage(body, 0, 0, W, H); old.hidden = false; old.style.transform = body.style.transform; mix = 0 } was = key; fur.F.fill(0); fur.live = 0; last = null } mix = Math.min(1, mix + dt / .13); if (mix === 1) old.hidden = true; else old.style.opacity = 1 - mix; detail(fur.live ? 2 : Math.max(.6, Math.min(2, pet.s * (devicePixelRatio || 1) * 1.25)));
  fur.wear = outfit(opt, new Date().getMonth());
  const toy = world.ball, eye = toy ? toHim(toy.x, toy.y - toy.r) : toHim(cur.x, cur.y), dx = eye.x, dy = eye.y + 190, d = Math.max(200, Math.hypot(dx, dy)), near = d < 1400 ? 1 : 0;
  settle(fur, Math.min(dt, .033)); fur.pet = Math.max(0, fur.pet - dt * .16); if (fur.pet < .02) fur.lean *= .95;
  paper(h);
  (in3d() ? pose3d : pose)(name, h, args(pet, name, t, [dx / d * near, dy / d * near]), fur);
  if (pet.mode !== 'sit') pet.dazed = false;
  paper(g); if (pet.on && pet.mode !== 'roll') { g.globalAlpha = mix; shadow(g, { sleep: 140, eat: 120, sit: 120, dizzy: 120, cry: 120 }[name] || 88); g.globalAlpha = 1 } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fur.live && ruffle ? ruffle(fur) : layer, 0, 0);
  stale = true;
  const spin = pet.dazed || name === 'dizzy', extra = name === 'sleep' || spin || fur.pet > .5 || fur.hearts.length > 0; fx.hidden = !extra; if (extra) paper(gf); if (name === 'sleep') zzz(gf, pet.dir > 0 ? -48 : 48, -168, t); if (spin) stars(gf, 0, -292, t); if (extra) hearts(gf, fur, dt);
  const m = matrix(), at = `translate(${-BOX.x}px,${-BOX.y}px)`; body.style.transform = `${m} ${at}`; fx.style.transform = `translate(${pet.x - view.x}px,${pet.y - view.y}px) scale(${pet.s}) ${at}`;
  if (ms - watchAt > 100) { watchAt = ms; const r = 200 * pet.s + 60, f = !!pet.held || !!pet.on?.id.startsWith('win'), toy = opt.lure || !!world.ball, k = [pet.x / 20 | 0, pet.y / 20 | 0, f, toy].join(); if (k !== watched) { watched = k; host.watch({ x: pet.x - r, y: pet.y - 300 * pet.s - 60, w: 2 * r, h: 300 * pet.s + 120 }, f, toy) } if (!pet.held && !tree.grab && cur.x > -9000) onCursor({ ...cur }) }
}

await Promise.all([loadParts(), in3d() && load3d()]);
await Promise.all([host.onWorld(onWorld), host.onCursor(onCursor), host.onAction(act), host.onSettings(apply)]);
host.panels(opt.panels === true);
await host.start();
