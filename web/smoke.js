// Brown dust when he lands, and the smoke bomb he comes and goes with. Every cloud has its own small canvas that is removed when it is over.
const R = (a, b) => a + (b - a) * Math.random(), soft = {};
function blob(c) { if (soft[c]) return soft[c]; const e = document.createElement('canvas'); e.width = e.height = 64; const g = e.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(.45, `rgba(${c},.72)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return soft[c] = e }
const EARTH = ['168,132,90', '146,110,72', '194,162,120'], CLOUD = ['255,255,255', '236,240,242', '214,222,226', '250,244,232'];

export class Smoke {
  constructor(stage) { this.stage = stage; this.list = [] }
  get busy() { return this.list.length > 0 }
  open(x, y, s, w, h, ox, oy, bits, extra) { const c = document.createElement('canvas'), k = Math.min(1.5, devicePixelRatio || 1); c.width = w * s * k; c.height = h * s * k; Object.assign(c.style, { width: w * s + 'px', height: h * s + 'px', transform: `translate(${x - ox * s}px,${y - oy * s}px)` }); this.stage.append(c); const g = c.getContext('2d'); g.setTransform(s * k, 0, 0, s * k, ox * s * k, oy * s * k); this.list.push({ c, g, w, h, ox, oy, bits, t: 0, ...extra }) }
  /** x, y in window pixels, s = his scale, power 0..1 */
  dust(x, y, s, power) {
    const bits = []; for (let i = 0, n = 16 + 18 * power; i < n; i++) { const d = i % 2 ? 1 : -1, f = R(.05, 1); bits.push({ x: d * R(0, 52), y: -R(0, 8), vx: d * f * (120 + 520 * power), vy: -R(8, 95) * (.4 + power), r: R(11, 19), grow: R(20, 42) * (.5 + power), life: R(.45, .95), a: .5, c: EARTH[i % 3] }) }
    for (let i = 0; i < 12 * power; i++) bits.push({ x: R(-40, 40), y: -2, vx: R(-230, 230), vy: -R(90, 260) * power, r: R(1.3, 2.8), life: R(.35, .6), a: .85, c: '112,80,48', grit: true });
    this.open(x, y, s, 540, 220, 270, 200, bits);
  }
  bomb(x, y, s) {
    const bits = []; for (let i = 0; i < 46; i++) { const a = R(0, 6.283), v = R(40, 980); bits.push({ x: Math.cos(a) * 18, y: Math.sin(a) * 18, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, r: R(38, 60), grow: R(45, 85), life: R(.6, 1.15), a: .92, c: CLOUD[i % 4] }) }
    this.open(x, y, s, 720, 720, 360, 360, bits, { bomb: true });
  }
  /** one small cloud behind the jetpack */
  trail(x, y, s) { const bits = []; for (let i = 0; i < 4; i++) bits.push({ x: (i % 2 ? 66 : -66) + R(-6, 6), y: -R(0, 12), vx: R(-50, 50), vy: R(40, 160), r: R(8, 13), grow: R(12, 24), life: R(.4, .8), a: .55, c: CLOUD[i], air: true }); this.open(x, y, s, 260, 170, 130, 50, bits) }
  step(dt) {
    this.list = this.list.filter(p => { p.t += dt; const g = p.g; let live = false; g.clearRect(-p.ox, -p.oy, p.w, p.h);
      if (p.bomb) for (const lag of [0, .09]) { const u = (p.t - lag) / .5; if (u > 0 && u < 1) { live = true; const r = 40 + 255 * (1 - (1 - u) ** 3); g.globalAlpha = (1 - u) * .7; g.strokeStyle = lag ? '#ffe9a8' : '#fff'; g.lineWidth = 16 * (1 - u) + 1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke() } }      // shock waves
      for (const b of p.bits) { const u = p.t / b.life; if (u >= 1) continue; live = true; const drag = Math.exp(-(b.grit ? .6 : 5) * dt); b.vx *= drag; b.vy = b.vy * drag + (b.grit ? 760 : p.bomb ? -20 : -14) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (!p.bomb && !b.air && b.y > 0) { b.y = 0; b.vy *= -.3 }
        g.globalAlpha = b.a * (b.grit ? 1 - u ** 3 : Math.min(1, u * 9) * (1 - u) ** 1.3); if (b.grit) { g.fillStyle = `rgb(${b.c})`; g.beginPath(); g.arc(b.x, b.y - b.r, b.r, 0, 7); g.fill() } else { const r = b.r + b.grow * (1 - (1 - u) ** 2); g.drawImage(blob(b.c), b.x - r, b.y - r * (p.bomb ? 1 : .8), r * 2, r * 2) } }
      if (p.bomb && p.t < .14) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 210); q.addColorStop(0, 'rgba(255,250,220,1)'); q.addColorStop(1, 'rgba(255,225,140,0)'); g.globalAlpha = 1 - p.t / .14; g.fillStyle = q; g.fillRect(-210, -210, 420, 420) }
      g.globalAlpha = 1; if (!live) p.c.remove(); return live });
  }
}
