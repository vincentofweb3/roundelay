'use strict';
// The rules of Roundelay. No drawing, no sound, no camera: feed it a breath level from 0 (empty) to 1 (full).
(function (root) {
  // 'up' lifts rise as you breathe in. 'down' lifts hang from a counterweight and sink as you breathe in.
  const FULL = 0.72, EMPTY = 0.3, RATE = 30, HANDOVER = 0.8, MIN_BREATHS = 2;

  class Round {
    constructor({ lifts, seconds, kinds }) {
      this.lifts = lifts; this.kinds = kinds || new Array(lifts).fill('up'); this.seconds = seconds; this.takes = []; this.won = false;
      this.rewind();
    }
    rewind() {
      this.t = 0; this.live = []; this.light = { at: 0, move: 0 };
      this.breaths = 0; this.high = false; this.levels = new Array(this.lifts).fill(0);
    }
    get turn() { return this.takes.length; }          // which lift the player is breathing for
    active(i) { return i < this.takes.length || (i === this.turn && !this.won); }
    // How high lift i stands. A lift nobody breathes for yet rests at the bottom.
    height(i) { return !this.active(i) ? 0 : this.kinds[i] === 'down' ? 1 - this.levels[i] : this.levels[i]; }
    levelOf(i, t = this.t) {
      const take = this.takes[i];
      if (!take) return i === this.turn && !this.won ? this.levels[i] : 0;
      const p = Math.min(take.length - 1, Math.max(0, t * RATE)), a = Math.floor(p), b = Math.min(take.length - 1, a + 1);
      return take[a] + (take[b] - take[a]) * (p - a);
    }
    step(dt, breath) {
      const events = [];
      this.t += dt;
      const me = this.turn;
      if (me < this.lifts) {
        while (this.live.length < Math.min(this.t, this.seconds) * RATE) this.live.push(breath);
        if (!this.high && breath > FULL) { this.high = true; this.breaths++; }
        if (this.high && breath < EMPTY) this.high = false;
      }
      for (let i = 0; i < this.lifts; i++) this.levels[i] = i === me ? breath : this.takes[i] ? this.levelOf(i) : 0;

      const l = this.light;
      if (l.at < this.lifts) {
        if (l.move > 0) {
          l.move += dt / HANDOVER;
          if (l.move >= 1) { l.at++; l.move = 0; events.push(l.at === this.lifts ? 'bell' : 'landed'); }
        } else if (this.height(l.at) > FULL && (l.at === this.lifts - 1 || this.height(l.at + 1) < EMPTY)) {
          l.move = 0.001; events.push('handover');
        }
      }
      if (this.t >= this.seconds) events.push(this.endLoop());
      return events;
    }
    endLoop() {
      if (this.won || this.turn >= this.lifts) { this.rewind(); return 'round'; }
      const me = this.turn, last = me === this.lifts - 1;
      const carried = this.light.at > me;
      if (carried && (last || this.breaths >= MIN_BREATHS)) {
        this.takes.push(this.live);
        if (last) this.won = true;
        this.rewind();
        return last ? 'won' : 'sealed';
      }
      const why = !carried ? 'missed' : 'more-breaths';
      this.rewind();
      return why;
    }
    undoTake() { if (!this.won) { if (this.t < 2 && this.takes.length) this.takes.pop(); this.rewind(); } }
  }
  // Five floors. The first asks you to breathe against yourself, the last to breathe with yourself.
  const FLOORS = [
    { name: 'Answer', kinds: ['up', 'up'] },
    { name: 'Counterweight', kinds: ['up', 'down'] },
    { name: 'Round', kinds: ['up', 'up', 'up'] },
    { name: 'Turnabout', kinds: ['up', 'up', 'down'] },
    { name: 'Unison', kinds: ['up', 'down', 'up'] },
  ];
  // Which phase wins each take: true means breathe opposite to your first self.
  const opposite = (kinds) => kinds.reduce((out, k, i) => { out.push(i === 0 ? false : out[i - 1] !== (kinds[i - 1] === k)); return out; }, []);
  const api = { Round, FLOORS, opposite, FULL, EMPTY, RATE };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
