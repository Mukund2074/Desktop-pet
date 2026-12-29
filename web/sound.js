// His little noises, made on the spot so there are no audio files. Quiet on purpose.
export function voice() {
  let ac = null, noise = null;
  const ready = () => { if (!ac) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; ac = new A(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } if (ac.state === 'suspended') ac.resume(); return ac.state === 'running' ? ac : null };
  const env = (from, peak, attack, end) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, from); g.gain.exponentialRampToValueAtTime(peak, from + attack); g.gain.exponentialRampToValueAtTime(.0001, from + end); g.connect(ac.destination); return g };
  const tone = (at, len, f, peak, type = 'sine', attack = .02) => { const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; f.forEach((v, i) => i ? o.frequency.exponentialRampToValueAtTime(v, t + len * i / (f.length - 1)) : o.frequency.setValueAtTime(v, t)); o.connect(env(t, peak, attack, len)); o.start(t); o.stop(t + len + .02) };
  const hiss = (at, len, type, f, peak, attack = .01) => { const t = ac.currentTime + at, s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.value = f; s.connect(q); q.connect(env(t, peak, attack, len)); s.start(t, Math.random() * .5); s.stop(t + len + .02) };
  const SOUNDS = {
    squeak: p => { tone(0, .13, [620 * p, 1150 * p, 900 * p], .09, 'triangle'); tone(.15, .11, [760 * p, 1280 * p], .07, 'triangle') },
    whimper: p => { for (let i = 0; i < 3; i++) tone(i * .26, .22, [900 * p, 620 * p], .06, 'triangle', .05) },
    yawn: p => tone(0, 1.1, [380 * p, 620 * p, 250 * p], .06, 'triangle', .3),
    munch: () => { hiss(0, .09, 'bandpass', 1500, .16); hiss(.13, .07, 'bandpass', 2300, .1) },
    snore: p => { hiss(0, 1.2, 'lowpass', 260 * p, .09, .6); hiss(2, 1.4, 'lowpass', 520 * p, .03, .7) },
    thud: () => tone(0, .14, [150, 60], .12, 'sine', .008),
    boing: () => tone(0, .18, [230, 420, 300], .07, 'sine', .008),
  };
  return { play: (name, pitch = 1) => { if (ready()) SOUNDS[name](pitch) } };
}
