// Hats and scarves, the night blanket and the ball. Units are the panda's design units.
const path = (g, fill, draw) => { g.fillStyle = fill; g.beginPath(); draw(); g.fill() };
const shade = (g, x0, x1, a, b) => { const q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, b); q.addColorStop(.38, a); q.addColorStop(1, b); return q };
const puff = (g, x, y, r, c = '#fffdf8') => { const q = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); q.addColorStop(0, c); q.addColorStop(1, '#d9d3cf'); path(g, q, () => g.arc(x, y, r, 0, 7)) };

const HAT = {
  bow(g) { g.translate(46, -66); g.rotate(.45); for (const d of [-1, 1]) path(g, shade(g, -30, 30, '#ff8fb0', '#d9537d'), () => { g.moveTo(0, 0); g.bezierCurveTo(d * 12, -22, d * 34, -18, d * 30, 0); g.bezierCurveTo(d * 34, 18, d * 12, 20, 0, 0) }); path(g, '#c9406c', () => g.ellipse(0, 0, 8, 10, 0, 0, 7)) },
  flower(g) { g.translate(52, -62); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); path(g, '#ffd3e2', () => g.ellipse(0, -13, 9, 13, 0, 0, 7)); g.restore() } path(g, '#ffc93c', () => g.arc(0, 0, 8, 0, 7)) },
  party(g) { g.translate(8, -74); g.rotate(.14); path(g, shade(g, -30, 30, '#7fc8ff', '#3f7fd0'), () => { g.moveTo(-32, 6); g.lineTo(0, -72); g.lineTo(32, 6); g.quadraticCurveTo(0, 18, -32, 6) }); g.strokeStyle = '#ffe27a'; g.lineWidth = 7; for (const y of [-14, -40]) { const w = 32 * (y + 72) / 78; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + 9, w, y); g.stroke() } puff(g, 0, -74, 10, '#fff2a8') },
  santa(g) { g.translate(0, -68); path(g, shade(g, -55, 70, '#ef4a46', '#a81e24'), () => { g.moveTo(-52, 2); g.bezierCurveTo(-40, -58, 22, -74, 56, -42); g.quadraticCurveTo(80, -20, 80, 12); g.lineTo(66, 10); g.quadraticCurveTo(60, -16, 42, -22); g.quadraticCurveTo(52, -6, 52, 2) }); for (let x = -52; x <= 52; x += 13) puff(g, x, 4 + Math.abs(x) * .14 - 7, 11); puff(g, 74, 18, 14) },
  beanie(g) { g.translate(0, -62); path(g, shade(g, -55, 55, '#74b98c', '#3d7a58'), () => { g.moveTo(-58, 8); g.bezierCurveTo(-58, -62, 58, -62, 58, 8); g.quadraticCurveTo(0, -8, -58, 8) }); path(g, shade(g, -60, 60, '#5ca078', '#32674a'), () => { g.moveTo(-60, 2); g.quadraticCurveTo(0, -16, 60, 2); g.lineTo(58, 18); g.quadraticCurveTo(0, 0, -58, 18) }); puff(g, 0, -46, 14) },
  straw(g) { g.translate(0, -66); path(g, shade(g, -90, 90, '#f2d488', '#c49a4a'), () => g.ellipse(0, 4, 88, 17, 0, 0, 7)); path(g, shade(g, -46, 46, '#f6dd99', '#c9a154'), () => { g.moveTo(-46, 2); g.bezierCurveTo(-44, -50, 44, -50, 46, 2); g.quadraticCurveTo(0, 14, -46, 2) }); path(g, '#c8503f', () => { g.moveTo(-45, -10); g.quadraticCurveTo(0, 4, 45, -10); g.lineTo(46, 1); g.quadraticCurveTo(0, 15, -46, 1) }) },
};
const SCARF = { red: ['#e8534c', '#a5252a', '#fff4ee'], blue: ['#5d9be0', '#2b5c9e', '#eaf3ff'], green: ['#79b85a', '#47793a', '#f0f7e6'] };

/** what suits the month: used when the choice is "auto" */
export function outfit(wear, month) {
  const by = [['beanie', 'blue'], ['beanie', 'blue'], ['flower', 'none'], ['flower', 'none'], ['flower', 'none'], ['straw', 'none'], ['straw', 'none'], ['straw', 'none'], ['bow', 'none'], ['beanie', 'green'], ['beanie', 'green'], ['santa', 'red']][month];
  return { hat: wear.hat === 'auto' ? by[0] : wear.hat, scarf: wear.scarf === 'auto' ? by[1] : wear.scarf };
}
/** drawn around the head's centre; `turned` is the three-quarter head */
export function hat(g, name, turned) { if (!HAT[name]) return; g.save(); if (turned) g.translate(4, 0); HAT[name](g); g.restore() }
/** drawn before the head, so the head covers its top edge */
export function scarf(g, name, turned) {
  const c = SCARF[name]; if (!c) return; g.save(); if (turned) g.translate(-10, 0);
  const band = () => { g.moveTo(-68, 46); g.quadraticCurveTo(0, 74, 68, 46); g.quadraticCurveTo(76, 72, 62, 84); g.quadraticCurveTo(0, 112, -62, 84); g.quadraticCurveTo(-76, 72, -68, 46) };
  const tail = () => { g.moveTo(22, 90); g.quadraticCurveTo(34, 122, 28, 146); g.lineTo(58, 140); g.quadraticCurveTo(62, 112, 50, 84) };
  for (const d of [tail, band]) { path(g, shade(g, -70, 70, c[0], c[1]), d); g.save(); g.clip(); g.strokeStyle = c[2]; g.globalAlpha = .55; g.lineWidth = 6; for (let x = -80; x < 90; x += 34) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 14, 150); g.stroke() } g.restore() }
  g.restore();
}
/** over him while he sleeps after midnight */
export function blanket(g, t) {
  const b = Math.sin(t * 1.2) * 2; g.save();
  const shape = () => { g.moveTo(-18, -6); g.bezierCurveTo(-8, -72 - b, 40, -108 - b, 82, -102 - b); g.bezierCurveTo(130, -96 - b, 152, -46, 158, -4); g.quadraticCurveTo(70, 10, -18, -6) };
  path(g, shade(g, -20, 160, '#9db8ee', '#5f7bbd'), shape); g.save(); g.beginPath(); shape(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 5; for (let x = -60; x < 220; x += 38) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 62, -120); g.moveTo(x, -120); g.lineTo(x + 62, 10); g.stroke() } g.restore();
  g.strokeStyle = '#eef3ff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, -8); g.bezierCurveTo(-8, -72 - b, 40, -108 - b, 82, -102 - b); g.stroke(); g.restore();
}
/** the ball, centred at (0,0), radius r */
export function paintBall(g, r, turn) {
  g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip(); g.rotate(turn); ['#ef5350', '#fffaf2', '#4a90e2', '#fffaf2', '#ffc93c', '#fffaf2'].forEach((c, i) => path(g, c, () => { g.moveTo(0, 0); g.arc(0, 0, r, i * Math.PI / 3, (i + 1) * Math.PI / 3) })); path(g, '#fffaf2', () => g.arc(0, 0, r * .22, 0, 7)); g.rotate(-turn);
  const q = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r * 1.1); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(40,20,30,.38)'); path(g, q, () => g.arc(0, 0, r, 0, 7)); g.restore();
}

/** the cartoon dust cloud around two pandas who are fighting; (0,0) is the ground between them */
export function paintScuffle(g, t, strength) {
  g.save(); g.globalAlpha = strength;
  const cloud = (x, y, r, a) => { const q = g.createRadialGradient(x - r * .25, y - r * .3, r * .15, x, y, r); q.addColorStop(0, `rgba(250,240,222,${a})`); q.addColorStop(.7, `rgba(219,197,163,${a * .9})`); q.addColorStop(1, 'rgba(196,170,134,0)'); path(g, q, () => g.arc(x, y, r, 0, 7)) };
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + t * 5, x = Math.cos(a) * (175 + 25 * Math.sin(t * 9 + i)), y = -48 + Math.sin(a) * 46; cloud(x, y, 44 + 16 * Math.sin(t * 7 + i * 2), .95) }
  for (let i = 0; i < 5; i++) cloud(-100 + i * 50, -20 + 8 * Math.sin(t * 13 + i), 48, .9);
  const beat = Math.floor(t * 5), rnd = n => { const v = Math.sin(beat * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v) };
  for (let i = 0; i < 4; i++) { g.save(); g.translate((rnd(i) - .5) * 420, -30 - rnd(i + 9) * 260); g.rotate(rnd(i + 4) * 2); path(g, i % 2 ? '#ffd257' : '#fff', () => { for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 19, b = k * Math.PI / 5; g.lineTo(Math.cos(b) * r, Math.sin(b) * r) } }); g.strokeStyle = '#d9992a'; g.lineWidth = 2; g.stroke(); g.restore() }
  g.translate((rnd(20) - .5) * 260, -250 - rnd(21) * 40); g.rotate((rnd(22) - .5) * .5); g.font = '900 44px ui-rounded, "SF Pro Rounded", system-ui'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#fff'; const word = ['POW!', 'BONK!', 'OOF!', 'BAM!'][beat % 4]; g.strokeText(word, 0, 0); g.fillStyle = '#e8534c'; g.fillText(word, 0, 0);
  g.restore();
}
