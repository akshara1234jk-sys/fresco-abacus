/**
 * Lightweight 2D rod-constrained physics engine for the Fresco Abacus.
 * Beads slide along horizontal bronze rods with velocity, damping,
 * kinetic sliding friction, optional gravity tilt, elastic bead-to-bead
 * collisions, draggable value tiles, and interconnected rod network impulses.
 */

const BEAD_COLORS = [
  { base: '#b5543c', light: '#d67c63', dark: '#733021' }, // Terracotta
  { base: '#c88f32', light: '#e4b866', dark: '#7d5517' }, // Ochre
  { base: '#2d4f6c', light: '#547b9c', dark: '#1a2f42' }, // Lapis
  { base: '#566a47', light: '#7b9468', dark: '#34422a' }, // Olive
];

const TILE_VALUES = [1, 2, 5, 10, 20];

export class PhysicsWorld {
  constructor() {
    this.frame = { x: 0, y: 0, w: 600, h: 360, padding: 36 };
    this.rods = [];
    this.beads = [];
    this.links = []; // connected rod pairs: [{ a, b, factor }]
    this.gravityTilt = 0; // -1..1 horizontal gravity bias
    this.tideTime = 0;
    this.tidePeriod = 12; // seconds per full ebb/flood cycle
    this.tideStrength = 140; // peak tide acceleration (px/s²)
    this.tideForce = 0; // current signed acceleration (+flood right, -ebb left)
    this.tidePhase = 'slack'; // 'flood' | 'ebb' | 'slack'
    this.damping = 0.94;
    this.slidingFriction = 190; // constant kinetic friction (px/s²) along bronze rods
    this.restitution = 0.42;
    this.draggedBead = null;
    this.draggedTile = null;
    this.checkpoint = null;
    this.dragOffsetX = 0;
    this.lastDragX = 0;
    this.lastDragTime = 0;
  }

  resize(viewW, viewH) {
    const maxW = Math.min(viewW * 0.86, 860);
    const maxH = Math.min(viewH * 0.56, 440);
    const w = Math.max(300, maxW);
    const h = Math.max(220, maxH);
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;

    const prevLeft = this.frame.x + this.frame.padding;
    const prevSpan = Math.max(1, this.frame.w - this.frame.padding * 2);

    this.frame = { x, y, w, h, padding: Math.round(Math.min(w, h) * 0.08) };

    const newLeft = this.frame.x + this.frame.padding;
    const newSpan = Math.max(1, this.frame.w - this.frame.padding * 2);
    const rodCount = this.rods.length;

    if (rodCount === 0) return;

    const usableH = this.frame.h - this.frame.padding * 2;
    const stepY = rodCount > 1 ? usableH / (rodCount - 1) : 0;

    for (let i = 0; i < rodCount; i++) {
      const rod = this.rods[i];
      rod.y = rodCount > 1
        ? this.frame.y + this.frame.padding + i * stepY
        : this.frame.y + this.frame.h / 2;
      rod.xStart = newLeft;
      rod.xEnd = newLeft + newSpan;
      rod.dividerX = newLeft + newSpan * 0.5;
    }

    const radius = this.computeBeadRadius(rodCount);
    for (const bead of this.beads) {
      const rod = this.rods[bead.rodIndex];
      const norm = (bead.x - prevLeft) / prevSpan;
      bead.radius = radius;
      bead.x = Math.max(rod.xStart + radius, Math.min(rod.xEnd - radius, newLeft + norm * newSpan));
      bead.y = rod.y;
    }
  }

  computeBeadRadius(rodCount) {
    const usableH = this.frame.h - this.frame.padding * 2;
    const byHeight = (usableH / Math.max(1, rodCount)) * 0.38;
    const byWidth = (this.frame.w - this.frame.padding * 2) / 24;
    return Math.max(14, Math.min(28, byHeight, byWidth));
  }

  loadLevel(level, viewW, viewH) {
    this.rods = [];
    this.beads = [];
    this.links = [];
    this.draggedBead = null;
    this.draggedTile = null;

    this.resize(viewW, viewH);

    const rodCount = level.rods.length;
    const dryScale = level.dryRateScale ?? 1;
    this.tideStrength = level.tideStrength ?? 140;
    this.tidePeriod = level.tidePeriod ?? 12;
    this.tideForce = 0;
    this.tideTime = 0;
    this.tidePhase = this.tideStrength === 0 ? 'slack' : 'flood';
    const usableH = this.frame.h - this.frame.padding * 2;
    const stepY = rodCount > 1 ? usableH / (rodCount - 1) : 0;
    const xStart = this.frame.x + this.frame.padding;
    const xEnd = this.frame.x + this.frame.w - this.frame.padding;
    const radius = this.computeBeadRadius(rodCount);
    const gap = 2;

    level.rods.forEach((spec, rIdx) => {
      const y = rodCount > 1
        ? this.frame.y + this.frame.padding + rIdx * stepY
        : this.frame.y + this.frame.h / 2;

      this.rods.push({
        index: rIdx,
        y,
        xStart,
        xEnd,
        value: spec.value,
        label: spec.label ?? String(spec.value),
        dividerX: xStart + (xEnd - xStart) * 0.5,
        dryness: 0, // 0 = wet plaster, 1 = fully cured/locked
        dryRate: (0.012 + rIdx * 0.004) * dryScale, // staggered curing per rod
        locked: false,
      });

      const palette = BEAD_COLORS[rIdx % BEAD_COLORS.length];
      const activeCount = Math.max(0, Math.min(spec.count, spec.active ?? 0));
      const inactiveCount = spec.count - activeCount;

      for (let b = 0; b < spec.count; b++) {
        const isRight = b >= inactiveCount;
        const bx = isRight
          ? xEnd - radius - (spec.count - 1 - b) * (radius * 2 + gap)
          : xStart + radius + b * (radius * 2 + gap);

        this.beads.push({
          id: `${rIdx}-${b}`,
          rodIndex: rIdx,
          order: b,
          x: bx,
          y,
          vx: 0,
          radius,
          palette,
          value: spec.value,
        });
      }
    });

    // Connect adjacent rods into an interconnected abacus network
    for (let i = 0; i < this.rods.length - 1; i++) {
      this.links.push({ a: i, b: i + 1, factor: 0.45 });
    }
  }

  /**
   * Propagates a sympathetic physics impulse to rods connected to `sourceRodIndex`.
   */
  propagateNetworkImpulse(sourceRodIndex, impulseVx) {
    for (const link of this.links) {
      let targetIdx = -1;
      if (link.a === sourceRodIndex) targetIdx = link.b;
      else if (link.b === sourceRodIndex) targetIdx = link.a;
      if (targetIdx === -1) continue;

      const coupledVx = impulseVx * link.factor;
      for (const bead of this.beads) {
        if (bead.rodIndex === targetIdx) {
          bead.vx += coupledVx;
        }
      }
    }
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);

    // Update reversing tide current (alternates smoothly between flood and ebb)
    this.tideTime += clampedDt;
    const wave = Math.sin((this.tideTime / this.tidePeriod) * Math.PI * 2);
    this.tideForce = wave * this.tideStrength;
    this.tidePhase = Math.abs(wave) < 0.12 ? 'slack' : wave > 0 ? 'flood' : 'ebb';

    const gravityAccel = this.gravityTilt * 420;
    const netAccel = gravityAccel + this.tideForce;

    // Advance progressive lime plaster drying per rod
    for (const rod of this.rods) {
      if (rod.locked) continue;
      rod.dryness = Math.min(1, rod.dryness + rod.dryRate * clampedDt);
      if (rod.dryness >= 1) {
        rod.locked = true;
      }
    }

    // Integrate velocity, gravity tilt, tide current, damping, and drying-scaled sliding friction
    for (const bead of this.beads) {
      if (bead === this.draggedBead) continue;
      const rod = this.rods[bead.rodIndex];
      if (rod.locked) {
        bead.vx = 0;
        continue;
      }
      bead.vx += netAccel * clampedDt;

      if (bead.vx !== 0) {
        const localFriction = this.slidingFriction * (1 + rod.dryness * 2.5);
        const frictionStep = localFriction * clampedDt;
        if (Math.abs(bead.vx) <= frictionStep && Math.abs(netAccel) < localFriction * 0.6) {
          bead.vx = 0;
        } else {
          bead.vx -= Math.sign(bead.vx) * frictionStep;
        }
      }

      bead.vx *= Math.pow(this.damping, clampedDt * 60);
      if (Math.abs(bead.vx) < 2) bead.vx = 0;
      bead.x += bead.vx * clampedDt;
    }

    // Resolve wall clamps and bead-to-bead collisions per rod
    const passes = 4;
    for (let p = 0; p < passes; p++) {
      for (let r = 0; r < this.rods.length; r++) {
        const rod = this.rods[r];
        const row = this.beads
          .filter((b) => b.rodIndex === r)
          .sort((a, b) => a.order - b.order);

        for (let i = 0; i < row.length - 1; i++) {
          const a = row[i];
          const b = row[i + 1];
          const minDist = a.radius + b.radius + 1;
          const dist = b.x - a.x;

          if (dist < minDist) {
            const overlap = minDist - dist;
            if (a === this.draggedBead) {
              b.x += overlap;
              b.vx = Math.max(b.vx, a.vx * 0.85);
            } else if (b === this.draggedBead) {
              a.x -= overlap;
              a.vx = Math.min(a.vx, b.vx * 0.85);
            } else {
              a.x -= overlap * 0.5;
              b.x += overlap * 0.5;
              const relV = b.vx - a.vx;
              if (relV < 0) {
                const impulse = (-(1 + this.restitution) * relV) * 0.5;
                a.vx -= impulse;
                b.vx += impulse;
              }
            }
          }
        }

        for (const bead of row) {
          const minX = rod.xStart + bead.radius;
          const maxX = rod.xEnd - bead.radius;
          if (bead.x < minX) {
            bead.x = minX;
            if (bead.vx < 0) bead.vx = -bead.vx * this.restitution;
          } else if (bead.x > maxX) {
            bead.x = maxX;
            if (bead.vx > 0) bead.vx = -bead.vx * this.restitution;
          }
          bead.y = rod.y;
        }
      }
    }
  }

  pickTile(px, py) {
    const tx = this.frame.x - 4;
    for (const rod of this.rods) {
      const dx = px - tx;
      const dy = py - rod.y;
      if (dx * dx + dy * dy <= 22 * 22) {
        return rod;
      }
    }
    return null;
  }

  cycleTileValue(rodIndex) {
    const rod = this.rods[rodIndex];
    if (!rod || rod.locked) return false;
    const idx = TILE_VALUES.indexOf(rod.value);
    const nextVal = TILE_VALUES[(idx + 1) % TILE_VALUES.length];
    rod.value = nextVal;
    rod.label = String(nextVal);
    for (const bead of this.beads) {
      if (bead.rodIndex === rodIndex) {
        bead.value = nextVal;
        bead.vx += (bead.x >= rod.dividerX ? 1 : -1) * 45;
      }
    }
    this.propagateNetworkImpulse(rodIndex, 90);
    return true;
  }

  startTileDrag(px, py) {
    const rod = this.pickTile(px, py);
    if (!rod || rod.locked) return false;
    this.draggedTile = { rodIndex: rod.index, startY: py, moved: false };
    return true;
  }

  moveTileDrag(py) {
    if (!this.draggedTile) return false;
    const { rodIndex, startY } = this.draggedTile;

    const minY = this.frame.y + this.frame.padding;
    const maxY = this.frame.y + this.frame.h - this.frame.padding;
    const clampedY = Math.max(minY, Math.min(maxY, py));

    if (Math.abs(clampedY - startY) > 10) {
      this.draggedTile.moved = true;
    }

    const targetRod = this.rods.find((r) => Math.abs(clampedY - r.y) < 22 && r.index !== rodIndex);
    if (targetRod) {
      const src = this.rods[rodIndex];
      const tmpVal = src.value;
      const tmpLabel = src.label;
      src.value = targetRod.value;
      src.label = targetRod.label;
      targetRod.value = tmpVal;
      targetRod.label = tmpLabel;
      this.draggedTile.rodIndex = targetRod.index;
      this.draggedTile.moved = true;
      return true;
    }
    return false;
  }

  endTileDrag() {
    if (!this.draggedTile) return { ended: false, cycled: false };
    const { rodIndex, moved } = this.draggedTile;
    this.draggedTile = null;
    if (!moved) {
      this.cycleTileValue(rodIndex);
      return { ended: true, cycled: true };
    }
    return { ended: true, cycled: false };
  }

  pickBead(px, py) {
    for (let i = this.beads.length - 1; i >= 0; i--) {
      const b = this.beads[i];
      const dx = px - b.x;
      const dy = py - b.y;
      if (dx * dx + dy * dy <= (b.radius + 6) * (b.radius + 6)) {
        return b;
      }
    }
    return null;
  }

  startDrag(px, py) {
    const bead = this.pickBead(px, py);
    if (!bead) return false;
    if (this.rods[bead.rodIndex].locked) return false;
    this.draggedBead = bead;
    this.dragOffsetX = bead.x - px;
    this.lastDragX = bead.x;
    this.lastDragTime = performance.now();
    bead.vx = 0;
    return true;
  }

  moveDrag(px) {
    if (!this.draggedBead) return;
    const bead = this.draggedBead;
    const rod = this.rods[bead.rodIndex];
    const now = performance.now();
    const dt = Math.max(0.008, (now - this.lastDragTime) / 1000);
    const targetX = Math.max(
      rod.xStart + bead.radius,
      Math.min(rod.xEnd - bead.radius, px + this.dragOffsetX),
    );
    bead.vx = (targetX - this.lastDragX) / dt;
    bead.x = targetX;
    this.lastDragX = targetX;
    this.lastDragTime = now;
  }

  endDrag() {
    if (!this.draggedBead) return false;
    const bead = this.draggedBead;
    bead.vx = Math.max(-900, Math.min(900, bead.vx * 0.7));
    if (Math.abs(bead.vx) > 220) {
      this.propagateNetworkImpulse(bead.rodIndex, bead.vx * 0.35);
    }
    this.draggedBead = null;
    return true;
  }

  nudgeRod(rodIndex, direction) {
    const rod = this.rods[rodIndex];
    if (!rod || rod.locked) return false;
    const row = this.beads
      .filter((b) => b.rodIndex === rodIndex)
      .sort((a, b) => a.order - b.order);

    const candidate = direction > 0
      ? [...row].reverse().find((b) => b.x < rod.dividerX)
      : row.find((b) => b.x >= rod.dividerX);

    const target = candidate || (direction > 0 ? row[row.length - 1] : row[0]);
    if (!target) return false;
    target.vx += direction * 560;
    this.propagateNetworkImpulse(rodIndex, direction * 240);
    return true;
  }

  /**
   * Saves a ledger checkpoint of current bead positions, rod values, and dryness.
   */
  saveCheckpoint() {
    this.checkpoint = {
      rods: this.rods.map((r) => ({
        index: r.index,
        value: r.value,
        label: r.label,
        dryness: r.dryness,
        locked: r.locked,
      })),
      beads: this.beads.map((b) => ({ id: b.id, x: b.x })),
    };
    return true;
  }

  /**
   * Restores the previously saved ledger checkpoint.
   */
  restoreCheckpoint() {
    if (!this.checkpoint) return false;
    for (const saved of this.checkpoint.rods) {
      const rod = this.rods[saved.index];
      if (!rod) continue;
      rod.value = saved.value;
      rod.label = saved.label;
      rod.dryness = saved.dryness;
      rod.locked = saved.locked;
    }
    for (const saved of this.checkpoint.beads) {
      const bead = this.beads.find((b) => b.id === saved.id);
      if (bead) {
        bead.x = saved.x;
        bead.vx = 0;
      }
    }
    return true;
  }

  computeSum() {
    let total = 0;
    for (const rod of this.rods) {
      const row = this.beads.filter((b) => b.rodIndex === rod.index);
      for (const bead of row) {
        if (bead.x >= rod.dividerX) {
          total += rod.value;
        }
      }
    }
    return total;
  }

  evaluateLedger(targetSum = 0, columnCount = 6) {
    const rodTotals = [];
    const columnTotals = Array.from({ length: columnCount }, (_, colIndex) => ({
      colIndex,
      count: 0,
      total: 0,
    }));

    const x0 = this.frame.x;
    const span = Math.max(1, this.frame.w);
    let sum = 0;

    for (const rod of this.rods) {
      const row = this.beads.filter((b) => b.rodIndex === rod.index);
      let activeCount = 0;

      for (const bead of row) {
        const colIdx = Math.max(
          0,
          Math.min(columnCount - 1, Math.floor(((bead.x - x0) / span) * columnCount)),
        );
        columnTotals[colIdx].count += 1;
        columnTotals[colIdx].total += rod.value;

        if (bead.x >= rod.dividerX) {
          activeCount += 1;
        }
      }

      const rodTotal = activeCount * rod.value;
      sum += rodTotal;
      rodTotals.push({
        index: rod.index,
        value: rod.value,
        activeCount,
        total: rodTotal,
      });
    }

    const delta = targetSum - sum;
    return {
      rodTotals,
      columnTotals,
      sum,
      targetSum,
      delta,
      balanced: delta === 0,
    };
  }
}
