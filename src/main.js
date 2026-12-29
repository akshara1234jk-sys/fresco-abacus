import { PhysicsWorld } from './physics.js';
import { GameState } from './state.js';
import { FrescoRenderer } from './renderer.js';
import { FrescoAudio } from './audio.js';

const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.05;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudLevel = document.getElementById('hud-level');
const hudTarget = document.getElementById('hud-target');
const hudCurrent = document.getElementById('hud-current');
const hudMoves = document.getElementById('hud-moves');
const hudScore = document.getElementById('hud-score');
const hudTide = document.getElementById('hud-tide');
const hudDry = document.getElementById('hud-dry');
const hudLock = document.getElementById('hud-lock');
const hudHint = document.getElementById('hud-hint');
const btnAudio = document.getElementById('btn-audio');
const btnCheckpoint = document.getElementById('btn-checkpoint');
const btnPause = document.getElementById('btn-pause');
const btnTilt = document.getElementById('btn-tilt');
const btnReset = document.getElementById('btn-reset');
const btnNext = document.getElementById('btn-next');
const winBanner = document.getElementById('win-banner');
const mainMenu = document.getElementById('main-menu');
const btnPlay = document.getElementById('btn-play');
const btnInstructions = document.getElementById('btn-instructions');
const instructionsPanel = document.getElementById('instructions-panel');
const levelSelect = document.getElementById('level-select');
const winBadge = document.getElementById('win-badge');
const winTitle = document.getElementById('win-title');
const winSummary = document.getElementById('win-summary');
const btnWinNext = document.getElementById('btn-win-next');

const world = new PhysicsWorld();
const state = new GameState();
const renderer = new FrescoRenderer(canvas);
const audio = new FrescoAudio();

let lastTidePhase = 'slack';
let lastLockedCount = 0;

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let rafId = 0;
let lastTime = 0;
let accumulator = 0;

/**
 * Responsive DPR-aware canvas scaling.
 */
function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.max(1, Math.floor(rect.width));
  viewH = Math.max(1, Math.floor(rect.height));

  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  world.resize(viewW, viewH);
}

/**
 * Reactive UI sync driven exclusively by centralized GameState.
 */
state.subscribe((snap) => {
  hudLevel.textContent = String(snap.levelId);
  hudTarget.textContent = String(snap.targetSum);
  hudCurrent.textContent = String(snap.currentSum);
  const limit = state.currentLevel.moveLimit;
  hudMoves.textContent = limit ? `${snap.moves}/${limit}` : String(snap.moves);
  if (limit && snap.moves >= limit && snap.phase === 'playing') {
    hudHint.textContent = `Out of moves (${limit}/${limit})! Press R or click Reset to try again.`;
  } else {
    hudHint.textContent = snap.phase === 'paused' ? 'Paused — press P or click Resume.' : snap.hint;
  }

  btnPause.textContent = snap.phase === 'paused' ? 'Resume' : 'Pause';
  btnPause.disabled = snap.phase === 'solved';

  btnTilt.textContent =
    snap.tiltMode === 0 ? 'Tilt: Off' : snap.tiltMode === 1 ? 'Tilt: Right' : 'Tilt: Left';
  world.gravityTilt = snap.tiltMode * 0.45;

  const isSolved = snap.phase === 'solved';
  const isFailed = snap.phase === 'failed';
  hudScore.textContent = String(snap.totalScore);
  btnNext.disabled = !isSolved;
  winBanner.hidden = !(isSolved || isFailed);

  if (isSolved && snap.lastScoreBreakdown) {
    audio.playWin();
    const b = snap.lastScoreBreakdown;
    winBadge.textContent = 'Harmonia';
    winTitle.textContent = 'Puzzle Balanced';
    winSummary.textContent =
      `+${b.roundScore} pts (Base ${b.baseBonus} · Moves ${b.moveBonus} · Wet Plaster ${b.plasterBonus}) · Accuracy 100% · ${snap.moves} move${snap.moves === 1 ? '' : 's'}.`;
    btnWinNext.textContent = snap.levelId === 5 ? 'Play Again' : 'Next Level';
  } else if (isFailed) {
    const acc = Math.max(
      0,
      Math.round((1 - Math.abs(snap.targetSum - snap.currentSum) / Math.max(1, snap.targetSum)) * 100),
    );
    winBadge.textContent = 'Ledger Locked';
    winTitle.textContent = snap.failReason || 'Balance Lost';
    winSummary.textContent =
      `Final Sum ${snap.currentSum}/${snap.targetSum} · Accuracy ${acc}% · Score ${snap.totalScore}.`;
    btnWinNext.textContent = 'Retry Level';
  }
});

function loadCurrentLevel() {
  world.loadLevel(state.currentLevel, viewW, viewH);
  state.setSum(world.computeSum());
}

function getPointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

// Mouse / touch pointer handling
canvas.addEventListener('pointerdown', (event) => {
  if (state.data.phase !== 'playing') return;
  const pos = getPointerPos(event);
  if (world.startTileDrag(pos.x, pos.y)) {
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (world.startDrag(pos.x, pos.y)) {
    state.patch({ selectedRod: world.draggedBead.rodIndex });
    canvas.setPointerCapture(event.pointerId);
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (state.data.phase !== 'playing') return;
  const pos = getPointerPos(event);
  if (world.draggedTile) {
    if (world.moveTileDrag(pos.y)) {
      state.setSum(world.computeSum());
    }
    return;
  }
  if (!world.draggedBead) return;
  world.moveDrag(pos.x);
});

function releaseDrag() {
  if (world.draggedTile) {
    const result = world.endTileDrag();
    if (result.ended) {
      state.registerMove();
      state.setSum(world.computeSum());
    }
    return;
  }
  if (world.endDrag()) {
    state.registerMove();
    state.setSum(world.computeSum());
  }
}

canvas.addEventListener('pointerup', releaseDrag);
canvas.addEventListener('pointercancel', releaseDrag);

// Keyboard input handling
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();

  if (key === 'c') {
    world.saveCheckpoint();
    btnCheckpoint.textContent = 'Restore';
    return;
  }
  if (key === 'v') {
    if (world.restoreCheckpoint()) {
      state.setSum(world.computeSum());
    }
    return;
  }
  if (key === 'p') {
    state.togglePause();
    return;
  }
  if (key === 'r') {
    state.resetLevel();
    loadCurrentLevel();
    return;
  }
  if (key === 't') {
    state.cycleTilt();
    return;
  }
  if ((key === 'n' || key === 'enter') && state.data.phase === 'solved') {
    state.nextLevel();
    loadCurrentLevel();
    return;
  }

  if (state.data.phase !== 'playing') return;

  if (key === 'arrowup' || key === 'w') {
    event.preventDefault();
    state.selectRod(-1);
  } else if (key === 'arrowdown' || key === 's') {
    event.preventDefault();
    state.selectRod(1);
  } else if (key === 'arrowleft' || key === 'a') {
    event.preventDefault();
    if (world.nudgeRod(state.data.selectedRod, -1)) state.registerMove();
  } else if (key === 'arrowright' || key === 'd' || key === ' ') {
    event.preventDefault();
    if (world.nudgeRod(state.data.selectedRod, 1)) state.registerMove();
  }
});

// UI controls
btnAudio.addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  btnAudio.textContent = muted ? 'Sound: Off' : 'Sound: On';
});
btnCheckpoint.addEventListener('click', () => {
  if (!world.checkpoint) {
    world.saveCheckpoint();
    btnCheckpoint.textContent = 'Restore';
  } else {
    world.restoreCheckpoint();
    state.setSum(world.computeSum());
    world.checkpoint = null;
    btnCheckpoint.textContent = 'Save';
  }
});
btnPause.addEventListener('click', () => state.togglePause());
btnTilt.addEventListener('click', () => state.cycleTilt());
btnReset.addEventListener('click', () => {
  state.resetLevel();
  loadCurrentLevel();
});

function handleOverlayAction() {
  if (state.data.phase === 'failed') {
    state.resetLevel();
    loadCurrentLevel();
  } else {
    state.nextLevel();
    loadCurrentLevel();
  }
}

btnNext.addEventListener('click', () => {
  state.nextLevel();
  loadCurrentLevel();
});
btnWinNext.addEventListener('click', handleOverlayAction);

// Observe container and window resize
const resizeObserver = new ResizeObserver(resizeCanvas);
resizeObserver.observe(canvas.parentElement);
window.addEventListener('resize', resizeCanvas);

/**
 * Main animation loop with fixed-timestep physics accumulator.
 */
function updateEducationalFeedback(avgDryness) {
  if (state.currentLevel.tutorial || state.data.phase !== 'playing') return;
  const limit = state.currentLevel.moveLimit;
  if (limit && state.data.moves >= limit) return;

  const ledger = world.evaluateLedger(state.data.targetSum);
  const activeFormula = ledger.rodTotals
    .filter((r) => r.activeCount > 0)
    .map((r) => `${r.value}×${r.activeCount}`)
    .join(' + ');
  const calcText = activeFormula ? `${activeFormula} = ${ledger.sum}` : '0 active';

  let physicsNote = '';
  if (avgDryness >= 0.7) {
    physicsNote = 'Plaster nearly cured — friction is high, act before tracks lock!';
  } else if (world.tidePhase === 'flood' && Math.abs(world.tideForce) > 110) {
    physicsNote = 'Flood current pushes counters right →.';
  } else if (world.tidePhase === 'ebb' && Math.abs(world.tideForce) > 110) {
    physicsNote = '← Ebb current pulls counters left.';
  } else if (ledger.delta > 0) {
    physicsNote = `Need +${ledger.delta} more on the right side.`;
  } else if (ledger.delta < 0) {
    physicsNote = `Over by ${Math.abs(ledger.delta)} — slide counters left.`;
  }

  hudHint.textContent = physicsNote ? `${calcText} · ${physicsNote}` : calcText;
}

function updateTutorialHint() {
  if (!state.currentLevel.tutorial || state.data.phase !== 'playing') return;
  const ledger = world.evaluateLedger(state.data.targetSum);
  if (ledger.balanced) {
    state.patch({ hint: 'Step 3/3: Ledger balanced! Click Continue or press Enter.' });
  } else if (ledger.sum > ledger.targetSum) {
    state.patch({
      hint: `Too high (${ledger.sum}/${ledger.targetSum}). Slide beads back left to reduce by ${ledger.sum - ledger.targetSum}.`,
    });
  } else if (ledger.rodTotals[0]?.activeCount === 0) {
    state.patch({ hint: 'Step 1/3: Slide one bead on the 5 rod right of the center line.' });
  } else {
    state.patch({
      hint: `Step 2/3: Now slide ${ledger.delta} bead${ledger.delta === 1 ? '' : 's'} on the 1 rod to reach ${ledger.targetSum}.`,
    });
  }
}

function frame(now) {
  const frameDt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT);
  lastTime = now;

  if (state.data.phase === 'playing') {
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      world.step(FIXED_DT);
      accumulator -= FIXED_DT;
    }
    const avgDryness = world.rods.length
      ? world.rods.reduce((acc, r) => acc + r.dryness, 0) / world.rods.length
      : 0;
    state.setSum(world.computeSum(), avgDryness);
    updateTutorialHint();
    updateEducationalFeedback(avgDryness);

    // Update live telemetry HUD
    hudTide.textContent =
      world.tidePhase === 'slack' ? 'Slack' : world.tidePhase === 'flood' ? 'Flood →' : '← Ebb';
    hudDry.textContent = `${Math.round(avgDryness * 100)}%`;

    let minRemaining = Infinity;
    for (const r of world.rods) {
      if (r.locked || r.dryRate <= 0) continue;
      minRemaining = Math.min(minRemaining, (1 - r.dryness) / r.dryRate);
    }
    // Sound cues for tide reversal and plaster rod locking
    if (world.tidePhase !== lastTidePhase && world.tidePhase !== 'slack') {
      audio.playTideReversal();
    }
    lastTidePhase = world.tidePhase;

    const lockedCount = world.rods.filter((r) => r.locked).length;
    if (lockedCount > lastLockedCount) {
      audio.playLock();
    }
    lastLockedCount = lockedCount;

    if (world.rods.length > 0 && world.rods.every((r) => r.locked) && state.data.phase === 'playing') {
      state.fail('All plaster tracks cured and locked.');
    }
    const moveLimit = state.currentLevel.moveLimit;
    if (moveLimit && state.data.moves >= moveLimit && state.data.phase === 'playing') {
      state.fail(`Move limit (${moveLimit}) reached.`);
    }

    hudLock.textContent = world.rods.every((r) => r.locked)
      ? 'Locked'
      : Number.isFinite(minRemaining)
        ? `${Math.ceil(minRemaining)}s`
        : 'Calm';
  }

  renderer.render(world, state.data, viewW, viewH, frameDt);
  rafId = requestAnimationFrame(frame);
}

function startLevel(index) {
  state.patch({
    phase: 'playing',
    failReason: '',
    levelIndex: index,
    moves: 0,
    currentSum: 0,
    selectedRod: 0,
  });
  const level = state.currentLevel;
  state.patch({ targetSum: level.target, hint: level.hint });
  mainMenu.hidden = true;
  loadCurrentLevel();
}

btnPlay.addEventListener('click', () => {
  audio.unlock();
  startLevel(0);
});
btnInstructions.addEventListener('click', () => {
  instructionsPanel.hidden = !instructionsPanel.hidden;
});
levelSelect.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-level]');
  if (!btn) return;
  startLevel(Number(btn.dataset.level));
});

function start() {
  resizeCanvas();
  loadCurrentLevel();
  lastTime = performance.now();
  rafId = requestAnimationFrame(frame);
}

start();

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId);
  resizeObserver.disconnect();
});
