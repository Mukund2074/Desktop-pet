import { test, expect } from 'bun:test';
import { Pet, surfaces } from './pet.js';
const seeded = (k = 7) => () => (k = k * 16807 % 2147483647) / 2147483647;
const screen = { x: 0, y: 0, w: 1600, h: 1000, floor: 950 };
const W = (o = {}) => ({ screens: [screen], windows: [], bamboo: null, ...o });
const run = (p, w, s, f) => { for (let i = 0; i < s * 60; i++) { p.step(1 / 60, w); if (f && f(i)) return true } return false };
const pet = o => new Pet({ x: 500, y: 300, rnd: seeded(), ...o });

test('falls to the floor and stays there', () => { const p = pet(), w = W(); expect(run(p, w, 3, () => p.on)).toBe(true); expect(p.y).toBe(950); expect(p.on.id).toBe('floor0') });
test('falling time matches gravity', () => { const p = pet(); let n = 0; run(p, W(), 3, i => (n = i, p.bounced || p.on)); expect(n / 60).toBeCloseTo(Math.sqrt(2 * 650 / 2600), 1) });
test('lands on a window and rides it when it moves', () => {
  const win = { id: 1, x: 300, y: 600, w: 500, h: 300 }, p = pet(), w = W({ windows: [win] }); run(p, w, 3, () => p.on); expect(p.on.id).toBe('win1'); p.set('sleep', 99); const x = p.x;
  for (let i = 0; i < 30; i++) { win.x += 5; win.y -= 4; p.step(1 / 60, w) } expect(p.y).toBe(win.y); expect(p.x).toBeCloseTo(x + 150) });
test('falls when the window closes', () => { const w = W({ windows: [{ id: 1, x: 300, y: 600, w: 500, h: 300 }] }), p = pet(); run(p, w, 3, () => p.on); w.windows = []; p.step(1 / 60, w); expect(p.mode).toBe('fall'); run(p, w, 3, () => p.on); expect(p.y).toBe(950) });
test('covered window tops cannot be stood on', () => { const s = surfaces(W({ windows: [{ id: 1, x: 200, y: 400, w: 400, h: 400 }, { id: 2, x: 100, y: 500, w: 800, h: 300 }] })).filter(s => s.id === 'win2'); expect(s.map(q => [q.x0, q.x1])).toEqual([[100, 200], [600, 900]]) });
test('a window without head room is ignored', () => expect(surfaces(W({ windows: [{ id: 1, x: 0, y: 25, w: 1600, h: 900 }] })).length).toBe(1));
test('hangs from the hand, swings, and settles', () => {
  const p = pet(), w = W(); run(p, w, 3, () => p.on); p.grab(p.x, p.y - 100); let far = 0; for (let i = 0; i < 20; i++) { p.drag(500 + i * 25, 500); p.step(1 / 60, w); far = Math.max(far, Math.abs(p.rot)) }
  expect(far).toBeGreaterThan(.3); run(p, w, 5); const g = p.gripAt(); expect(g.x).toBeCloseTo(975, 0); expect(g.y).toBeCloseTo(500, 0); expect(p.rot).toBeCloseTo(0, 1) });
test('can be thrown, never leaves the screen', () => {
  for (const v of [-1, 1]) { const p = pet(), w = W(); p.grab(p.x, p.y); let x = 800; for (let i = 0; i < 8; i++) { x += v * 40; p.drag(x, 400 - i * 10); p.step(1 / 60, w) } p.release(w); expect(Math.sign(p.vx)).toBe(v); expect(Math.abs(p.vx)).toBeGreaterThan(500); run(p, w, 8); expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(1600); expect(p.on).toBeTruthy() } });
test('grabs the bamboo when let go beside it, climbs, slides down', () => {
  const w = W({ bamboo: { x: 1200, y: 950, h: 500 } }), p = pet({ x: 1210, y: 850 }); p.grab(1210, 700); p.held.ox = p.held.oy = 0; p.drag(1190, 690); run(p, w, 1); p.release(w); expect(p.mode).toBe('climb'); const y = p.y; run(p, w, 1); expect(p.y).toBeLessThan(y);
  expect(run(p, w, 40, () => p.mode === 'slide')).toBe(true); expect(run(p, w, 5, () => p.on)).toBe(true); expect(p.y).toBe(950) });
test('walks to the bamboo when asked', () => { const w = W({ bamboo: { x: 900, y: 950, h: 500 } }), p = pet(); run(p, w, 3, () => p.on); p.ask('climb', w); expect(run(p, w, 30, () => p.mode === 'climb')).toBe(true) });
test('crosses to a second screen and copes with it being unplugged', () => {
  const w = W({ screens: [screen, { x: 1600, y: 0, w: 1600, h: 1000, floor: 960 }] }), p = pet({ x: 1550 }); run(p, w, 3, () => p.on); p.set('walk'); p.goal = 1900; p.dir = 1; run(p, w, 12, () => p.x > 1700); expect(p.on.id).toBe('floor1'); expect(p.y).toBe(960);
  w.screens.pop(); run(p, w, 4); expect(p.x).toBeLessThanOrEqual(1600); expect(p.y).toBe(950) });
test('an hour of living on his own stays sane', () => {
  const win = { id: 1, x: 200, y: 600, w: 500, h: 300 }, w = W({ windows: [win], bamboo: { x: 1300, y: 950, h: 500 } }), p = pet(), seen = new Set();
  for (let i = 0; i < 3600 * 30; i++) { if (i % 9000 === 0) win.x = 100 + i / 9000 * 40; p.step(1 / 30, w); seen.add(p.mode); if (!(p.x >= -1 && p.x <= 1601 && p.y <= 951 && p.y > 0 && Number.isFinite(p.rot))) throw Error(`lost at ${i} ${p.mode} ${p.x} ${p.y}`) }
  for (const m of ['walk', 'sit', 'eat', 'sleep', 'climb', 'slide', 'roll', 'stand']) expect(seen.has(m)).toBe(true) });

const settled = (o, w) => { const p = pet(o); run(p, w, 3, () => p.on); return p };
test('follows the bamboo cursor both ways and eats when he gets it', () => {
  const w = W({ lure: null }), p = settled({}, w); w.lure = { x: 1100, y: 850 }; run(p, w, 1); expect(p.mode).toBe('walk'); expect(p.dir).toBe(1); expect(run(p, w, 20, () => p.mode === 'eat')).toBe(true); expect(Math.abs(p.x - 1100)).toBeLessThan(90);
  run(p, w, 30); expect(p.mode).toBe('eat'); w.lure.x = 300; expect(run(p, w, 3, () => p.mode === 'walk' && p.dir === -1)).toBe(true); w.lure = null; p.step(1 / 60, w); expect(p.goal).not.toBe('lure') });
test('hops for bamboo that is too high, but never reaches it', () => { const w = W(), p = settled({}, w); w.lure = { x: p.x + 20, y: 300 }; let top = 950, air = 0; run(p, w, 7, () => { top = Math.min(top, p.y); if (p.mode === 'fall') air++; return false }); expect(air).toBeGreaterThan(20); expect(top).toBeGreaterThan(850); expect(p.mode).not.toBe('eat') });
test('sleeps through bamboo far away, wakes when it is under his nose', () => { const w = W(), p = settled({}, w); p.set('sleep', 99); w.lure = { x: 1200, y: 900 }; run(p, w, 5); expect(p.mode).toBe('sleep'); w.lure = { x: p.x + 20, y: 890 }; expect(run(p, w, 4, () => p.mode === 'eat')).toBe(true) });
test('does not get stuck jittering at a wall', () => { const w = W({ screens: [screen, { x: 1600, y: -900, w: 1600, h: 1000, floor: 100 }] }), p = settled({ x: 1500 }, w); w.lure = { x: 2200, y: 50 }; let changes = 0, m = p.mode; run(p, w, 20, () => { if (p.mode !== m) { m = p.mode; changes++ } return false }); expect(p.x).toBeLessThanOrEqual(1600); expect(changes).toBeLessThan(8) });
test('climbing panda comes along when the bamboo is moved', () => { const w = W({ bamboo: { x: 1000, y: 950, h: 500 } }), p = pet({ x: 1040, y: 800 }); p.hug(w.bamboo); run(p, w, 1); const d = p.x - 1000; w.bamboo.x = 700; p.step(1 / 60, w); expect(p.x - 700).toBeCloseTo(d); expect(p.mode).toBe('climb') });
test('the 3D build hangs, climbs and lives an hour too', () => { const w = W({ bamboo: { x: 1300, y: 950, h: 500 } }), p = pet({ style: '3d' }), seen = new Set(); for (let i = 0; i < 3600 * 30; i++) { p.step(1 / 30, w); seen.add(p.mode); if (!(p.x >= -1 && p.x <= 1601 && p.y <= 951 && p.y > 0)) throw Error(`lost ${p.mode} ${p.x} ${p.y}`) } expect(seen.has('climb') && seen.has('roll')).toBe(true) });

const two = () => W({ screens: [screen, { x: 1600, y: 0, w: 1600, h: 1000, floor: 950 }] });
test('strolls between two screens on his own', () => { const w = two(), p = pet(); let trips = 0, on = null; for (let i = 0; i < 1800 * 30; i++) { p.step(1 / 30, w); if (p.on && p.on.id !== on) { if (on) trips++; on = p.on.id } } expect(trips).toBeGreaterThan(6) });
test('kicks up dust after a fall, a slide and a roll, not when stepping', () => {
  const w = W({ bamboo: { x: 900, y: 950, h: 500 } }), p = pet(); run(p, w, 3, () => p.on); expect(p.puffs.length).toBeGreaterThan(0); p.puffs.length = 0; p.start('roll', w); run(p, w, 1); expect(p.puffs.length).toBeGreaterThan(0); run(p, w, 4); p.puffs.length = 0;
  p.set('walk'); p.goal = p.x + 60; p.dir = 1; run(p, w, 1); expect(p.puffs.length).toBe(0); p.on = null; p.x = 940; p.y = 700; p.hug(w.bamboo); p.set2('slide'); run(p, w, 4, () => p.on); expect(p.puffs.length).toBe(1) });
test('waves for a moment, and you can still pick him up', () => { const w = W(), p = settled({}, w); p.wave(); expect(p.mode).toBe('wave'); run(p, w, 1); expect(p.mode).toBe('wave'); p.grab(p.x, p.y - 80); expect(p.mode).toBe('held') });

test('fetches bamboo with a jetpack when it stays too high, and lands with it', () => {
  const w = W(), p = settled({}, w); w.lure = { x: 700, y: 250 }; let at = 0; expect(run(p, w, 14, i => (at = i / 60, p.mode === 'jet'))).toBe(true); expect(at).toBeGreaterThan(8); expect(at).toBeLessThan(11);
  expect(run(p, w, 8, () => p.prize)).toBe(true); expect(p.y).toBeLessThan(480); expect(run(p, w, 12, () => p.mode === 'eat')).toBe(true); expect(p.y).toBe(950); expect(p.nibble).toBe(true); run(p, w, 9); expect(p.mode).not.toBe('eat') });
test('jetpack: runs out of fuel if he never gets it, comes down if it is taken away', () => {
  const w = W(), p = settled({}, w); w.lure = { x: 800, y: 200 }; p.set('jet'); p.phase = 'warm'; run(p, w, 13, i => { w.lure = { x: 800 + Math.sin(i / 14) * 700, y: 200 + Math.cos(i / 9) * 150 }; return p.mode !== 'jet' }); expect(['fall', 'eat']).toContain(p.mode); w.lure = null; run(p, w, 20, () => p.on); expect(p.on).toBeTruthy(); expect(p.y).toBe(950);
  w.lure = { x: 900, y: 200 }; p.set('jet'); p.phase = 'warm'; run(p, w, 1.6); expect(p.on).toBe(null); w.lure = null; expect(run(p, w, 8, () => p.on)).toBe(true) });
test('teasing left and right makes him dizzy, then he cries; stroking or bamboo helps', () => {
  const tease = () => { const w = W(), p = settled({ x: 800 }, w); const ok = run(p, w, 8, i => { w.lure = { x: p.x + (Math.floor(i / 24) % 2 ? 260 : -260), y: 850 }; return p.mode === 'dizzy' }); expect(ok).toBe(true); return [w, p] };
  let [w, p] = tease(); w.lure = null; expect(run(p, w, 4, () => p.mode === 'cry')).toBe(true); expect(run(p, w, 9, () => p.mode !== 'cry')).toBe(true);
  [w, p] = tease(); w.lure = null; run(p, w, 4, () => p.mode === 'cry'); p.comfort(); expect(p.mode).toBe('stand'); [w, p] = tease(); run(p, w, 4, () => p.mode === 'cry'); w.lure = { x: p.x, y: 850 }; expect(run(p, w, 2, () => p.mode === 'eat')).toBe(true) });
test('slowly moving the bamboo does not upset him', () => { const w = W(), p = settled({ x: 800 }, w); let sad = false; run(p, w, 30, i => { w.lure = { x: 800 + Math.sin(i / 200) * 500, y: 850 }; sad ||= p.mode === 'dizzy'; return false }); expect(sad).toBe(false) });
test('how you hold him depends on what he was doing', () => {
  const w = W({ bamboo: { x: 1200, y: 950, h: 500 } }), hold = (mode, setup = () => {}) => { const p = settled({}, w); p.set(mode); setup(p); p.grab(p.x, p.y - 100); return p };
  expect(hold('stand').hold).toBe('held'); expect(hold('fall').hold).toBe('paw'); expect(hold('climb').hold).toBe('hug'); expect(hold('slide').hold).toBe('hug'); expect(hold('jet').hold).toBe('bar');
  for (const m of ['stand', 'fall', 'climb', 'jet']) for (const dir of [-1, 1]) { const p = hold(m, p => { p.dir = dir }); p.drag(700, 400); run(p, w, 4); const g = p.gripAt(); expect(g.x).toBeCloseTo(700, 0); expect(g.y).toBeCloseTo(400, 0); p.release(w); run(p, w, 6); expect(p.on).toBeTruthy(); p.grab(p.x, p.y - 100); expect(p.hold).toBe('held') }
});
test('panels inside a window: lands on them, rides them, falls when they close', () => {
  const win = { id: 1, x: 0, y: 25, w: 1600, h: 900, panels: [{ id: 'a', x: 300, y: 575, w: 800 }, { id: 'top', x: 0, y: 60, w: 1600 }] }, w = W({ windows: [win] }), p = pet();
  expect(surfaces(w).map(s => s.id)).toEqual(['floor0', 'win1pa']); run(p, w, 3, () => p.on); expect(p.on.id).toBe('win1pa'); expect(p.y).toBe(600); p.set('sleep', 99);
  for (let i = 0; i < 20; i++) { win.panels[0].y -= 5; p.step(1 / 60, w) } expect(p.y).toBe(500); win.y += 10; p.step(1 / 60, w); expect(p.y).toBe(510);
  const front = { id: 2, x: 250, y: 300, w: 900, h: 500 }; expect(surfaces(W({ windows: [front, win] })).some(s => s.id === 'win1pa')).toBe(false);
  win.panels = []; p.step(1 / 60, w); expect(p.mode).toBe('fall'); run(p, w, 5, () => p.on); expect(p.on.id).toBe('floor0');
});
