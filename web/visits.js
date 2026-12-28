// When he comes and goes: he visits, plays for a while, says goodbye and comes back later. Times in minutes, clock in milliseconds.
export class Visits {
  constructor({ every = 60, stay = 5 } = {}) { this.every = every; this.stay = stay; this.here = false; this.came = 0; this.until = Infinity }
  /** every = 0 means he lives here and never leaves */
  plan(every, stay, now) { this.every = every; this.stay = stay; if (this.here) this.until = every ? Math.max(this.came + stay * 6e4, now + 1e4) : Infinity }
  come(now) { this.here = true; this.came = now; this.until = this.every ? now + this.stay * 6e4 : Infinity }
  /** time to say goodbye? Not while you are busy with him: then he stays another half minute. */
  due(now, busy) { if (!this.here || now < this.until) return false; if (busy) { this.until = now + 3e4; return false } return true }
  /** he is gone: how many seconds until he is back, or null when only you can call him */
  leave(now) { this.here = false; this.until = Infinity; return this.wait(now) }
  wait(now) { return this.every ? Math.max(60, (this.came + this.every * 6e4 - now) / 1000) : null }
}
