/**
 * Procedural Web Audio synthesizer for G1261 Fresco Abacus.
 * Generates a gentle Renaissance Dorian lute arpeggio loop and tactile
 * sound effects for tile sliding, collisions, tide reversals, locking, and wins.
 */

const DORIAN_CHORDS = [
  [146.83, 220.0, 293.66, 349.23], // Dm
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G
  [164.81, 220.0, 261.63, 329.63], // Am/E
];

export class FrescoAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const chord = DORIAN_CHORDS[Math.floor(this.step / 4) % DORIAN_CHORDS.length];
      const freq = chord[this.step % 4];
      this.playPluck(freq, 0.032, 1.1);
      this.step += 1;
    }, 680);
  }

  playPluck(freq, gainPeak = 0.04, duration = 0.9) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSlide() {
    if (this.muted || !this.ctx) return;
    this.playPluck(380 + Math.random() * 60, 0.028, 0.08);
  }

  playCollision() {
    if (this.muted || !this.ctx) return;
    this.playPluck(260 + Math.random() * 50, 0.04, 0.12);
  }

  playTideReversal() {
    if (this.muted || !this.ctx) return;
    this.playPluck(110, 0.035, 0.65);
  }

  playLock() {
    if (this.muted || !this.ctx) return;
    this.playPluck(98, 0.07, 0.3);
  }

  playWin() {
    if (this.muted || !this.ctx) return;
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      window.setTimeout(() => this.playPluck(f, 0.06, 1.3), i * 110);
    });
  }
}
