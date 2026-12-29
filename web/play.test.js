import { test, expect } from 'bun:test';
import { Pet, mood } from './pet.js';
import { Ball, Duo } from './play.js';

const seeded = (k = 7) => () => (k = k * 16807 % 2147483647) / 2147483647;
const screen = { x: 0, y: 0, w: 1600, h: 1000, floor: 950 };
const W = (o = {}) => ({ screens: [screen], windows: [], bamboo: null, ...o });
const run = (s, step, f) => { for (let i = 0; i < s * 60; i++) { step(1 / 60); if (f?.()) return true } return false };
const settled = (o, w) => { const p = new Pet({ x: 500, y: 700, rnd: seeded(), ...o }); run(3, dt => p.step(dt, w), () => p.on); return p };

test('the time of day sets his mood', () => { expect([mood(2), mood(7), mood(14), mood(23)]).toEqual(['night', 'morning', 'day', 'night']); expect(mood(undefined)).toBe('day') });

test('yawns in the morning and sleeps a lot at night', () => {
  const count = hour => { const w = W({ hour }), p = settled({}, w), n = {}; let last; run(1800, dt => { p.step(dt, w); if (p.mode !== last) n[last = p.mode] = (n[last] || 0) + 1 }); return n };
  const day = count(14); expect(day.yawn).toBeUndefined(); expect(count(8).yawn).toBeGreaterThan(0); expect(count(2).sleep).toBeGreaterThan(day.sleep || 0) });

test('the ball falls, bounces, comes to rest and stays on the screen', () => {
  const b = new Ball({ x: 800, y: 300 }), w = W(); b.vx = 1500; let bounces = 0;
  run(15, dt => { if (b.step(dt, w, screen)) bounces++; expect(b.x).toBeGreaterThanOrEqual(22); expect(b.x).toBeLessThanOrEqual(1578) });
  expect(bounces).toBeGreaterThan(1); expect(b.y).toBe(950); expect(b.moving).toBe(false) });

test('runs after the ball, bats it, and stops when he has had enough', () => {
  const w = W(), p = settled({}, w), b = w.ball = new Ball({ x: 1100, y: 950 }); let hits = 0, fun = b.fun;
  run(60, dt => { p.step(dt, w); b.step(dt, w, screen); if (b.fun < fun) hits++; fun = b.fun });
  expect(hits).toBe(4); expect(b.fun).toBe(0) });

for (const what of ['share', 'wrestle', 'nap']) test(`two pandas meet to ${what}`, () => {
  const w = W(), a = settled({ x: 300 }, w), b = settled({ x: 1200, size: 150 }, w), duo = new Duo(seeded());
  a.set('stand', 99); b.set('stand', 99);
  const want = { share: 'eat', wrestle: 'wrestle', nap: 'sleep' }[what];
  expect(run(30, dt => { a.step(dt, w); b.step(dt, w); duo.step(dt, a, b, w, duo.plan || a.mode === want ? null : what) }, () => a.mode === want && b.mode === want)).toBe(true);
  expect(Math.abs(a.x - b.x)).toBeLessThan(280 * a.s); expect(a.dir).toBe(-b.dir) });

test('a wrestle you ask for starts without waiting', () => {
  const w = W(), a = settled({ x: 300 }, w), b = settled({ x: 900 }, w), duo = new Duo(seeded()); a.set('stand', 99); b.set('stand', 99); duo.wait = 99; duo.ask('wrestle');
  expect(run(20, dt => { a.step(dt, w); b.step(dt, w); duo.step(dt, a, b, w) }, () => a.mode === 'wrestle' && b.mode === 'wrestle')).toBe(true) });

test('a fight lasts four seconds, then one cries until patted', () => {
  const w = W(), a = settled({ x: 500 }, w), b = settled({ x: 800 }, w), duo = new Duo(seeded()), both = dt => { a.step(dt, w); b.step(dt, w); duo.step(dt, a, b, w) };
  a.set('stand', 99); b.set('stand', 99); duo.ask('wrestle'); expect(run(20, both, () => duo.fight)).toBe(true);
  let lifted = 0, n = 0; run(6, dt => { both(dt); if (duo.fight) n++; lifted = Math.max(lifted, a.lift) }, () => !duo.fight);
  expect(n / 60).toBeCloseTo(4, 0); expect(lifted).toBeGreaterThan(20); const c = duo.crier; expect(c.mode).toBe('cry'); expect([a, b].filter(p => p.mode === 'cry').length).toBe(1);
  run(3, both); expect(c.mode).toBe('cry'); c.comfort(); expect(c.comforted).toBe(true); expect(c.mode).toBe('stand'); expect(a.lift + b.lift).toBe(0) });

test('calm mode: only walks, sits, eats and sleeps', () => {
  const win = { id: 1, x: 900, y: 600, w: 500, h: 300 }, w = W({ calm: true, windows: [win], bamboo: { x: 1300, y: 950, h: 500 } }), p = settled({}, w), seen = new Set();
  run(3600, dt => { p.step(dt, w); seen.add(p.mode) }); for (const m of ['climb', 'slide', 'roll', 'jet', 'yawn']) expect(seen.has(m)).toBe(false);
  for (const m of ['walk', 'sit', 'eat', 'sleep']) expect(seen.has(m)).toBe(true); p.set('stand', 9); p.ask('fly', w); expect(p.mode).toBe('stand') });

test('flies by jetpack to a window top, sits there and flies back down', () => {
  const win = { id: 1, x: 900, y: 500, w: 500, h: 300 }, w = W({ windows: [win] }), p = settled({ x: 300 }, w); p.ask('fly', w); expect(p.mode).toBe('jet');
  expect(run(15, dt => p.step(dt, w), () => p.on && p.mode !== 'jet')).toBe(true); expect(p.on.id).toBe('win1'); expect(p.y).toBe(500); expect(p.mode).toBe('sit');
  p.ask('fly', w); expect(run(15, dt => p.step(dt, w), () => p.on && p.mode !== 'jet')).toBe(true); expect(p.on.id).toBe('floor0') });

test('sneaks into the next screen: peeks, comes back, then tiptoes in', () => {
  const w = W({ screens: [screen, { x: 1600, y: 0, w: 1600, h: 1000, floor: 950 }] }), p = settled({ x: 1400 }, w); p.set('walk'); p.goal = 2200; p.dir = 1;
  expect(run(10, dt => p.step(dt, w), () => p.mode === 'sneak')).toBe(true); let far = 0, back = 9999;
  run(3, dt => { p.step(dt, w); far = Math.max(far, p.x); if (far > 1590) back = Math.min(back, p.x) }); expect(far).toBeGreaterThan(1590); expect(back).toBeLessThan(1540); expect(p.on.id).toBe('floor0');
  expect(run(12, dt => p.step(dt, w), () => p.mode === 'walk' && p.on.id === 'floor1')).toBe(true); expect(run(20, dt => p.step(dt, w), () => p.mode !== 'walk')).toBe(true); expect(p.x).toBeCloseTo(2200, -2) });

test('the ball rolls on to the next screen', () => {
  const w = W({ screens: [screen, { x: 1600, y: 0, w: 1600, h: 1000, floor: 950 }] }), b = new Ball({ x: 1400, y: 900 }); b.vx = 900; run(2, dt => b.step(dt, w)); expect(b.x).toBeGreaterThan(1600) });

test('picking one up ends the meeting', () => {
  const w = W(), a = settled({ x: 300 }, w), b = settled({ x: 1200 }, w), duo = new Duo(seeded()); a.set('stand', 99); b.set('stand', 99);
  duo.step(.016, a, b, w, 'share'); expect(duo.plan).toBeTruthy(); a.grab(a.x, a.y - 100); duo.step(.016, a, b, w); expect(duo.plan).toBe(null); expect(b.meet).toBe(false) });
