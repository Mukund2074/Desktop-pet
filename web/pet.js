// The panda's body and mind: gravity, holding, throwing, climbing and what he does on his own.
// No drawing and no browser APIs here, so it can be tested on its own. Units are screen points; (x, y) is where his feet are.
export const GRAVITY = 2600;
const MAX_FALL = 2600, ROLL_R = 140;
/** What differs between the two pandas: step lengths, where the bamboo and your hand are (in design units, he is 290 tall). */
export const BUILD = {
  '2d': { walk: 70, climb: 48, pole: 66, grip: { held: [0, -168], bar: [0, -240], hug: [-62, -306], paw: [82, -240] } },
  '3d': { walk: 51, climb: 45.7, pole: 61.7, grip: { held: [0, -126], bar: [0, -330], hug: [-61, -280], paw: [97, -184] } },
};
/** How you end up holding him depends on what he was doing: caught in the air, taken off the bamboo, or caught on the jetpack. */
const HOLD = { fall: 'paw', climb: 'hug', slide: 'hug', jet: 'bar' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** the time of day changes his mood: sleepy at night, yawning in the morning */
export const mood = h => h === undefined ? 'day' : h >= 22 || h < 6 ? 'night' : h < 10 ? 'morning' : 'day';

/** Everything he can stand on: screen floors, and the parts of window tops (and of panels inside windows) that no other window covers. */
export function surfaces(world) {
  const out = world.screens.map((s, i) => ({ id: `floor${i}`, y: s.floor, x0: s.x, x1: s.x + s.w }));
  world.windows.forEach((f, i) => { for (const w of [f, ...(f.panels || []).map(p => ({ x: f.x + p.x, y: f.y + p.y, w: p.w, id: `${f.id}p${p.id}`, inside: true }))]) {
    const s = world.screens.find(s => w.x + w.w / 2 >= s.x && w.x + w.w / 2 < s.x + s.w && w.y >= s.y && w.y < s.floor);
    if (!s || w.w < 160 || w.y - s.y < (w.inside ? 150 : 90) || s.floor - w.y < 40) continue;      // no head room, or too small
    let parts = [[Math.max(w.x, s.x), Math.min(w.x + w.w, s.x + s.w)]];
    for (const f of world.windows.slice(0, i)) if (f.y <= w.y && f.y + f.h > w.y)
      parts = parts.flatMap(([a, b]) => [[a, Math.min(b, f.x)], [Math.max(a, f.x + f.w), b]].filter(([p, q]) => q > p && q - p >= Math.min(b - a, 60)));
    for (const [x0, x1] of parts) if (x1 - x0 >= 60) out.push({ id: `win${w.id}`, y: w.y, x0, x1, wx: w.x });
  } });
  return out;
}

export class Pet {
  constructor({ x = 0, y = 0, size = 180, speed = 1, style = '2d', rnd = Math.random } = {}) {
    Object.assign(this, { x, y, vx: 0, vy: 0, dir: -1, rot: 0, spin: 0, squash: 0, sv: 0, ph: 0, t: 0, mode: 'fall', on: null, plan: 2, goal: null, energy: 1, happy: 0, held: null, puffs: [], want: 0, near: 0, side: 0, age: 0, teased: [], prize: false, hold: 'held', blocked: 0, seen: 0, hop: 0, speed, rnd, build: BUILD[style] });
    this.resize(size);
  }
  resize(size) { this.s = size / 290 }
  set(mode, plan = 0) { this.mode = mode; this.t = 0; this.lift = 0; this.plan = plan; this.hurry = false; if (mode !== 'walk' && mode !== 'sneak') this.goal = null; if (mode !== 'walk' && mode !== 'stand') this.meet = false; if (mode !== 'eat') this.nibble = false; if (mode !== 'eat' && mode !== 'jet') this.prize = false; if (mode !== 'climb' && mode !== 'slide') this.pole = null; if (mode !== 'jet') this.dest = null; if (mode !== 'sneak') this.creeping = false }
  between(a, b) { return a + (b - a) * this.rnd() }
  /** dust where he hits the ground; drawn by the app */
  dust(x, y, power) { if (this.puffs.length < 8) this.puffs.push({ x, y, power }) }
  get grounded() { return !!this.on }
  /** the point you hold him by, from his feet, in design units */
  get grip() { const [x, y] = this.build.grip[this.hold]; return { x: -this.dir * x, y } }
  gripAt() { return { x: this.x + this.grip.x * this.s, y: this.y + this.grip.y * this.s } }

  // ---- your hand ----
  grab(cx, cy) {
    this.hold = HOLD[this.mode] || 'held'; const g = this.gripAt();
    this.set('held'); this.on = null; this.rot %= Math.PI * 2;
    this.held = { cx, cy, ox: g.x - cx, oy: g.y - cy, vx: 0, vy: 0, tx: cx, ty: cy }; this.vx = this.vy = 0;
  }
  drag(cx, cy) { if (this.held) { this.held.tx = cx; this.held.ty = cy } }
  release(world) {
    const h = this.held; if (!h) return; this.held = null;
    this.vx = clamp(h.vx, -2200, 2200); this.vy = clamp(h.vy, -1500, 1800); this.set('fall'); this.fallFrom = this.y;
    const b = world.bamboo, floor = b && b.y;
    if (b && !world.calm && Math.abs(this.x - b.x) < 120 * this.s && Math.hypot(this.vx, this.vy) < 900 && floor - this.y > 50 && this.y - (floor - b.h) > 200 * this.s) this.hug(b);
  }
  poke() { if (this.mode === 'sleep') { this.energy = Math.max(this.energy, .5); this.set('sit', 3) } else if (this.on) { this.sv += 1.6; if (this.mode === 'walk') this.set('stand', 2) } }
  /** asked for from the menu: eat, sleep, climb, roll, walk, sit */
  ask(what, world) {
    if (this.held) return;
    if (world.calm && (what === 'climb' || what === 'roll' || what === 'fly')) return;
    if (this.mode === 'climb' || this.mode === 'slide') { if (what !== 'climb') { this.after = what; this.set2('slide') } return }
    if (!this.on) { this.after = what; return }
    this.start(what, world);
  }
  set2(mode) { const p = this.pole; this.set(mode); this.pole = p; this.vy = 0 }
  start(what, world) {
    if (what === 'climb') { const b = world.bamboo; if (!b || Math.abs(this.on.y - b.y) > 4) return this.set('stand', 2); this.dir = this.x > b.x ? -1 : 1; this.set('walk'); this.goal = 'bamboo'; return }
    if (what === 'walk') { const far = this.nextScreen(world); if (far && this.rnd() < .4) return this.visit(far); this.set('walk'); const a = this.on, m = 90 * this.s; const leave = a.id.startsWith('win') && this.rnd() < .25;
      this.goal = leave ? (this.rnd() < .5 ? a.x0 - 80 : a.x1 + 80) : clamp(this.x + (this.rnd() < .5 ? -1 : 1) * this.between(120, 700), a.x0 + m, a.x1 - m); this.dir = this.goal < this.x ? -1 : 1; return }
    if (what === 'roll') { const a = this.on, need = 2 * Math.PI * ROLL_R * this.s + 60, L = this.x - a.x0 > need, R = a.x1 - this.x > need; if (!L && !R) return this.set('sit', 3); this.dir = L && (!R || this.rnd() < .5) ? -1 : 1; this.set('roll'); this.rot = 0; this.vx = this.dir * 700 * this.s; return }
    if (what === 'fly') { const to = this.perches(world), p = to[Math.floor(this.rnd() * to.length) % to.length]; if (!p) return this.set('stand', 2); const m = Math.min(70 * this.s, (p.x1 - p.x0) / 2); this.set('jet'); this.phase = 'warm'; this.sv += 1.2; this.dest = { id: p.id, x: this.between(p.x0 + m, p.x1 - m) }; return }
    if (what === 'play') { if (world.ball) world.ball.fun = 3; return this.set('stand', .5) }
    this.set(what, { yawn: 2.6, eat: this.between(8, 16), sleep: this.between(45, 120), wave: 2.6, sit: this.between(4, 10), stand: this.between(2, 5) }[what]);
  }
  /** the floor of a screen right beside this one, when he can simply walk over */
  nextScreen(world) {
    const a = this.on; if (!a || !a.id.startsWith('floor')) return null;
    const all = surfaces(world).filter(s => s.id.startsWith('floor') && s.id !== a.id && Math.abs(s.y - a.y) < 40 && (Math.abs(s.x0 - a.x1) < 4 || Math.abs(s.x1 - a.x0) < 4));
    return all.length ? all[Math.floor(this.rnd() * all.length) % all.length] : null;
  }
  visit(f) { const right = f.x0 >= this.on.x1 - 4, d = this.between(200, Math.min(1100, (f.x1 - f.x0) * .7)); this.set('walk'); this.goal = right ? f.x0 + d : f.x1 - d; this.dir = right ? 1 : -1; this.hurry = Math.abs(this.goal - this.x) > 900 }
  /** places worth flying to: tops of windows and panels, and back down to a floor when he is up there */
  perches(world) { const a = this.on; if (!a) return []; return surfaces(world).filter(p => p.id !== a.id && p.x1 - p.x0 >= 120 * this.s && (p.id.startsWith('win') || (a.id.startsWith('win') && p.id.startsWith('floor')))) }
  wave(seconds = 2.6) { if (this.on) this.set('wave', seconds) }
  /** moved to another place at once, still standing if there is floor */
  shift(x, world) { this.x = x; if (this.on) this.on = surfaces(world).find(s => x >= s.x0 && x <= s.x1 && Math.abs(s.y - this.y) < 40) || this.on }
  /** arrives with a little hop at (x, floor) and does `then` */
  arrive(x, floor, then) { this.held = null; this.on = null; this.dazed = false; Object.assign(this, { x, y: floor - 70 * this.s, vx: 0, vy: -120, rot: 0, spin: 0, squash: 0, sv: 0, bounced: true, energy: 1 }); this.set('fall'); this.fallFrom = this.y; this.after = then; this.puffs.length = 0 }
  decide(world) {
    const f = this.on && this.nextScreen(world), a = this.on, m = 90 * this.s;                 // do not stop between two screens
    if (f && !this.after && a.id.startsWith('floor') && (this.x > a.x1 - m || this.x < a.x0 + m)) { const r = this.x > (a.x0 + a.x1) / 2; this.set('walk'); this.goal = r ? a.x1 - this.between(150, 500) : a.x0 + this.between(150, 500); this.dir = r ? -1 : 1; return }
    if (this.after) { const a = this.after; this.after = null; return this.start(a, world) }
    const time = mood(world.hour);
    const w = { fly: this.perches(world).length ? 9 : 0, yawn: time === 'morning' ? 16 : time === 'night' ? 9 : 0, play: world.ball && !world.ball.fun ? 10 : 0, walk: time === 'night' ? 18 : 40, sit: 16, stand: 12, eat: 14, roll: 6, climb: world.bamboo && this.on && Math.abs(this.on.y - world.bamboo.y) < 4 ? 14 : 0, sleep: this.energy < .35 || time === 'night' ? 45 : 2 };
    if (world.calm) w.fly = w.yawn = w.roll = w.climb = w.play = 0;
    let k = this.rnd() * Object.values(w).reduce((a, b) => a + b); for (const n in w) if ((k -= w[n]) < 0) return this.start(n, world);
    this.start('stand', world);
  }
  hug(b) { this.dir = this.x >= b.x ? -1 : 1; this.x = b.x - this.dir * this.build.pole * this.s; this.set('climb'); this.pole = b; this.on = null; this.vx = this.vy = 0; this.rest = 0 }
  /**
   * Bamboo in your hand (world.lure is where it is). He turns to it, hurries after it, hops if it is too high and eats when he gets it.
   * Asleep he only notices it right under his nose. Returns true while it keeps him busy.
   */
  chase(dt, world) {
    const l = world.lure, s = this.s, free = this.mode === 'stand' || this.mode === 'sit' || this.mode === 'walk';
    this.age += dt; if (!l) { this.want = this.near = this.side = 0; this.teased = [] }
    if (!l || !this.on) { this.seen = 0; if (this.goal === 'lure') this.set('stand', 1); return false }
    const dx = l.x - this.x, up = this.y - l.y, reach = Math.abs(dx) < 120 * s && up > -30 * s && up < 330 * s;
    if (this.mode === 'sleep') { this.seen = reach ? this.seen + dt : 0; if (this.seen > 1.2) this.poke(); return false }
    this.near = reach ? this.near + dt : 0; if (this.prize) return false;
    if (free || this.mode === 'eat') {                                                     // left, right, left, right... too much teasing makes him dizzy
      const side = Math.abs(dx) > 70 * s ? Math.sign(dx) : 0; if (side && side !== this.side) { if (this.side) this.teased.push(this.age); this.side = side }
      this.teased = this.teased.filter(t => this.age - t < 5); if (this.teased.length >= 6) { this.teased = []; this.want = 0; this.set('dizzy', 2.8); return true }
    }
    if (this.mode === 'cry' && this.near > .3) { this.set('eat', 2); this.nibble = true; return true }      // bamboo makes up for it
    if (this.mode === 'eat') { if (this.nibble && !reach && Math.abs(dx) > 170 * s) { this.nibble = false; this.set('stand', 1) } else if (this.nibble) this.plan = this.t + 1; return false }
    if (!free || (this.dazed && this.mode === 'sit')) return false;
    this.seen += dt; if (this.seen < .35) return true;                                    // a moment to notice it
    this.want = up > 330 * s ? this.want + dt : 0; if (this.want > 8.5 && !world.calm) { this.want = 0; this.set('jet'); this.phase = 'warm'; this.sv += 1.2; return true }      // enough hopping: jetpack!
    if (this.near > .25) { this.set('eat', 2); this.nibble = true; this.dir = dx < 0 ? -1 : 1; return true }
    const way = dx < 0 ? -1 : 1; if (this.blocked && this.blocked !== way) this.blocked = 0;
    if (Math.abs(dx) > (this.goal === 'lure' ? 30 : 80) * s && !this.blocked) { if (this.goal !== 'lure') { this.set('walk'); this.goal = 'lure' } this.dir = way; return false }
    if (this.mode !== 'stand') this.set('stand', 2);
    this.plan = this.t + 1; this.hop += dt;
    if (this.want < 7.4 && up > 330 * s && Math.abs(dx) < 120 * s && this.hop > 1.6) { this.hop = -this.rnd(); this.sv += 1; this.drop(0, -560) }
    return true;
  }
  /** A ball to play with: he runs after it and bats it away, until he has had enough. Returns true while it keeps him busy. */
  fetch(dt, world) {
    const b = world.ball, s = this.s; this.batted = Math.max(0, (this.batted || 0) - dt);
    if (!b || !b.fun || b.held || world.lure || !this.on) { if (this.goal === 'ball') this.set('stand', 1); return false }
    if (!(this.mode === 'stand' || this.mode === 'sit' || this.mode === 'walk') || this.dazed || this.meet || this.goal === 'bamboo' || this.batted) return false;
    const dx = b.x - this.x, up = this.y - b.y, way = dx < 0 ? -1 : 1; if (up < -60 * s) return false;      // it is somewhere below him
    if (Math.abs(dx) < 95 * s && up < 130 * s) { this.dir = way; this.batted = .9; this.happy = 1; b.fun--; b.vx = way * this.between(260, 620); b.vy = -this.between(520, 880); this.set('stand', .4); this.sv += 1.4; return true }
    if (this.blocked && this.blocked !== way) this.blocked = 0;
    if (Math.abs(dx) > 70 * s && !this.blocked) { if (this.goal !== 'ball') { this.set('walk'); this.goal = 'ball' } this.dir = way; return false }
    if (this.mode !== 'stand') this.set('stand', 1);
    this.plan = this.t + 1; return true;                                                  // too high: he watches it
  }
  /** the jetpack: warm up, fly to the bamboo, take it, come down gently. It has fuel for ten seconds. */
  rocket(dt, world, surf) {
    const s = this.s, perch = this.dest && surf.find(p => p.id === this.dest.id && this.dest.x >= p.x0 - 20 && this.dest.x <= p.x1 + 20), l = this.dest ? perch && { x: this.dest.x, y: perch.y - 300 * s } : world.lure; if (this.phase === 'warm') { if (!this.on) return this.drop(); if (!l) return this.set('stand', 1); if (this.t < .9) return; this.dust(this.x, this.y, 1); this.on = null; this.phase = 'up'; this.vx = this.vy = 0; this.t = 0 }
    if (this.phase === 'up' && !l) this.phase = 'down';
    if (this.phase === 'up') {
      const tx = l.x, ty = l.y + 225 * s; this.dir = Math.abs(tx - this.x) > 20 ? Math.sign(tx - this.x) : this.dir;
      this.vx += clamp((tx - this.x) * 10 - this.vx * 5, -2400, 2400) * dt; this.vy += clamp((ty - this.y) * 10 - this.vy * 5, -2000, 2000) * dt; const v = Math.hypot(this.vx, this.vy), k = Math.min(1, 950 / (v || 1)); this.vx *= k; this.vy *= k;
      if (Math.hypot(tx - this.x, ty - this.y) < 50 * s) { this.prize = !this.dest; this.happy = 1; this.phase = 'down' } else if (this.t > 10) { return this.drop(this.vx, this.vy) }
    } else { this.vx *= Math.exp(-3 * dt); this.vy += ((430 * s) - this.vy) * (1 - Math.exp(-4 * dt)) }
    const y0 = this.y, m = 60 * s, L = Math.min(...world.screens.map(q => q.x)) + m, R = Math.max(...world.screens.map(q => q.x + q.w)) - m; this.x = clamp(this.x + this.vx * dt, L, R); this.y += this.vy * dt;
    this.rot += (clamp(this.vx / 1500, -.38, .38) - this.rot) * (1 - Math.exp(-7 * dt));
    if (Math.floor(this.t * 11) !== Math.floor((this.t - dt) * 11)) this.puffs.push({ x: this.x, y: this.y + 6 * s, trail: true });
    const low = Math.max(...surf.map(q => q.y)), hit = this.vy > 0 && surf.filter(q => this.x >= q.x0 - 8 && this.x <= q.x1 + 8 && y0 <= q.y + 2 && this.y >= q.y).sort((a, b) => a.y - b.y)[0] || (this.y > low && surf[0]);
    if (hit && this.phase === 'down') { this.y = hit.y; this.on = hit; this.vx = this.vy = 0; this.sv += 1; this.dust(this.x, this.y, .6); if (this.prize) { this.set('eat', 8); this.nibble = true } else this.set(this.dest ? 'sit' : 'stand', this.dest ? this.between(6, 14) : 1.5); this.dest = null } else if (hit && !this.dest) { this.y = hit.y; this.vy = Math.min(0, this.vy) }
  }
  /** you are nice to him while he cries */
  comfort() { if (this.mode === 'cry' || this.mode === 'dizzy') { this.comforted = true; this.set('stand', 4) } }
  drop(vx = 0, vy = 0) { this.on = null; this.vx = vx; this.vy = vy; this.fallFrom = this.y; this.set('fall') }

  // ---- time ----
  step(dt, world) {
    dt = Math.min(dt, .1); const surf = surfaces(world); this.ride(surf);
    for (let n = Math.ceil(dt * 120), h = dt / n; n--;) this.tick(h, world, surf);
  }
  /** keep standing on a window that moves, and fall when it is gone */
  ride(surf) {
    const o = this.on; if (!o) return;
    const all = surf.filter(s => s.id === o.id), any = all[0];
    if (!any) return this.drop();
    const dx = any.wx === undefined ? 0 : any.wx - o.wx, dy = any.y - o.y;
    if (any.wx !== undefined && Math.hypot(dx, dy) > 260) return this.drop();             // snapped away under him
    const now = all.find(s => this.x + dx >= s.x0 - 12 && this.x + dx <= s.x1 + 12);
    if (!now) return o.id.startsWith('floor') ? (this.x = clamp(this.x, any.x0, any.x1), this.y = any.y, this.on = any) : this.drop();
    this.x += dx; this.y = now.y; if (typeof this.goal === 'number') this.goal += dx;
    if (dx || dy) this.sv += clamp(-dy * .02, -.6, .6);
    this.on = now;
  }
  tick(dt, world, surf) {
    this.t += dt; const s = this.s;
    this.sv += (-this.squash * 420 - this.sv * 17) * dt; this.squash = clamp(this.squash + this.sv * dt, -.14, .28);
    this.energy = clamp(this.energy + (this.mode === 'sleep' ? .012 : this.mode === 'climb' || this.mode === 'roll' ? -.006 : -.0015) * dt, 0, 1);
    if (this.mode === 'held') return this.hang(dt);
    if (this.chase(dt, world) || this.fetch(dt, world)) return;
    if (this.mode !== 'roll' && this.mode !== 'jet' && this.mode !== 'wrestle' && this.mode !== 'sneak' && this.rot) { this.rot *= Math.exp(-9 * dt); if (Math.abs(this.rot) < .002) this.rot = 0 }
    switch (this.mode) {
      case 'fall': return this.fly(dt, world, surf);
      case 'jet': return this.rocket(dt, world, surf);
      case 'dizzy': if (this.t > this.plan) this.set('cry', 7); return;
      case 'wrestle': {
        if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) { this.sv += 1.6; this.dust(this.x, this.y, .5) }   // Duo throws him about
        if (this.t > this.plan) { this.rot = 0; this.set('sit', 3) } return;
      }
      case 'sneak': {                                             // peeks round the corner twice, then tiptoes in
        const d = this.dir;
        if (this.t < 3.2) { const peek = Math.sqrt(Math.max(0, Math.sin(this.t * Math.PI / .8))) * (Math.floor(this.t / .8) % 2 ? 0 : 1); this.x = this.edge - d * s * (140 - 148 * peek); this.rot = d * .24 * peek; return }
        this.creeping = true; this.rot = 0; this.x += d * 55 * s * dt; this.ph = (this.ph + 55 * dt / this.build.walk) % 1; this.lift = Math.abs(Math.sin(this.t * 6)) * 9 * s;
        const on = surf.find(f => f.id.startsWith('floor') && this.x >= f.x0 && this.x <= f.x1 && Math.abs(f.y - this.y) < 40); if (on && on.id !== this.on.id) { this.on = on; this.y = on.y }
        if ((this.x - this.edge) * d > 230 * s) { const goal = this.goal; this.set('walk'); this.goal = (goal - this.x) * d > 0 ? goal : this.x + d * 60 * s; this.sv += .8 }
        return;
      }
      case 'walk': {
        if (this.goal === 'bamboo') { const b = world.bamboo; if (!b) return this.set('stand', 1); const tx = b.x - this.dir * this.build.pole * s; if ((tx - this.x) * this.dir <= 1) return this.hug(b) }
        else if (this.goal !== 'lure' && this.goal !== 'ball' && (this.goal - this.x) * this.dir <= 1) return this.set('stand', this.between(1, 3));
        const v = 78 * s * this.speed * (this.goal === 'lure' || this.goal === 'ball' ? 1.7 : this.hurry ? 1.6 : 1); this.ph = (this.ph + v * dt / (this.build.walk * s)) % 1; return this.move(this.dir * v * dt, world, surf);
      }
      case 'roll': {
        const turn = 2 * Math.PI, left = turn - Math.abs(this.rot) % turn, v = Math.max(Math.abs(this.vx) - 420 * s * dt, 260 * s); this.vx = Math.sign(this.vx) * v;
        const d = v * dt / (ROLL_R * s); if (Math.floor(Math.abs(this.rot) / 1.6) !== Math.floor((Math.abs(this.rot) + d) / 1.6)) this.dust(this.x - Math.sign(this.vx) * 60 * s, this.y, .22 + Math.min(.3, v / 2600)); this.rot += Math.sign(this.vx) * d;
        if (v <= 420 * s && d >= left) { this.rot = 0; this.vx = 0; this.sv += .8; return this.set('sit', this.between(2, 4)) }
        return this.move(this.vx * dt, world, surf);
      }
      case 'climb': {
        const b = world.bamboo; if (!b) return this.drop(); this.x = b.x - this.dir * this.build.pole * s; const top = b.y - b.h + 300 * s;
        if (this.y > top && !this.rest) { const v = 42 * s * this.speed; this.y -= v * dt; this.ph = (this.ph + v * dt / (this.build.climb * s)) % 1 }
        else if (!this.rest) this.rest = this.between(2, 5);
        else if ((this.rest -= dt) <= 0) { this.rest = 0; this.set2('slide') }
        return;
      }
      case 'slide': {
        const b = world.bamboo; if (!b) return this.drop(); this.vy = Math.min(this.vy + GRAVITY * .3 * dt, 1000 * s); this.y += this.vy * dt; this.ph = (this.ph + dt * 1.6) % 1; this.happy = 1;
        if (this.y >= b.y) { this.y = b.y; this.on = surf.find(f => f.id.startsWith('floor') && Math.abs(f.y - b.y) < 2 && this.x >= f.x0 - 1 && this.x <= f.x1 + 1) || null; this.sv += this.vy / 260; this.dust(this.x, b.y, .75); this.vy = 0; if (!this.on) return this.drop(); this.set('sit', 2.5) }
        return;
      }
      default: if (this.t > this.plan) this.decide(world);
    }
  }
  /** the point you hold follows your hand, the rest of him swings below it */
  hang(dt) {
    const h = this.held, k = 1 - Math.exp(-38 * dt), px = h.cx, py = h.cy; h.cx += (h.tx - h.cx) * k; h.cy += (h.ty - h.cy) * k;
    const vx = (h.cx - px) / dt, vy = (h.cy - py) / dt, q = 1 - Math.exp(-16 * dt), ax = (vx - h.vx) * q / dt; h.vx += (vx - h.vx) * q; h.vy += (vy - h.vy) * q;
    h.ox *= Math.exp(-11 * dt); h.oy *= Math.exp(-11 * dt);
    const L = 190 * this.s, a = this.rot;
    this.spin += (-(GRAVITY * .55 / L) * Math.sin(a) + clamp(ax, -14000, 14000) * .55 / L * Math.cos(a) - this.spin * 3.4) * dt; this.spin = clamp(this.spin, -14, 14); this.rot += this.spin * dt;
    if (Math.abs(this.rot) > 1.25) { this.rot = Math.sign(this.rot) * 1.25; this.spin *= -.2 }
    this.x = h.cx + h.ox - this.grip.x * this.s; this.y = h.cy + h.oy - this.grip.y * this.s;
  }
  fly(dt, world, surf) {
    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL); this.vx *= Math.exp(-.25 * dt); const y0 = this.y; let nx = this.x + this.vx * dt; this.y += this.vy * dt;
    const m = 60 * this.s; if (!world.screens.some(s => nx - m >= s.x && nx - m < s.x + s.w) || !world.screens.some(s => nx + m >= s.x && nx + m < s.x + s.w)) {
      const L = Math.min(...world.screens.map(s => s.x)) + m, R = Math.max(...world.screens.map(s => s.x + s.w)) - m; if (nx <= L || nx >= R) { nx = clamp(nx, L, R); this.vx *= -.35 } }
    this.x = nx; if (this.vy < 0) return;
    const hit = surf.filter(s => nx >= s.x0 - 8 && nx <= s.x1 + 8 && y0 <= s.y + 2 && this.y >= s.y).sort((a, b) => a.y - b.y)[0];
    if (hit) return this.land(hit);
    // let go below the floor (over the Dock), or outside every screen: put him back
    const here = surf.filter(s => s.id.startsWith('floor') && nx >= s.x0 && nx <= s.x1).sort((a, b) => b.y - a.y)[0]; if (here ? this.y > here.y : this.y > Math.max(...surf.map(s => s.y))) { const f = here || surf[0]; this.x = clamp(this.x, f.x0 + m, f.x1 - m); this.land(f) }
  }
  land(f) {
    const v = this.vy; this.y = f.y; this.sv += Math.min(v / 210, 7); if (v > 420) this.dust(this.x, f.y, Math.min(1, v / 1700) * (.6 + Math.min(.4, Math.abs(this.vx) / 1500)));
    if (v > 750 && !this.bounced) { this.bounced = true; this.vy = -v * .2; return }
    const hard = this.y - (this.fallFrom ?? this.y) > 520; this.bounced = false; this.on = f; this.vy = 0;
    if (Math.abs(this.vx) > 380) { this.dir = Math.sign(this.vx); const v0 = clamp(this.vx, -1100, 1100); this.set('roll'); this.vx = v0; this.rot = 0; return }
    this.blocked = 0; this.vx = 0; this.dazed = hard; this.set('sit', hard ? 2.4 : 1.4);
  }
  move(dx, world, surf) {
    this.x += dx; const o = this.on; if (!o || (this.x >= o.x0 && this.x <= o.x1)) return;
    const near = surf.find(s => s !== o && this.x >= s.x0 && this.x <= s.x1 && Math.abs(s.y - o.y) < 40);
    if (near) {
      if (this.mode === 'walk' && typeof this.goal === 'number' && !this.meet && o.id.startsWith('floor') && near.id.startsWith('floor')) { const goal = this.goal, edge = dx > 0 ? o.x1 : o.x0; this.x = edge - Math.sign(dx) * 140 * this.s; this.set('sneak'); this.goal = goal; this.edge = edge; return }
      this.on = near; this.y = near.y; return }
    const below = surf.some(s => this.x >= s.x0 && this.x <= s.x1 && s.y > o.y);
    if (below) return this.drop(Math.sign(dx) * Math.max(110, Math.abs(this.vx)), -240);
    this.x = clamp(this.x, o.x0, o.x1); if (this.mode === 'roll') this.vx *= -1; else { this.blocked = Math.sign(dx); this.set('stand', 1) }
  }
}
