import { test, expect } from 'bun:test';
import { Visits } from './visits.js';
const M = 6e4;
test('comes every hour for five minutes', () => { const v = new Visits(); v.come(0); expect(v.due(4.9 * M)).toBe(false); expect(v.due(5 * M)).toBe(true); expect(v.leave(5.1 * M)).toBeCloseTo(54.9 * 60) });
test('stays a little longer while you hold him', () => { const v = new Visits(); v.come(0); expect(v.due(5 * M, true)).toBe(false); expect(v.due(5.4 * M)).toBe(false); expect(v.due(5.5 * M)).toBe(true) });
test('always here never leaves by himself, and is not called back after a goodbye', () => { const v = new Visits({ every: 0 }); v.come(0); expect(v.due(1e9 * M)).toBe(false); expect(v.leave(M)).toBe(null) });
test('changing the times works while he is here and while he is away', () => { const v = new Visits(); v.come(0); v.plan(30, 10, 6 * M); expect(v.due(9 * M)).toBe(false); expect(v.due(10 * M)).toBe(true); v.leave(10 * M); v.plan(120, 10, 11 * M); expect(v.wait(11 * M)).toBe(109 * 60); v.plan(10, 5, 90 * M); expect(v.wait(90 * M)).toBe(60) });
