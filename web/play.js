// The ball, and what two pandas do together. No drawing and no browser APIs here.
import { GRAVITY, surfaces } from './pet.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** (x, y) is the bottom of the ball. `fun` is how many more times a panda wants to bat it. */
export class Ball {
  constructor({ x = 0, y = 0, r = 22 } = {}) { Object.assign(this, { x, y, r, vx: 0, vy: 0, turn: 0, held: null, fun: 4 }) }
  grab(cx, cy) { this.held = { cx, cy, ox: this.x - cx, oy: this.y - cy }; this.vx = this.vy = 0 }
  drag(cx, cy) { if (this.held) { this.held.cx = cx; this.held.cy = cy } }
  release() { if (!this.held) return; this.held = null; this.vx = clamp(this.vx, -2200, 2200); this.vy = clamp(this.vy, -1800, 1800); this.fun = 6 }
  /** stays on the given screen. Returns how hard it hit the ground, 0 when it did not. */
  step(dt, world, screen) {
    dt = Math.min(dt, .1); const surf = surfaces(world); let hard = 0;
    if (!screen) { const all = world.screens, x = Math.min(...all.map(s => s.x)), here = all.find(s => this.x >= s.x && this.x < s.x + s.w) || all[0]; screen = { x, w: Math.max(...all.map(s => s.x + s.w)) - x, floor: here.floor } }      // free to cross screens
    for (let n = Math.ceil(dt * 120), h = dt / n; n--;) hard = Math.max(hard, this.tick(h, surf, screen));
    return hard;
  }
  tick(dt, surf, screen) {
    const h = this.held;
    if (h) { const x = h.cx + h.ox, y = h.cy + h.oy, q = 1 - Math.exp(-20 * dt); this.vx += ((x - this.x) / dt - this.vx) * q; this.vy += ((y - this.y) / dt - this.vy) * q; this.x = x; this.y = y; return 0 }
    const y0 = this.y; this.vy = Math.min(this.vy + GRAVITY * dt, 2600); this.x += this.vx * dt; this.y += this.vy * dt;
    const L = screen.x + this.r, R = screen.x + screen.w - this.r; if (this.x < L || this.x > R) { this.x = clamp(this.x, L, R); this.vx *= -.7 }
    let hit = this.vy > 0 && surf.filter(s => this.x >= s.x0 && this.x <= s.x1 && y0 <= s.y + 2 && this.y >= s.y).sort((a, b) => a.y - b.y)[0];
    if (!hit && this.y > screen.floor) hit = { y: screen.floor };
    let hard = 0;
    if (hit) { this.y = hit.y; if (this.vy > 160) { hard = this.vy; this.vy *= -.66; this.vx *= .92 } else { this.vy = 0; this.vx *= Math.exp(-1.1 * dt); if (Math.abs(this.vx) < 8) this.vx = 0 } }
    this.turn += this.vx * dt / this.r; return hard;
  }
  get moving() { return !!(this.held || this.vx || Math.abs(this.vy) > 1) }
}

const GAP = { share: 180, wrestle: 130, nap: 250 };
const free = p => p.on && !p.dazed && (p.mode === 'stand' || p.mode === 'sit' || (p.mode === 'walk' && typeof p.goal === 'number'));

/** Now and then the two walk up to each other and share bamboo, wrestle or nap side by side. */
export class Duo {
  constructor(rnd = Math.random) { Object.assign(this, { rnd, wait: 8, plan: null }) }
  stop(a, b) { this.fight = null; if (this.plan) { a.meet = b.meet = false; this.plan = null } this.wait = 20 + this.rnd() * 40 }
  /** you want one now: it starts as soon as both are free */
  ask(what) { this.wanted = what; this.patience = 20 }
  /** four seconds of tumbling over each other; then one of them is in tears */
  brawl(dt, a, b) {
    const f = this.fight, two = [a, b];
    if (two.some(p => p.mode !== 'wrestle' || !p.on) || a.on.id !== b.on.id) { this.fight = null; for (const p of two) if (p.mode === 'wrestle') { p.rot = 0; p.set('stand', 1) } return }
    f.t += dt; const s = a.s, on = a.on, at = x => clamp(x, on.x0, on.x1);
    if (f.t < 4) return two.forEach((p, i) => { const way = i ? -f.side : f.side; p.x = at(f.mid + way * Math.cos(f.t * 5) * 80 * s); p.dir = p.x < f.mid ? 1 : -1; p.lift = Math.max(0, Math.sin(f.t * 9 + i * Math.PI)) * 60 * s; p.rot = Math.sin(f.t * 11 + i * 2) * .55 });
    const i = this.rnd() < .5 ? 0 : 1, loser = two[i], winner = two[1 - i], way = i ? -f.side : f.side;
    loser.x = at(f.mid + way * 120 * s); winner.x = at(f.mid - way * 120 * s); loser.dir = -way; winner.dir = way;
    for (const p of two) { p.rot = 0; p.sv += 2; p.dust(p.x, p.y, .8) }
    loser.set('cry', 12); loser.comforted = false; winner.set('sit', 12); this.crier = loser; this.fight = null;
  }
  step(dt, a, b, world, what) {
    if (this.fight) return this.brawl(dt, a, b);
    if (this.wanted && (this.patience -= dt) <= 0) this.wanted = null;
    what ||= this.wanted;
    const busy = world.lure || world.ball?.fun;
    if (!this.plan) {
      if (!what && ((this.wait -= dt) > 0 || busy)) return;
      if (!free(a) || !free(b) || a.on.id !== b.on.id) return;
      const kinds = world.calm ? ['share', 'nap'] : ['share', 'wrestle', 'nap']; what ||= kinds[Math.floor(this.rnd() * kinds.length) % kinds.length];
      const gap = GAP[what] * a.s, m = gap / 2 + 70 * a.s; if (a.on.x1 - a.on.x0 < 2 * m) return;
      const mid = clamp((a.x + b.x) / 2, a.on.x0 + m, a.on.x1 - m), side = a.x < b.x ? -1 : 1;
      this.plan = { what, t: 0, to: [mid + side * gap / 2, mid - side * gap / 2], side, asked: what === this.wanted }; this.wanted = null;
      [a, b].forEach((p, i) => { const to = this.plan.to[i]; p.set('walk'); p.goal = to; p.dir = to < p.x ? -1 : 1; p.meet = true });
      return;
    }
    const { to, side, what: kind } = this.plan; this.plan.t += dt;
    const there = [a, b].map((p, i) => Math.abs(p.x - to[i]) < 12 * a.s);
    if ((busy && !this.plan.asked) || this.plan.t > 20 || [a, b].some((p, i) => !p.meet || !p.on || (!there[i] && p.mode !== 'walk'))) return this.stop(a, b);
    [a, b].forEach((p, i) => { if (there[i]) { if (p.mode === 'walk') p.set('stand', 30); p.plan = p.t + 5 } });
    if (!there[0] || !there[1]) return;
    a.dir = -side; b.dir = side;                                                          // facing each other
    if (kind === 'share') { a.set('eat', 9); b.set('eat', 9) } else if (kind === 'wrestle') { a.set('wrestle', 6); b.set('wrestle', 6); this.fight = { t: 0, mid: (a.x + b.x) / 2, side } } else { a.set('sleep', 40); b.set('sleep', 40) }
    a.meet = b.meet = false; this.plan = null; this.wait = 30 + this.rnd() * 60;
  }
}
