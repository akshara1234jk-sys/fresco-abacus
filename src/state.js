/**
 * Centralized game state manager for G1261 Fresco Abacus.
 * Uses a lightweight observer pattern so the HUD, renderer, and loop
 * stay synchronized from a single source of truth.
 */

import { LEVELS } from './puzzle.js';

export class GameState {
  constructor() {
    this.data = {
      phase: 'playing', // 'playing' | 'paused' | 'solved' | 'failed'
      failReason: '',
      levelIndex: 0,
      moves: 0,
      currentSum: 0,
      targetSum: LEVELS[0].target,
      hint: LEVELS[0].hint,
      tiltMode: 0, // 0: off, 1: right, -1: left
      selectedRod: 0,
      totalScore: 0,
      lastScoreBreakdown: null,
    };
    this.listeners = new Set();
  }

  get currentLevel() {
    return LEVELS[this.data.levelIndex];
  }

  get snapshot() {
    return { ...this.data, levelId: this.currentLevel.id };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  emit() {
    const snap = this.snapshot;
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  patch(updates) {
    let changed = false;
    for (const [key, value] of Object.entries(updates)) {
      if (this.data[key] !== value) {
        this.data[key] = value;
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  setSum(sum, avgDryness = 0) {
    if (this.data.currentSum === sum && this.data.phase !== 'playing') return;
    const solvedNow = this.data.phase === 'playing' && sum === this.data.targetSum;
    if (solvedNow) {
      const baseBonus = 500 * this.currentLevel.id;
      const moveBonus = Math.max(0, 300 - this.data.moves * 15);
      const plasterBonus = Math.round(Math.max(0, 1 - avgDryness) * 300);
      const roundScore = baseBonus + moveBonus + plasterBonus;
      this.patch({
        currentSum: sum,
        phase: 'solved',
        totalScore: this.data.totalScore + roundScore,
        lastScoreBreakdown: { baseBonus, moveBonus, plasterBonus, roundScore },
      });
      return;
    }
    this.patch({ currentSum: sum });
  }

  registerMove() {
    if (this.data.phase === 'playing') {
      this.patch({ moves: this.data.moves + 1 });
    }
  }

  fail(reason) {
    if (this.data.phase !== 'playing') return;
    this.patch({ phase: 'failed', failReason: reason });
  }

  togglePause() {
    if (this.data.phase === 'solved' || this.data.phase === 'failed') return;
    this.patch({ phase: this.data.phase === 'paused' ? 'playing' : 'paused' });
  }

  cycleTilt() {
    const next = this.data.tiltMode === 0 ? 1 : this.data.tiltMode === 1 ? -1 : 0;
    this.patch({ tiltMode: next });
    return next;
  }

  selectRod(delta) {
    const count = this.currentLevel.rods.length;
    const next = (this.data.selectedRod + delta + count) % count;
    this.patch({ selectedRod: next });
  }

  resetLevel() {
    const level = this.currentLevel;
    this.patch({
      phase: 'playing',
      failReason: '',
      moves: 0,
      currentSum: 0,
      targetSum: level.target,
      hint: level.hint,
      selectedRod: 0,
    });
  }

  nextLevel() {
    const nextIndex = (this.data.levelIndex + 1) % LEVELS.length;
    const level = LEVELS[nextIndex];
    this.patch({
      phase: 'playing',
      failReason: '',
      levelIndex: nextIndex,
      moves: 0,
      currentSum: 0,
      targetSum: level.target,
      hint: level.hint,
      selectedRod: 0,
    });
  }
}
