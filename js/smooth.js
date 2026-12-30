/* Keeps the picture smooth on any machine. It watches the time from each picture to the next, gives up a step of the graphics when they come late, and takes it back once they have
   long come on time. Level 0 is everything, and each level above it is easier to draw; main.js decides what goes at each. The browser never tells how much time was left over,
   so a step back up is a trial: if the pictures come late again soon after, it was too much, and the next trial waits three times as long. Test: node test/smooth.js */
(function (root) {
  const { min, max } = Math, LATE = 0.024, CALM = 20, LONGEST = 1800, TRIAL = 12, SETTLE = 30;       // seconds: a picture later than this is late; on time before a first trial, and at the most; how long a trial lasts. Pictures left out after a change
  class Smooth {
    constructor(lowest, level = 0) { this.lowest = lowest; this.level = min(max(level, 0), lowest); this.wait = CALM; this.trial = 0; this.from = -1; this.first = 0; this.done = false; this.took = 0; this.again(); }
    /* after a pause or a change, the first pictures say nothing */
    again() { this.n = this.slow = this.calm = 0; }
    /* raw: seconds since the last picture. True when the level has changed */
    note(raw) {
      if (this.done || ++this.n < SETTLE) return false; const t = min(raw, 0.5), late = raw > LATE; this.took += (t - this.took) * (this.n === SETTLE ? 1 : 0.04);
      this.slow = min(60, max(0, this.slow + (late ? 1 : -0.6))); this.calm = late ? max(0, this.calm - 1) : this.calm + t; if (this.trial > 0) this.trial -= t;
      if (this.slow >= 60) {
        if (this.trial > 0) { this.wait = min(LONGEST, this.wait * 3); this.trial = 0; } if (this.from < 0) { this.from = this.level; this.first = this.took; } const was = this.level;
        /* If giving up everything did not help, the picture is not what holds things back (a phone saving power stops at 30 a second), so take it all back. */
        if (this.level < this.lowest) this.level++; else { this.done = true; if (this.took > this.first * 0.92) this.level = this.from; } this.again(); return this.level !== was;
      }
      if (this.level > 0 && this.calm >= this.wait) { this.level--; this.trial = TRIAL; this.from = -1; this.again(); return true; }
      return false;
    }
  }
  root.Smooth = Smooth; if (typeof module !== 'undefined') module.exports = Smooth;
})(typeof window !== 'undefined' ? window : globalThis);
