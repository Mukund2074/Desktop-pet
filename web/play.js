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
  stop(a, b) { if (this.plan) { a.meet = b.meet = false; this.plan = null } this.wait = 20 + this.rnd() * 40 }
  /** you want one now: it starts as soon as both are free */
  ask(what) { this.wanted = what; this.patience = 20 }
  step(dt, a, b, world, what) {
    if (this.wanted && (this.patience -= dt) <= 0) this.wanted = null;
    what ||= this.wanted;
    const busy = world.lure || world.ball?.fun;
    if (!this.plan) {
      if (!what && ((this.wait -= dt) > 0 || busy)) return;
      if (!free(a) || !free(b) || a.on.id !== b.on.id) return;
      what ||= ['share', 'wrestle', 'nap'][Math.floor(this.rnd() * 3) % 3];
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
    if (kind === 'share') { a.set('eat', 9); b.set('eat', 9) } else if (kind === 'wrestle') { a.set('wrestle', 5); b.set('wrestle', 5) } else { a.set('sleep', 40); b.set('sleep', 40) }
    a.meet = b.meet = false; this.plan = null; this.wait = 30 + this.rnd() * 60;
  }
}
