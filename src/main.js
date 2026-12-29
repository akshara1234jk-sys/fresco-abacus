import { PhysicsWorld } from './physics.js';
import { PuzzleState } from './puzzle.js';
import { FrescoRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const hudLevel = document.getElementById('hud-level');
const hudTarget = document.getElementById('hud-target');
const hudCurrent = document.getElementById('hud-current');
const hudMoves = document.getElementById('hud-moves');
const hudHint = document.getElementById('hud-hint');
const btnTilt = document.getElementById('btn-tilt');
const btnReset = document.getElementById('btn-reset');
const btnNext = document.getElementById('btn-next');
const winBanner = document.getElementById('win-banner');
const winSummary = document.getElementById('win-summary');
const btnWinNext = document.getElementById('btn-win-next');

const world = new PhysicsWorld();
const puzzle = new PuzzleState();
const renderer = new FrescoRenderer(canvas);

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let tiltMode = 0; // 0: off, 1: right, -1: left
let lastTime = performance.now();

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  world.resize(viewW, viewH);
}

function loadCurrentLevel() {
  const level = puzzle.currentLevel;
  world.loadLevel(level, viewW, viewH);
  winBanner.hidden = true;
  btnNext.disabled = true;
  hudHint.textContent = level.hint;
  updateHud();
}

function updateHud() {
  const sum = world.computeSum();
  hudLevel.textContent = String(puzzle.currentLevel.id);
  hudTarget.textContent = String(puzzle.currentLevel.target);
  hudCurrent.textContent = String(sum);
  hudMoves.textContent = String(puzzle.moves);

  if (puzzle.checkSolution(sum)) {
    btnNext.disabled = false;
    winSummary.textContent = `Solved in ${puzzle.moves} move${puzzle.moves === 1 ? '' : 's'}.`;
    winBanner.hidden = false;
  }
}

function getPointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  if (puzzle.solved) return;
  const pos = getPointerPos(event);
  if (world.startDrag(pos.x, pos.y)) {
    canvas.setPointerCapture(event.pointerId);
  }
});

canvas.addEventListener('pointermove', (event) => {
  if (!world.draggedBead) return;
  const pos = getPointerPos(event);
  world.moveDrag(pos.x);
});

function releaseDrag() {
  if (world.endDrag()) {
    puzzle.registerMove();
    updateHud();
  }
}

canvas.addEventListener('pointerup', releaseDrag);
canvas.addEventListener('pointercancel', releaseDrag);

btnTilt.addEventListener('click', () => {
  tiltMode = tiltMode === 0 ? 1 : tiltMode === 1 ? -1 : 0;
  world.gravityTilt = tiltMode * 0.45;
  btnTilt.textContent = tiltMode === 0 ? 'Tilt: Off' : tiltMode === 1 ? 'Tilt: Right' : 'Tilt: Left';
});

btnReset.addEventListener('click', () => {
  puzzle.reset();
  loadCurrentLevel();
});

function goNextLevel() {
  puzzle.nextLevel();
  loadCurrentLevel();
}

btnNext.addEventListener('click', goNextLevel);
btnWinNext.addEventListener('click', goNextLevel);

window.addEventListener('resize', resizeCanvas);

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  world.step(dt);
  renderer.render(world, puzzle, viewW, viewH, dt);
  hudCurrent.textContent = String(world.computeSum());

  if (!puzzle.solved) {
    if (puzzle.checkSolution(world.computeSum())) {
      btnNext.disabled = false;
      winSummary.textContent = `Solved in ${puzzle.moves} move${puzzle.moves === 1 ? '' : 's'}.`;
      winBanner.hidden = false;
    }
  }

  requestAnimationFrame(loop);
}

resizeCanvas();
loadCurrentLevel();
requestAnimationFrame(loop);
