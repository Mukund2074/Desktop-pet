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

test('picking one up ends the meeting', () => {
  const w = W(), a = settled({ x: 300 }, w), b = settled({ x: 1200 }, w), duo = new Duo(seeded()); a.set('stand', 99); b.set('stand', 99);
  duo.step(.016, a, b, w, 'share'); expect(duo.plan).toBeTruthy(); a.grab(a.x, a.y - 100); duo.step(.016, a, b, w); expect(duo.plan).toBe(null); expect(b.meet).toBe(false) });
