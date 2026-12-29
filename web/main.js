import { Pet, BUILD } from './pet.js';
import { loadParts, pose, paintBamboo, paintLure, shadow, zzz, stars, BOX, POLE_X, LURE } from './draw.js';
import { load3d, pose3d, paintBamboo3d, bamboo3dHeight } from './draw3d.js';
import { furShader, furState, stroke, settle, hearts } from './fur.js';
import { Smoke } from './smoke.js';
import { Visits } from './visits.js';
import { host, screenIndex } from './host.js';
import { Ball, Duo } from './play.js';
import { outfit, paintBall, paintScuffle } from './wear.js';
import { voice } from './sound.js';

const $ = q => document.querySelector(q), W = BOX.w * 2, H = BOX.h * 2, canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const stage = $('#stage'), body = $('#panda'), old = $('#before'), fx = $('#fx'), pole = $('#bamboo'), stalk = $('#lure');
for (const c of [body, old, fx]) { c.width = W; c.height = H }
let K = 2;   // pixels per design unit: only what the screen can show, full detail while his fur is being stroked
function detail(k) { if (Math.abs(k - K) < .01) return; K = k; for (const c of [body, layer, fx]) { c.width = Math.round(BOX.w * k); c.height = Math.round(BOX.h * k) } }
const paper = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(K, 0, 0, K, BOX.x * K, BOX.y * K) };
const g = body.getContext('2d'), gf = fx.getContext('2d'), layer = canvas(), h = layer.getContext('2d'), tiny = Object.assign(document.createElement('canvas'), { width: 66, height: 80 }).getContext('2d', { willReadFrequently: true });
const fur = { ...furState(), l: layer }, ruffle = furShader();
const opt = { size: 180, speed: 1, bamboo: true, bambooAt: .82, style: '2d', lure: false, panels: false, every: 60, stay: 5, sound: true, friend: false, calm: false, bambooScreen: 0, hat: 'auto', scarf: 'auto', ...await host.settings() }; for (const k of ['size', 'speed', 'bambooAt', 'every', 'stay']) opt[k] = +opt[k]; opt.bamboo = opt.bamboo !== false && opt.bamboo !== 'false'; opt.lure = opt.lure === true || opt.lure === 'true';
const follower = screenIndex > 0;      // one window per screen: the first one runs him, the others only draw what it sends
const yes = v => v === true || v === 'true'; opt.calm = yes(opt.calm); opt.bambooScreen = +opt.bambooScreen || 0; opt.sound = opt.sound !== false && opt.sound !== 'false'; opt.friend = yes(opt.friend);
const in3d = () => opt.style === '3d';
const hourNow = () => { const h = new URLSearchParams(location.search).get('hour'); return h === null ? new Date().getHours() : +h };

const world = { screens: [], windows: [], bamboo: null, lure: null }; let pet = null, view = null, cur = { x: -9999, y: -9999, down: false }, last = null, solid = false, visible = true;

// ---- the tall bamboo: half a screen high, on the floor of the screen where you left it ----
const treeScreen = () => world.screens[Math.min(opt.bambooScreen, world.screens.length - 1)];
function plant() {
  if (!pet || !world.screens.length) return; const home = treeScreen(), s = pet.s;
  if (!opt.bamboo) world.bamboo = null; else { const U = in3d() ? bamboo3dHeight(home.h * .5 / s) : home.h * .5 / s; world.bamboo = Object.assign(world.bamboo || {}, { x: home.x + home.w * opt.bambooAt, y: home.floor, h: U * s }) }
  drawTree();
}
let treeKey = '';
function drawTree() {
  const b = world.bamboo; if (!pet || !view) return; const s = pet.s, k = Math.min(2, devicePixelRatio || 1); pole.hidden = !b;
  const key = [s, opt.style, b?.h, k].join(); if (key === treeKey) return b && placeTree(); treeKey = key;
  stalk.width = stalk.height = 260 * s * k; stalk.style.width = stalk.style.height = 260 * s + 'px'; const l = stalk.getContext('2d'); l.setTransform(s * k, 0, 0, s * k, 60 * s * k, 40 * s * k); paintLure(l);
  if (!b) return; const U = b.h / s, w = in3d() ? 402 : 300, head = in3d() ? 60 : 10; pole.units = { w, h: U + head }; pole.width = w * s * k; pole.height = (U + head + 10) * s * k;
  Object.assign(pole.style, { width: w * s + 'px', height: (U + head + 10) * s + 'px', transformOrigin: `50% ${(U + head) * s}px` });
  const c = pole.getContext('2d'); c.setTransform(s * k, 0, 0, s * k, w * s * k / 2, (U + head) * s * k); shadow(c, 34); if (in3d()) paintBamboo3d(c, U); else paintBamboo(c, U); placeTree();
}
const poleSlice = c => { if (!pole.units || !pet.pole) return; const b = pet.pole, u = pole.units; c.save(); c.translate(POLE_X, (b.y - pet.y) / pet.s); if (pet.dir > 0) c.scale(-1, 1); c.beginPath(); c.rect(-15.5, -u.h, 31, u.h + 10); c.clip(); c.drawImage(pole, -u.w / 2, -u.h, u.w, u.h + 10); c.restore() };

// it can be moved: hold the trunk and drag. It leans a little while it moves, unless he is on it.
const tree = { grab: null, x: 0, tilt: 0, v: 0, shown: 0 };
const placeTree = () => { const b = world.bamboo, u = pole.units; if (b) pole.style.transform = `translate(${b.x - view.x - u.w * pet.s / 2}px,${b.y - view.y - u.h * pet.s}px) rotate(${tree.tilt}rad)` };
const onTree = (x, y) => { const b = world.bamboo; return !!b && Math.abs(x - b.x) < Math.max(10, 16 * pet.s) && y < b.y && y > b.y - b.h };
function dragTree(x, y) { const m = 90 * pet.s, to = screenOf(x, y), at = Math.max(to.x + m, Math.min(to.x + to.w - m, x - tree.grab.off)); opt.bambooScreen = world.screens.indexOf(to); opt.bambooAt = (at - to.x) / to.w; plant(); kick() }
function sway(dt) {
  const b = world.bamboo; if (!b) return; const vx = dt ? (b.x - tree.x) / dt : 0; tree.x = b.x; const goal = pet.pole ? 0 : Math.max(-.09, Math.min(.09, -vx / 9000));
  if (pet.pole) tree.tilt = tree.v = 0; else for (let i = 0; i < 4; i++) { tree.v += ((goal - tree.tilt) * 150 - tree.v * 5) * dt / 4; tree.tilt += tree.v * dt / 4 }
  if (!tree.grab && Math.abs(tree.tilt) + Math.abs(tree.v) < .002) tree.tilt = tree.v = 0;
  if (tree.shown !== tree.tilt) { tree.shown = tree.tilt; placeTree() }
}

// ---- the bamboo cursor: a stalk hanging from your pointer ----
let lostAt = 0, lured = false;
function lure() {
  const somewhere = world.screens.some(q => cur.x >= q.x && cur.x < q.x + q.w && cur.y >= q.y && cur.y < q.y + q.h), busy = pet.held || tree.grab || bye || away, now = performance.now(); if (somewhere) lostAt = now;
  world.lure = opt.lure && !busy && cur.x > -9000 && now - lostAt < 8000 ? { x: cur.x + LURE.x * pet.s, y: cur.y + LURE.y * pet.s } : null;      // he remembers where it went for a while
  lured = !!world.lure && !pet.nibble && !pet.prize;
}
const inView = (x, y) => x >= view.x && x < view.x + view.w && y >= view.y && y < view.y + view.h;
function drawLure() { stalk.hidden = !lured || !inView(cur.x, cur.y); if (!stalk.hidden) stalk.style.transform = `translate(${cur.x - view.x - 60 * pet.s}px,${cur.y - view.y - 40 * pet.s}px)` }

// ---- his place on the screen ----
const pivot = p => p.mode === 'roll' || p.mode === 'jet' ? [0, -140] : p.mode === 'wrestle' ? [0, -90] : [p.grip.x, p.grip.y];
function matrix(p = pet) {
  const s = p.s, [px, py] = pivot(p), q = p.squash, deg = p.rot * 180 / Math.PI;
  return new DOMMatrix().translate(p.x - view.x, p.y - view.y - (p.lift || 0)).scale(1 + q * .6, 1 - q).translate(px * s, py * s).rotate(deg).translate(-px * s, -py * s).scale(p.dir > 0 && FLIP.has(look(p)) ? -s : s, s);
}
const FLIP = new Set(['walk', 'climb', 'slide', 'sleep', 'hug', 'paw']);
const look = (p = pet) => p.mode === 'held' ? p.hold : p.mode === 'fall' ? 'held' : p.mode === 'roll' ? 'sit' : p.mode === 'wrestle' ? (p.lift > 12 * p.s ? 'held' : 'wave') : p.mode === 'sneak' ? (p.creeping ? 'walk' : 'stand') : p.mode === 'yawn' && in3d() ? 'stand' : p.mode;
const toHim = (x, y) => matrix().inverse().transformPoint(new DOMPoint(x - view.x, y - view.y));
let stale = true;
function touching(x, y) { if (Math.hypot(x - pet.x, y - pet.y + 150 * pet.s) > 260 * pet.s) return false; if (stale) { stale = false; tiny.clearRect(0, 0, 66, 80); tiny.drawImage(layer, 0, 0, 66, 80) } const p = toHim(x, y), a = (p.x + BOX.x) / 5 | 0, b = (p.y + BOX.y) / 5 | 0; return a >= 0 && b >= 0 && a < 66 && b < 80 && tiny.getImageData(a, b, 1, 1).data[3] > 40 }

// ---- the ball ----
const ballEl = $('#ball'); let drawnBall = '';
function ball(on = !world.ball) {
  if (!on) { world.ball = null; return }
  const q = screenOf(pet.x, pet.y - 80), side = pet.x - q.x > q.w / 2 ? -1 : 1; world.ball = new Ball({ x: pet.x + side * 260 * pet.s, y: q.y + q.h * .3, r: 34 * pet.s }); world.ball.vx = -side * 220; drawnBall = '';
}
function rollBall(dt) {
  const b = world.ball; if (!b) return; const hard = b.step(dt, world); if (hard > 250) say('boing'); if (hard > 700) puff('dust', b.x, b.y, pet.s, .2);
}
function drawBall() {
  const b = world.ball; ballEl.hidden = !b; if (!b) return; const k = Math.min(2, devicePixelRatio || 1), d = Math.ceil(b.r * 2), key = `${d} ${b.turn.toFixed(2)}`;
  if (key !== drawnBall) { drawnBall = key; ballEl.width = ballEl.height = d * k; Object.assign(ballEl.style, { width: d + 'px', height: d + 'px' }); const c = ballEl.getContext('2d'); c.setTransform(k, 0, 0, k, d / 2 * k, d / 2 * k); paintBall(c, b.r, b.turn) }
  ballEl.style.transform = `translate(${b.x - view.x - d / 2}px,${b.y - view.y - d}px)`;
}
const onBall = (x, y) => { const b = world.ball; return !!b && Math.hypot(x - b.x, y - b.y + b.r) < Math.max(14, b.r * 1.25) };

// ---- the second panda (2D only) ----
const mateEl = $('#friend'), mateLayer = canvas(), mateFur = { ...furState(), l: mateLayer, wear: { hat: 'bow', scarf: 'none' } }, duo = new Duo(); let mate = null;
mateEl.width = W; mateEl.height = H;
const mateWorld = () => ({ screens: world.screens, windows: world.windows, bamboo: null, lure: null, ball: world.ball, hour: world.hour, calm: world.calm });
function join() {
  mate ||= new Pet({ size: opt.size * .82, speed: opt.speed }); mate.resize(opt.size * .82); mate.speed = opt.speed;
  const q = screenOf(pet.x, pet.y - 80), x = Math.max(q.x + 80, Math.min(q.x + q.w - 80, pet.x + (pet.x - q.x > q.w / 2 ? -1 : 1) * 320 * pet.s)); mate.arrive(x, q.floor, 'wave'); puff('bomb', x, q.floor - 150 * mate.s, mate.s);
}
function part() { if (!mate) return; puff('bomb', mate.x, mate.y - 140 * mate.s, mate.s); duo.stop(pet, mate); mate = null }
function friendStep(dt, t) {
  const wanted = opt.friend && !in3d(); if (!wanted) return part(); if (!mate) join();
  mate.step(dt, mateWorld()); if (duo.wanted) gather(); if (!pet.held && !mate.held) duo.step(dt, pet, mate, world);
  for (const p of mate.puffs.splice(0)) puff('dust', p.x, p.y, mate.s, p.power);
  const f = duo.fight; if (f) { const n = Math.floor(f.t / .4); if (n !== punch) { punch = n; say(n % 2 ? 'thud' : 'squeak', n % 4 ? 1.1 : 1.45) } }
  hear(mate, mateEars, 1.3);
}
function drawMate(dt, t) {
  mateEl.hidden = !mate || !near(mate); if (mateEl.hidden) return;
  const name = look(mate), c = mateLayer.getContext('2d'), m = mateEl.getContext('2d'), k = Math.max(.6, Math.min(2, mate.s * (devicePixelRatio || 1) * 1.25));
  for (const el of [mateLayer, mateEl]) if (el.width !== Math.round(BOX.w * k)) { el.width = Math.round(BOX.w * k); el.height = Math.round(BOX.h * k) }
  const set = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(k, 0, 0, k, BOX.x * k, BOX.y * k) };
  mateFur.angry = mate.mode === 'wrestle'; mateFur.pet = Math.max(0, mateFur.pet - dt * .16);
  set(c); pose(name, c, args(mate, name, t + 1.7, [0, 0]), mateFur);
  set(m); if (mate.on && mate.mode !== 'roll' && mate.mode !== 'wrestle') shadow(m, { sleep: 140, eat: 120, sit: 120 }[name] || 88); m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(mateLayer, 0, 0);
  if (name === 'sleep') { m.setTransform(k, 0, 0, k, BOX.x * k, BOX.y * k); zzz(m, mate.dir > 0 ? -48 : 48, -168, t) }
  if (mateFur.pet > .3 || mateFur.hearts.length) { m.setTransform(k, 0, 0, k, BOX.x * k, BOX.y * k); hearts(m, mateFur, dt) }
  mateEl.style.transform = `${matrix(mate)} translate(${-BOX.x}px,${-BOX.y}px)`;
}
const onMate = (x, y) => { if (!mate) return false; const p = matrix(mate).inverse().transformPoint(new DOMPoint(x - view.x, y - view.y)); return (p.x / 100) ** 2 + ((p.y + 135) / 140) ** 2 < 1 };

// ---- the fight: a dust cloud over them, then one of them wants to be patted ----
const scuffleEl = $('#scuffle'), patEl = $('#pat'); let cloud = 0, punch = 0, thanks = 0, patted = 0, patAt = null;
let brawlAt = null, lastT = 0;
function drawFight(dt, t) {
  const f = fight; cloud = Math.max(0, Math.min(1, cloud + (f ? dt * 5 : -dt * 3))); if (f) brawlAt = f;
  scuffleEl.hidden = !cloud || !brawlAt; if (scuffleEl.hidden) return;
  const s = pet.s, k = Math.min(1.5, devicePixelRatio || 1), w = 560, ht = 360; if (scuffleEl.width !== Math.round(w * s * k)) { scuffleEl.width = Math.round(w * s * k); scuffleEl.height = Math.round(ht * s * k); Object.assign(scuffleEl.style, { width: w * s + 'px', height: ht * s + 'px' }) }
  const c = scuffleEl.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, scuffleEl.width, scuffleEl.height); c.setTransform(s * k, 0, 0, s * k, w / 2 * s * k, 330 * s * k); paintScuffle(c, t, cloud); scuffleEl.style.transform = `translate(${brawlAt.mid - view.x - w / 2 * s}px,${brawlAt.y - view.y - 330 * s}px)`;
}
let patNote = null;
// after a fight: who wants to be patted, and the thank you
function patNeeds(t) {
  const c = duo.crier; let text = '';
  if (c) { if (c.mode === 'cry') text = 'Pat me, please \u{1F97A}'; else if (c.comforted) { if (!thanks) { thanks = t + 2; (c === pet ? fur : mateFur).pet = 1; say('squeak', 1.3) } text = 'Thank you \u{1F49A}'; if (t > thanks) { duo.crier = null; thanks = 0; text = '' } } else duo.crier = null }
  patNote = text ? { text, hand: c.mode === 'cry', x: c.x, y: c.y, s: c.s, mate: c === mate } : null;
}
// a bubble over somebody, on the screen he is on
function bubbleOn(el, b) {
  const here = b && screenOf(b.x, b.y - 80) === view; if (el === bubble) bubble.classList.toggle('on', !!here); else el.hidden = !here; if (!here) return;
  el.style.transform = `translate(${Math.max(90, Math.min(view.w - 90, b.x - view.x))}px,${Math.max(50, b.y - view.y - 318 * b.s)}px) translate(-50%,-100%)`;
}
function drawBubbles() {
  if (note) bubble.textContent = note.text; bubbleOn(bubble, note);
  if (patNote) { patEl.firstChild.textContent = patNote.text; patEl.lastChild.hidden = !patNote.hand } bubbleOn(patEl, patNote);
}
// moving the mouse to and fro over the crying second panda (the first one is patted by stroking his fur)
function pat(c) {
  if (!mate || mate.mode !== 'cry' || c.down || !onMate(c.x, c.y)) return void (patAt = null);
  if (patAt) patted += Math.hypot(c.x - patAt.x, c.y - patAt.y); patAt = { x: c.x, y: c.y }; kick(); if (patted > 500 * mate.s) { patted = 0; mate.comfort() }
}
// you asked for a wrestle: wake them up and bring the second one to wherever the first is
function gather() {
  if (!pet.on || !mate.on || mate.held) return;
  if (mate.on.id !== pet.on.id) { const x = Math.max(pet.on.x0, Math.min(pet.on.x1, pet.x + (pet.x - pet.on.x0 > pet.on.x1 - pet.x ? -1 : 1) * 220 * pet.s)); Object.assign(mate, { x, y: pet.y, on: pet.on, vx: 0, vy: 0 }); mate.set('stand', 5); smoke.bomb(x - view.x, pet.y - view.y - 140 * mate.s, mate.s) }
  for (const p of [pet, mate]) if (['sleep', 'eat', 'yawn', 'cry', 'dizzy'].includes(p.mode)) p.set('stand', 5); else p.dazed = false;
}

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
  if (follower) return draws(c);
  if (opt.lure) { lure(); kick() }
  if (mate?.held || world.ball?.held) { if (c.down) { mate?.drag(c.x, c.y); world.ball?.drag(c.x, c.y) } else if (performance.now() - pressed > 90) letGo(); return kick() }
  if (pet.held || tree.grab) { if (c.down) { if (pet.held) pet.drag(c.x, c.y); else dragTree(c.x, c.y) } else if (performance.now() - pressed > 90) letGo(); return }
  draws(c); pat(c);
}
// what this window does with the mouse: take clicks only over him and his things, and comb his fur
function draws(c) {
  const on = touching(c.x, c.y), any = on || onBall(c.x, c.y) || onMate(c.x, c.y) || onTree(c.x, c.y); if (!pet.held && !tree.grab) { if (any !== solid) { solid = any; host.solid(any) } stage.style.cursor = any ? 'grab' : '' }
  if (!on || c.down || pet.held) { last = null; return }
  const a = toHim(c.x, c.y), q = [(a.x + BOX.x) * 2, (a.y + BOX.y) * 2]; if (last) { kick(); stroke(fur, last[0], last[1], q[0], q[1]); const d = Math.hypot(q[0] - last[0], q[1] - last[1]); if (d && !follower) { fur.pet = Math.min(1, fur.pet + d / 2600); fur.lean += (Math.max(-1, Math.min(1, a.x / 80)) - fur.lean) * .2; if (fur.pet > .25 && pet.mode === 'walk') pet.set('stand', 4); if (fur.pet > .4) pet.comfort(); if (fur.pet > .25 && in3d() && pet.mode === 'sit' && !pet.dazed) pet.set('stand', 3); if (fur.pet > .25 && (pet.mode === 'stand' || pet.mode === 'sit')) pet.plan = Math.max(pet.plan, pet.t + 1.5) } } last = q;
}
let pressed = 0;
// a click on him or his things; the other windows pass theirs on to here
function press(x, y) {
  if (!pet || pet.held || away) return;
  if (onBall(x, y) || (!touching(x, y) && onMate(x, y))) { pressed = performance.now(); if (onBall(x, y)) world.ball.grab(x, y); else { mate.poke(); mate.grab(x, y) } stage.style.cursor = 'grabbing'; return kick() }
  const him = touching(x, y); if (!him && !onTree(x, y)) return; pressed = performance.now(); if (!him) { tree.grab = { off: x - world.bamboo.x }; tree.x = world.bamboo.x; stage.style.cursor = 'grabbing'; return kick() } pet.poke(); pet.grab(x, y); kick(); last = null; stage.style.cursor = 'grabbing';
}
addEventListener('pointerdown', e => { if (e.target.closest?.('.bar, .win b') || e.button || !pet) return; stage.setPointerCapture?.(e.pointerId); if (follower) host.send({ press: [cur.x, cur.y] }); else press(cur.x, cur.y) });
const letGo = () => { if (follower) return; if (world.ball?.held) { world.ball.release(); stage.style.cursor = ''; return kick() } if (mate?.held) { mate.release(mateWorld()); stage.style.cursor = ''; return kick() } if (tree.grab) { tree.grab = null; stage.style.cursor = ''; host.save({ bambooAt: opt.bambooAt, bambooScreen: opt.bambooScreen }); return kick() } if (!pet?.held) return; pet.release(world); kick(); stage.style.cursor = '' };
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
addEventListener('contextmenu', e => { e.preventDefault(); if (pet && (touching(cur.x, cur.y) || onBall(cur.x, cur.y) || onMate(cur.x, cur.y) || onTree(cur.x, cur.y))) host.menu() });

// ---- the desktop around him ----
const screenOf = (x, y) => { const m = p => Math.max(p.x - x, 0, x - p.x - p.w) + Math.max(p.y - y, 0, y - p.y - p.h); return world.screens.reduce((a, b) => m(b) < m(a) ? b : a) };
let screensKey = '';
function onWorld(w) {
  world.screens = w.screens; world.windows = w.windows; if (!w.screens.length) return;
  const key = JSON.stringify(w.screens), changed = key !== screensKey; screensKey = key; view = w.screens[0];
  if (changed) host.overlays(w.screens);
  if (!pet) { pet = new Pet({ x: view.x + view.w * .55, y: view.y + view.h * .3, size: opt.size, speed: opt.speed, style: opt.style }); debug(); plant(); come(); return }
  if (changed) plant();
  if (!away && pet.on) { awake = performance.now() + 400; kick() }
}
const debug = () => globalThis.panda = { get pet() { return pet }, get mate() { return mate }, get away() { return away }, get view() { return view }, duo, world, fur, opt, apply, act, visits, smoke };
async function apply(o) {
  if (o.style === '3d') await load3d(); const before = JSON.stringify([opt.size, opt.bamboo, opt.bambooAt, opt.bambooScreen, opt.style]); Object.assign(opt, o); opt.friend = yes(opt.friend); opt.calm = yes(opt.calm); opt.sound = opt.sound !== false && opt.sound !== 'false'; host.panels(opt.panels); if (!pet) return;
  pet.resize(opt.size); pet.speed = opt.speed; pet.build = BUILD[opt.style]; if (view) { if (JSON.stringify([opt.size, opt.bamboo, opt.bambooAt, opt.bambooScreen, opt.style]) !== before) plant(); lure() } watched = '';
  if (opt.calm && !away) { if (pet.mode === 'climb') pet.ask('sit', world); duo.fight && duo.stop(pet, mate) }
  if (opt.every !== visits.every || opt.stay !== visits.stay) { visits.plan(opt.every, opt.stay, Date.now()); if (away) { if (opt.every) host.away(visits.wait(Date.now())); else host.call() } }
  kick();
}
function act(a) {
  if (!pet) return; if (a === 'come') return come(); if (a === 'bye') return goodbye();
  if (a === 'lure') { apply({ lure: !opt.lure }); host.save({ lure: opt.lure }); if (away) come(); return }
  if (a === 'ball') { if (away) come().then(() => ball(true)); else { ball(); kick() } return }
  if (a === 'wrestle') { const o = { friend: true, lure: false, style: '2d', calm: false }; host.save(o); apply({ ...o, calm: false }).then(async () => { if (away) await come(); if (mate) duo.stop(pet, mate); if (world.ball) world.ball.fun = 0; pet.ask('sit', world); duo.ask('wrestle'); kick() }); return }
  if (a === 'sound' || a === 'friend' || a === 'calm') { const o = { [a]: !opt[a] }; apply(o); host.save(o); return }
  if (away) { come(a); return } bye = false; pet.ask(a, world); kick();
}

// ---- his visits: he comes with a puff, plays, says goodbye and is gone until next time ----
const visits = new Visits({ every: opt.every, stay: opt.stay }), smoke = new Smoke(stage), bubble = $('#say'); let away = true, bye = false, note = null, fight = null, sent = [];
// clouds of dust and smoke, in desktop coordinates, so that every screen can show them
function puff(kind, x, y, s, power) { if (view) smoke[kind](x - view.x, y - view.y, s, power); if (!follower && world.screens.length > 1) sent.push([kind, x, y, s, power]) }
async function come(then = 'wave') {
  const q = cur.x > -9000 ? screenOf(cur.x, cur.y) : world.screens[0]; visits.come(Date.now()); visible = true; bye = false;
  if (!away && screenOf(pet.x, pet.y - 80) === q) { if (pet.held) return; pet.ask(then, world); return kick() }          // already here: he just says hi
  const x = q.x + q.w * (.3 + .4 * Math.random()); pet.arrive(x, q.floor, then); away = false; stage.classList.remove('gone'); was = ''; prev = performance.now(); fur.pet = 0; watched = '';
  puff('bomb', x, q.floor - 150 * pet.s, pet.s); kick();
}
function goodbye() { if (away || !pet || pet.held) return; bye = true; pet.dazed = false; lure(); if (pet.mode === 'climb' || pet.mode === 'slide' || !pet.on) pet.ask('wave', world); else pet.wave(); kick() }
function vanish() { part(); ball(false); away = true; bye = false; note = patNote = null; stage.classList.add('gone'); if (solid) { solid = false; host.solid(false) } puff('bomb', pet.x, pet.y - 140 * pet.s, pet.s); mirror() }
function talk() {
  const text = away ? '' : pet.mode === 'sneak' && !pet.creeping ? 'Shh\u2026 \u{1F92B}' : pet.mode !== 'wave' ? '' : bye ? 'Bye bye! See you soon!' : 'Hi! Let\u2019s play!';
  note = text ? { text, x: pet.x, y: pet.y, s: pet.s } : null;
}
// what the other screens need to draw the same moment
function mirror() {
  if (follower || world.screens.length < 2) return void (sent = []);
  host.mirror(JSON.stringify({ screens: world.screens, windows: [], pet, mate, ball: world.ball, bamboo: world.bamboo, hour: world.hour, tilt: tree.tilt, opt, fur: [fur.pet, fur.lean], matePet: mateFur.pet, away, note, patNote, fight, lured, fx: sent })); sent = [];
}
function onMirror(json) {
  const m = JSON.parse(json); world.screens = m.screens; world.ball = m.ball; world.bamboo = m.bamboo; world.hour = m.hour; view = world.screens[screenIndex]; if (!view) return;
  Object.assign(opt, m.opt); if (in3d()) { load3d(); if (!pose3dReady) return void load3d().then(() => pose3dReady = true) }
  pet ||= (globalThis.panda ||= debug(), new Pet()); Object.assign(pet, m.pet); mate = m.mate && Object.assign(mate || new Pet(), m.mate);
  tree.tilt = m.tilt; [fur.pet, fur.lean] = m.fur; mateFur.pet = m.matePet; ({ away, note, patNote, fight, lured } = m); stage.classList.toggle('gone', away); visible = true;
  for (const f of m.fx) puff(...f); kick();
}
let pose3dReady = false;

// ---- drawing ----
// he is drawn at full speed only while something moves; asleep, the app itself is nearly asleep too
let raf = 0, timer = 0, awake = 0;
function kick() { clearTimeout(timer); if (!raf && visible) raf = requestAnimationFrame(frame) }
let prev = 0, drawn = 0, was = '', mix = 1, watched = '', watchAt = 0;
const RATE = { wave: 40, cry: 40, sleep: 10, sit: 20, stand: 20, eat: 30 };
function frame(ms) {
  raf = 0; if (!visible || !view || !pet) return;
  if (away) { smoke.step(Math.min(.05, (ms - prev) / 1000)); prev = ms; if (smoke.busy) return kick(); visible = false; if (!follower) host.away(visits.leave(Date.now())); return }
  const busy = fight || cloud > 0 || world.ball?.moving || mate?.held || (mate && !RATE[mate.mode]) || fur.live || mix < 1 || fur.hearts.length || Math.abs(pet.squash) > .004 || tree.grab || tree.tilt || smoke.busy || ms < awake, rate = !busy && RATE[pet.mode];
  if (!follower) { if (rate) timer = setTimeout(kick, 1000 / rate - 8); else kick() } else if (smoke.busy || fur.live) kick();
  if (ms - drawn < 11) return; const dt = Math.min(.1, Math.max(0, (ms - prev) / 1000)), t = ms / 1000; prev = drawn = ms;
  if (!follower) { if (!lead(dt, t)) return }
  smoke.step(dt); draw(dt, t); if (!follower) { mirror(); watch(ms) }
}
// one step of his life
function lead(dt, t) {
  world.hour = hourNow(); world.calm = opt.calm; if (opt.lure) lure(); else lured = false; pet.step(dt, world); sway(dt);
  for (const p of pet.puffs.splice(0)) p.trail ? puff('trail', p.x, p.y, pet.s) : puff('dust', p.x, p.y, pet.s, p.power);
  if (bye && pet.held) { bye = false; visits.until = Date.now() + 6e4 } if (bye && pet.mode === 'wave' && pet.t > 2.5) { vanish(); return false }
  if (!bye && visits.due(Date.now(), pet.held || tree.grab || fur.pet > .3)) goodbye();
  talk(); rollBall(dt); friendStep(dt, t); hear(pet, ears); patNeeds(t); fight = duo.fight && { mid: duo.fight.mid, y: pet.y };
  return true;
}
// is any of him on this screen? (the first window always draws him: clicks and strokes are worked out there)
const near = p => !follower || (p.x > view.x - 260 * p.s && p.x < view.x + view.w + 260 * p.s && p.y > view.y - 60 && p.y - 420 * p.s < view.y + view.h);
function draw(dt, t) {
  drawTree(); drawLure(); drawBall(); drawMate(dt, t); drawFight(dt, t); drawBubbles();
  if (!near(pet)) { body.hidden = old.hidden = fx.hidden = true; return } body.hidden = false;
  const name = look(), key = name + (FLIP.has(name) ? pet.dir : ''); if (key !== was) { if (was) { const o = old.getContext('2d'); o.clearRect(0, 0, W, H); o.drawImage(body, 0, 0, W, H); old.hidden = false; old.style.transform = body.style.transform; mix = 0 } was = key; fur.F.fill(0); fur.live = 0; last = null } mix = pet.mode === 'wrestle' ? 1 : Math.min(1, mix + dt / .13); if (mix === 1) old.hidden = true; else old.style.opacity = 1 - mix; detail(fur.live ? 2 : Math.max(.6, Math.min(2, pet.s * (devicePixelRatio || 1) * 1.25)));
  fur.angry = pet.mode === 'wrestle';
  fur.wear = outfit(opt, new Date().getMonth());
  const toy = world.ball, eye = toy ? toHim(toy.x, toy.y - toy.r) : toHim(cur.x, cur.y), dx = eye.x, dy = eye.y + 190, d = Math.max(200, Math.hypot(dx, dy)), seen = d < 1400 ? 1 : 0;
  settle(fur, Math.min(dt, .033)); if (!follower) { fur.pet = Math.max(0, fur.pet - dt * .16); if (fur.pet < .02) fur.lean *= .95 }
  paper(h);
  (in3d() ? pose3d : pose)(name, h, args(pet, name, t, [dx / d * seen, dy / d * seen]), fur);
  if (pet.mode !== 'sit') pet.dazed = false;
  paper(g); if (pet.on && pet.mode !== 'roll' && pet.mode !== 'wrestle') { g.globalAlpha = mix; shadow(g, { sleep: 140, eat: 120, sit: 120, dizzy: 120, cry: 120 }[name] || 88); g.globalAlpha = 1 } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fur.live && ruffle ? ruffle(fur) : layer, 0, 0);
  stale = true;
  const spin = pet.dazed || name === 'dizzy', extra = name === 'sleep' || spin || fur.pet > .5 || fur.hearts.length > 0; fx.hidden = !extra; if (extra) paper(gf); if (name === 'sleep') zzz(gf, pet.dir > 0 ? -48 : 48, -168, t); if (spin) stars(gf, 0, -292, t); if (extra) hearts(gf, fur, dt);
  const m = matrix(), at = `translate(${-BOX.x}px,${-BOX.y}px)`; body.style.transform = `${m} ${at}`; fx.style.transform = `translate(${pet.x - view.x}px,${pet.y - view.y}px) scale(${pet.s}) ${at}`;
}
function watch(ms) {
  if (ms - watchAt <= 100) return; watchAt = ms; const r = 200 * pet.s + 60, f = !!pet.held || !!pet.on?.id.startsWith('win') || world.screens.length > 1 && !!(world.ball?.held || mate?.held), toy = opt.lure || !!world.ball, k = [pet.x / 20 | 0, pet.y / 20 | 0, f, toy].join(); if (k !== watched) { watched = k; host.watch({ x: pet.x - r, y: pet.y - 300 * pet.s - 60, w: 2 * r, h: 300 * pet.s + 120 }, f, toy) } if (!pet.held && !tree.grab && cur.x > -9000) onCursor({ ...cur });
}

await Promise.all([loadParts(), in3d() && load3d().then(() => pose3dReady = true)]);
if (follower) await Promise.all([host.onMirror(onMirror), host.onCursor(c => { if (pet && view) onCursor(c) })]);
else {
  await Promise.all([host.onWorld(onWorld), host.onCursor(onCursor), host.onAction(act), host.onSettings(apply), host.onInput(i => { if (i.press) press(...i.press) })]);
  host.panels(opt.panels === true);
  await host.start();
}
