/**
 * Puzzle definitions and state progression for G1261 Fresco Abacus.
 */

export const LEVELS = [
  {
    id: 1,
    target: 7,
    tutorial: true,
    tideStrength: 0,
    dryRateScale: 0,
    hint: 'Step 1/3: Slide one bead on the 5 rod to the right side.',
    rods: [
      { label: '5', value: 5, count: 2, active: 0 },
      { label: '1', value: 1, count: 5, active: 0 },
    ],
  },
  {
    id: 2,
    target: 27,
    tideStrength: 165,
    dryRateScale: 1.0,
    hint: 'Linked rods shift together under the tide. Balance to 27 before the plaster dries!',
    rods: [
      { label: '10', value: 10, count: 3, active: 1 },
      { label: '5', value: 5, count: 3, active: 1 },
      { label: '2', value: 2, count: 4, active: 0 },
      { label: '1', value: 1, count: 5, active: 2 },
    ],
  },
  {
    id: 3,
    target: 48,
    tideStrength: 210,
    tidePeriod: 8,
    dryRateScale: 1.25,
    hint: 'Strong shifting tides and 5 linked tracks. Reach 48 before the plaster sets!',
    rods: [
      { label: '20', value: 20, count: 2, active: 1 },
      { label: '10', value: 10, count: 3, active: 1 },
      { label: '5', value: 5, count: 3, active: 0 },
      { label: '2', value: 2, count: 4, active: 2 },
      { label: '1', value: 1, count: 5, active: 1 },
    ],
  },
  {
    id: 4,
    target: 63,
    tideStrength: 245,
    tidePeriod: 6,
    dryRateScale: 1.8,
    moveLimit: 12,
    hint: 'Rapid plaster curing & fierce tides! Reach 63 within 12 moves.',
    rods: [
      { label: '20', value: 20, count: 3, active: 1 },
      { label: '10', value: 10, count: 3, active: 1 },
      { label: '5', value: 5, count: 3, active: 1 },
      { label: '2', value: 2, count: 4, active: 1 },
      { label: '1', value: 1, count: 5, active: 1 },
    ],
  },
  {
    id: 5,
    target: 77,
    tideStrength: 270,
    tidePeriod: 5,
    dryRateScale: 2.1,
    moveLimit: 10,
    hint: 'Ultimate Dome Challenge: balance to 77 in 10 moves before the ledger locks!',
    rods: [
      { label: '25', value: 25, count: 3, active: 1 },
      { label: '10', value: 10, count: 3, active: 1 },
      { label: '5', value: 5, count: 3, active: 1 },
      { label: '2', value: 2, count: 4, active: 1 },
      { label: '1', value: 1, count: 5, active: 1 },
    ],
  },
];

export class PuzzleState {
  constructor() {
    this.levelIndex = 0;
    this.moves = 0;
    this.solved = false;
  }

  get currentLevel() {
    return LEVELS[this.levelIndex];
  }

  get hasNext() {
    return this.levelIndex < LEVELS.length - 1;
  }

  reset() {
    this.moves = 0;
    this.solved = false;
  }

  nextLevel() {
    if (this.hasNext) {
      this.levelIndex += 1;
    } else {
      this.levelIndex = 0;
    }
    this.reset();
  }

  registerMove() {
    if (!this.solved) {
      this.moves += 1;
    }
  }

  checkSolution(currentSum) {
    if (!this.solved && currentSum === this.currentLevel.target) {
      this.solved = true;
      return true;
    }
    return false;
  }
}
