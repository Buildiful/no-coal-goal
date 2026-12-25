/* No-Coal Goal: deterministic, DOM-independent arcade rules. */
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NoCoalGoalEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const MAX_HEALTH_POINTS = 5;
  function difficulty(elapsed) {
    // The ramp has a ceiling, so rapid play remains physically possible.
    return { speed: Math.min(.86, .285 + elapsed * .0048),
      interval: Math.max(.34, 1.03 - elapsed * .0060) };
  }
  class Game {
    constructor(random = Math.random) { this.random = random; this.reset(); }
    reset() {
      this.state = 'ready'; this.elapsed = 0; this.spawnIn = 0;
      this.items = []; this.score = 0; this.mistakes = 0; this.nextId = 0;
      this.counts = {coal:0, gift:0}; this.events = [];
    }
    start() { this.reset(); this.state = 'playing'; this.spawn(); this.spawnIn = difficulty(0).interval; }
    pause() { if (this.state === 'playing') { this.state = 'paused'; return true; } return false; }
    resume() { if (this.state === 'paused') { this.state = 'playing'; return true; } return false; }
    spawn() {
      const type = this.random() < .46 ? 'coal' : 'gift';
      const item = { id: ++this.nextId, type, progress: 0, variant: Math.floor(this.random() * 5) };
      this.items.push(item);
      this.events.push({kind:'spawn',item:{...item}});
      return item;
    }
    mistake(item, reason, side=null) {
      this.mistakes++;
      this.events.push({kind:'mistake',reason,side,item:{...item}});
      if (this.mistakes >= MAX_HEALTH_POINTS) {
        this.state = 'over';
        this.events.push({kind:'over',score:this.score});
      }
    }
    sort(side) {
      if (this.state !== 'playing' || !['coal','gift'].includes(side) || !this.items.length) return null;
      const item = this.items.shift();
      if (side === item.type) {
        this.score++; this.counts[side]++;
        this.events.push({kind:'correct',side,item:{...item}});
      } else this.mistake(item,'wrong',side);
      return item;
    }
    advance(seconds) {
      if (this.state !== 'playing' || !Number.isFinite(seconds) || seconds <= 0) return;
      // Small integration slices avoid frame-rate-dependent spawning and misses.
      while (seconds > 1e-9 && this.state === 'playing') {
        const dt = Math.min(.025, seconds); seconds -= dt; this.elapsed += dt;
        const d = difficulty(this.elapsed);
        for (const item of this.items) item.progress += d.speed * dt;
        while (this.items.length && this.items[0].progress >= 1 && this.state === 'playing') {
          const item = this.items.shift(); item.progress = 1; this.mistake(item,'miss');
        }
        if (this.state !== 'playing') break;
        this.spawnIn -= dt;
        if (this.spawnIn <= 0) { this.spawn(); this.spawnIn += d.interval; }
      }
    }
    drain() { return this.events.splice(0); }
    get healthPoints() { return MAX_HEALTH_POINTS - this.mistakes; }
  }
  return { Game, difficulty, MAX_HEALTH_POINTS };
});
