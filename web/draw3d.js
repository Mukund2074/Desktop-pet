// The 3D panda: pictures rendered in Blender (art/rig_panda.py), shown in the same units as the drawn one.
import { BOX, kit, swirl, tears, flame } from './draw.js';
const X = 60, Y = 64, W = 356, H = 380, U = .8385, FEET = 416.8, SEG = 128.62;     // frame cut-out, design units per pixel, feet line, one bamboo section
const FRAMES = { dizzy: 24, cry: 8, jet: 8, wave: 8, stand: 12, joy: 6, blink: 1, sit: 12, eat: 16, sleep: 12, held: 12, bar: 12, hug: 12, paw: 12, walk: 16, climb: 16, slide: 8 };
const LOOP = { dizzy: 1.25, cry: .97, jet: 1.1, wave: .75, stand: 2.6, joy: 2.6, blink: 1, sit: 4, eat: 2.4, sleep: 3.6, held: 1.5, bar: 1.7, hug: 3, paw: 1.1 };   // seconds; the others follow his steps
const FACE = { stand: [-35, -180, 17, 39, -180, 17, 2, -173, 12], sit: [-49, -155, 17, 22, -155, 17, -17, -147, 12] };
let SPOT = {};      // where eyes and nozzles are in each frame, measured while rendering
const I = {}; let ready = null;
export const load3d = () => ready ??= (async () => { SPOT = (await import('./parts3d/spots.json')).default; const f = import.meta.glob('./parts3d/*.webp', { query: '?url', import: 'default' }); await Promise.all(Object.entries(f).map(async ([k, url]) => { const c = new Image(); c.src = await url(); await c.decode(); I[k.slice(10, -5)] = c })) })();

export function pose3d(name, h, a, state) {
  state.solid = (FACE[name] || []).map((v, i) => i % 3 === 0 ? (v + BOX.x) * 2 : i % 3 === 1 ? (v + BOX.y) * 2 : v * 2);
  if (name === 'stand') name = state.pet > .45 ? 'joy' : a.t % 4.1 < .15 ? 'blink' : name;
  const n = FRAMES[name], q = name === 'sit' && a.dazed ? 11 : (LOOP[name] ? a.t / LOOP[name] : a.ph) % 1 * n, i = Math.floor(q), f = name === 'dizzy' ? 0 : q - i;      // his rolling head moves too far to blend
  const one = (k, alpha) => { if (alpha > .004) { h.globalAlpha = alpha; h.drawImage(I[name], k % n * W, 0, W, H, (X - 218) * U, (Y - FEET) * U, W * U, H * U) } };
  const spots = SPOT[name]?.[i].map((p, k) => p.map((v, c) => { const u = v + (SPOT[name][(i + 1) % n][k][c] - v) * f; return c ? (u - FEET) * U : (u - 218) * U }));
  h.save(); if (name === 'jet') { h.translate(a.power < .5 ? Math.sin(a.t * 70) * 1.2 : 0, -14); for (const [x, y] of spots) flame(h, x, y - 3, a.t + x, a.power); one(i, 1); one(i + 1, f); if (a.got) kit.bamboo(h, -8, -166, -.06, 84) }
  else { if (name === 'paw') { h.translate(97, -184); h.rotate(.3); h.translate(-97, 184) } h.globalCompositeOperation = 'lighter'; one(i, 1 - f); one(i + 1, f); if (name === 'bar') { h.globalAlpha = 1; h.globalCompositeOperation = 'destination-over'; vines(h) } } h.restore();      // blend neighbouring frames so he moves smoothly
  if (name === 'dizzy') spots.forEach(([x, y], k) => swirl(h, x, y, k ? -1 : 1)); if (name === 'cry' && state.pet < .35) tears(h, spots, a.t);
}
/** the trapeze hangs from your pointer on two vines */
function vines(h) { h.lineCap = 'round'; for (const q of [-1, 1]) for (const [w, c] of [[5, '#4d7a2e'], [2.4, '#8fbe58']]) { h.lineWidth = w; h.strokeStyle = c; h.beginPath(); h.moveTo(0, -332); h.quadraticCurveTo(q * 66, -262, q * 112, -172); h.stroke() } h.fillStyle = '#56822f'; h.beginPath(); h.arc(0, -332, 6, 0, 7); h.fill() }
/** whole sections only, so it always starts at a joint: returns its real height */
export const bamboo3dHeight = H => Math.max(4, Math.round(H / (SEG * U))) * SEG * U;
export function paintBamboo3d(g, H) {
  const im = I.bamboo, n = Math.round(H / (SEG * U)), w = im.width, cut = Math.max(0, 10 - n) * SEG, up = Math.max(0, n - 10) * SEG;
  for (let i = 0; i < n - 10; i++) g.drawImage(im, 0, im.height - SEG, w, SEG, -w / 2 * U, -(i + 1) * SEG * U, w * U, SEG * U + .6);
  g.drawImage(im, 0, 0, w, im.height - cut, -w / 2 * U, -(im.height - cut + up) * U, w * U, (im.height - cut) * U);
}
