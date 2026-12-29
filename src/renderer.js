/**
 * HTML5 2D Canvas renderer for the G1261 Fresco Abacus.
 * Draws a warm lime-plaster fresco background, carved timber/stone frame,
 * horizontal bronze rods, center counting line, and ceramic beads.
 */

export class FrescoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.animTime = 0;
    this.dust = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.008,
      vy: 0.004 + Math.random() * 0.008,
      alpha: 0.12 + Math.random() * 0.2,
    }));
  }

  render(world, state, width, height, dt) {
    if (state.phase !== 'paused') {
      this.animTime += dt;
    }
    const tideNorm = Math.max(-1, Math.min(1, world.tideForce / Math.max(1, world.tideStrength)));
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);

    this.drawFrescoBackground(ctx, width, height, tideNorm);
    this.drawAbacusFrame(ctx, world, state.targetSum);
    this.drawTideStreamlines(ctx, world, tideNorm);
    this.drawRods(ctx, world, state.selectedRod);
    this.drawBeads(ctx, world, state.phase === 'solved');
    this.drawDustMotes(ctx, width, height, state.phase === 'paused' ? 0 : dt);
  }

  drawTideStreamlines(ctx, world, tideNorm) {
    if (Math.abs(tideNorm) < 0.08) return;
    const { x, y, w, h } = world.frame;
    const dir = Math.sign(tideNorm);
    const alpha = Math.min(0.28, Math.abs(tideNorm) * 0.26);
    ctx.save();
    ctx.strokeStyle = dir > 0 ? `rgba(45, 79, 108, ${alpha})` : `rgba(181, 84, 60, ${alpha})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const sy = y + 28 + ((h - 56) * i) / 5;
      const offset = ((this.animTime * 90 * Math.abs(tideNorm) + i * 73) % (w - 40));
      const sx = dir > 0 ? x + 20 + offset : x + w - 20 - offset;
      const seg = 28 + Math.abs(tideNorm) * 26;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dir * seg, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFrescoBackground(ctx, w, h, tideNorm = 0) {
    // 1. Warm lime-plaster base wash
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.3, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    grad.addColorStop(0, '#f2e8d4');
    grad.addColorStop(0.55, '#dfd0b4');
    grad.addColorStop(1, '#bda680');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle plaster hairline cracks & aging patches
    this.drawPlasterTexture(ctx, w, h);

    // 3. Vaulted Renaissance dome arch & coffered ribs
    this.drawDomeVault(ctx, w, h);

    // 4. Timber dome scaffolds, cross-bracing & pulley hoist
    this.drawScaffolding(ctx, w, h);

    // 5. Horizontal architectural ledgers & mosaic frieze bands
    this.drawArchitecturalLedgers(ctx, w, h);

    // 6. Fluted decorated columns framing left and right
    this.drawColumns(ctx, w, h);

    // 7. Hanging plumb line (historical construction element)
    this.drawPlumbLine(ctx, w, h, tideNorm);
  }

  drawPlasterTexture(ctx, w, h) {
    ctx.save();
    // Soft ochre/terracotta plaster washes
    ctx.fillStyle = 'rgba(181, 84, 60, 0.04)';
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.28, w * 0.2, h * 0.16, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(200, 143, 50, 0.05)';
    ctx.beginPath();
    ctx.ellipse(w * 0.78, h * 0.35, w * 0.22, h * 0.18, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Subtle fresco grid (sinopia layout marks)
    ctx.strokeStyle = 'rgba(115, 76, 48, 0.055)';
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDomeVault(ctx, w, h) {
    const cx = w * 0.5;
    const cy = h * 0.62;
    const r = Math.min(w * 0.46, h * 0.64);

    ctx.save();
    // Recessed dome shadow wash
    const domeGrad = ctx.createRadialGradient(cx, cy - r * 0.45, r * 0.08, cx, cy, r);
    domeGrad.addColorStop(0, 'rgba(45, 79, 108, 0.14)');
    domeGrad.addColorStop(0.65, 'rgba(181, 84, 60, 0.07)');
    domeGrad.addColorStop(1, 'rgba(92, 64, 44, 0.16)');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Outer & inner stone arch rings
    ctx.strokeStyle = 'rgba(92, 64, 44, 0.28)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0, false);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(200, 143, 50, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 12, Math.PI, 0, false);
    ctx.stroke();

    // Radial dome ribs
    ctx.strokeStyle = 'rgba(92, 64, 44, 0.16)';
    ctx.lineWidth = 2;
    const ribCount = 8;
    for (let i = 1; i < ribCount; i++) {
      const angle = Math.PI + (Math.PI * i) / ribCount;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * (r * 0.22), cy + Math.sin(angle) * (r * 0.22));
      ctx.lineTo(cx + Math.cos(angle) * (r - 6), cy + Math.sin(angle) * (r - 6));
      ctx.stroke();
    }

    // Oculus ring at top of dome
    ctx.strokeStyle = 'rgba(92, 64, 44, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.92, r * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawScaffolding(ctx, w, h) {
    ctx.save();
    const timber = 'rgba(110, 74, 42, 0.28)';
    const timberDark = 'rgba(72, 46, 26, 0.34)';

    // Left & right scaffold towers behind the abacus
    const leftX = w * 0.13;
    const rightX = w * 0.87;
    const bayW = Math.min(68, w * 0.075);
    const topY = h * 0.16;
    const botY = h * 0.88;
    const tiers = 4;
    const tierH = (botY - topY) / tiers;

    const drawTower = (x0) => {
      const x1 = x0 + bayW;
      ctx.strokeStyle = timberDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, topY);
      ctx.lineTo(x0, botY);
      ctx.moveTo(x1, topY);
      ctx.lineTo(x1, botY);
      ctx.stroke();

      for (let i = 0; i <= tiers; i++) {
        const ty = topY + i * tierH;
        // Horizontal wooden plank
        ctx.strokeStyle = timber;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0 - 8, ty);
        ctx.lineTo(x1 + 8, ty);
        ctx.stroke();

        // Diagonal cross-bracing
        if (i < tiers) {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x0, ty);
          ctx.lineTo(x1, ty + tierH);
          ctx.moveTo(x1, ty);
          ctx.lineTo(x0, ty + tierH);
          ctx.stroke();
        }
      }
    };

    drawTower(leftX - bayW * 0.5);
    drawTower(rightX - bayW * 0.5);

    // Upper scaffold catwalk bridge + pulley wheel
    const bridgeY = h * 0.19;
    ctx.strokeStyle = timberDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(leftX, bridgeY);
    ctx.lineTo(rightX, bridgeY);
    ctx.stroke();

    // Pulley hoist on right-of-center beam
    const pulleyX = w * 0.72;
    ctx.strokeStyle = timberDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pulleyX, bridgeY);
    ctx.lineTo(pulleyX, bridgeY + 18);
    ctx.stroke();

    ctx.fillStyle = 'rgba(143, 107, 54, 0.5)';
    ctx.beginPath();
    ctx.arc(pulleyX, bridgeY + 24, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hoist rope
    ctx.strokeStyle = 'rgba(92, 64, 44, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pulleyX - 8, bridgeY + 24);
    ctx.lineTo(pulleyX - 8, bridgeY + 96);
    ctx.stroke();
    ctx.restore();
  }

  drawArchitecturalLedgers(ctx, w, h) {
    ctx.save();
    // Upper stone cornice ledger
    const topY = h * 0.12;
    ctx.fillStyle = 'rgba(110, 86, 62, 0.18)';
    ctx.fillRect(0, topY - 12, w, 12);
    ctx.fillStyle = 'rgba(247, 240, 224, 0.45)';
    ctx.fillRect(0, topY, w, 3);

    // Lower wainscot ledger & mosaic floor band
    const botY = h * 0.86;
    ctx.fillStyle = 'rgba(92, 68, 46, 0.22)';
    ctx.fillRect(0, botY, w, 10);
    ctx.fillStyle = 'rgba(68, 48, 32, 0.16)';
    ctx.fillRect(0, botY + 10, w, h - (botY + 10));

    // Plaster mosaic diamond frieze along the lower ledger
    const tileSize = 18;
    const count = Math.ceil(w / tileSize) + 1;
    for (let i = 0; i < count; i++) {
      const tx = i * tileSize;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(181, 84, 60, 0.28)' : 'rgba(45, 79, 108, 0.26)';
      ctx.beginPath();
      ctx.moveTo(tx + tileSize * 0.5, botY + 14);
      ctx.lineTo(tx + tileSize - 2, botY + 23);
      ctx.lineTo(tx + tileSize * 0.5, botY + 32);
      ctx.lineTo(tx + 2, botY + 23);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawColumns(ctx, w, h) {
    if (w < 540) return; // keep small screens uncluttered

    const colW = Math.min(48, w * 0.048);
    const topY = h * 0.12;
    const botY = h * 0.86;
    const positions = [24, w - 24 - colW];

    ctx.save();
    for (const x of positions) {
      // Column shaft gradient
      const colGrad = ctx.createLinearGradient(x, 0, x + colW, 0);
      colGrad.addColorStop(0, '#c8b290');
      colGrad.addColorStop(0.35, '#efe4cf');
      colGrad.addColorStop(0.75, '#cfb996');
      colGrad.addColorStop(1, '#9d8461');
      ctx.fillStyle = colGrad;
      ctx.fillRect(x, topY + 22, colW, botY - topY - 40);

      // Vertical flutes
      ctx.strokeStyle = 'rgba(92, 68, 46, 0.22)';
      ctx.lineWidth = 1.2;
      for (let f = 1; f < 5; f++) {
        const fx = x + (colW * f) / 5;
        ctx.beginPath();
        ctx.moveTo(fx, topY + 26);
        ctx.lineTo(fx, botY - 22);
        ctx.stroke();
      }

      // Capital (top ornament)
      ctx.fillStyle = '#d9c4a3';
      ctx.fillRect(x - 8, topY, colW + 16, 10);
      ctx.fillStyle = '#bfa682';
      ctx.fillRect(x - 4, topY + 10, colW + 8, 12);
      ctx.strokeStyle = 'rgba(72, 50, 32, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 8, topY, colW + 16, 10);

      // Stepped base plinth
      ctx.fillStyle = '#bfa682';
      ctx.fillRect(x - 6, botY - 18, colW + 12, 9);
      ctx.fillStyle = '#a48b67';
      ctx.fillRect(x - 10, botY - 9, colW + 20, 9);
    }
    ctx.restore();
  }

  drawPlumbLine(ctx, w, h, tideNorm = 0) {
    const px = w * 0.27;
    const topY = h * 0.19;
    const len = h * 0.15;
    const sway = Math.sin(this.animTime * 1.8) * 3 + tideNorm * 16;
    const bobX = px + sway;
    const bobY = topY + len;
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 48, 28, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, topY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Brass plumb bob
    ctx.fillStyle = 'rgba(182, 134, 58, 0.78)';
    ctx.beginPath();
    ctx.moveTo(bobX, bobY + 14);
    ctx.lineTo(bobX - 6, bobY + 2);
    ctx.lineTo(bobX + 6, bobY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawAbacusFrame(ctx, world, stateTarget) {
    const { x, y, w, h } = world.frame;
    const outer = 16;

    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(43, 33, 24, 0.18)';
    this.roundRect(ctx, x - outer + 6, y - outer + 12, w + outer * 2, h + outer * 2, 16);
    ctx.fill();

    // Inner fresco recess
    ctx.fillStyle = '#d9c8ac';
    this.roundRect(ctx, x, y, w, h, 8);
    ctx.fill();

    // Subtle highlight tint on the right (active) half of the abacus
    ctx.fillStyle = 'rgba(200, 143, 50, 0.08)';
    this.roundRect(ctx, x + w * 0.5, y, w * 0.5, h, 8);
    ctx.fill();

    // Carved wood/stone outer frame
    ctx.strokeStyle = '#5c402c';
    ctx.lineWidth = outer * 1.4;
    this.roundRect(ctx, x - outer * 0.3, y - outer * 0.3, w + outer * 0.6, h + outer * 0.6, 12);
    ctx.stroke();

    // Inner bevel highlight
    ctx.strokeStyle = 'rgba(244, 232, 209, 0.45)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 6);
    ctx.stroke();

    // Center active-zone divider line
    const midX = x + w * 0.5;

    // Subtle vertical column tracks across the plaster mosaic board
    const cols = 6;
    ctx.strokeStyle = 'rgba(92, 68, 46, 0.1)';
    ctx.lineWidth = 1;
    for (let c = 1; c < cols; c++) {
      const cx = x + (w * c) / cols;
      if (Math.abs(cx - midX) < 8) continue;
      ctx.beginPath();
      ctx.moveTo(cx, y + 10);
      ctx.lineTo(cx, y + h - 10);
      ctx.stroke();
    }

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(45, 79, 108, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, y + 10);
    ctx.lineTo(midX, y + h - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active-zone subtle label & live ledger comparison
    const ledger = world.evaluateLedger(stateTarget ?? 0);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(45, 79, 108, 0.62)';
    ctx.textAlign = 'right';
    ctx.fillText('ACTIVE SUM →', x + w - 14, y + 22);

    const statusText = ledger.balanced
      ? 'LEDGER BALANCED'
      : ledger.delta > 0
        ? `NEED +${ledger.delta}`
        : `OVER by ${Math.abs(ledger.delta)}`;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = ledger.balanced
      ? '#3d6338'
      : ledger.delta > 0
        ? '#2d4f6c'
        : '#9b3d28';
    ctx.textAlign = 'left';
    ctx.fillText(statusText, x + 14, y + 22);

    // Reversing tide current indicator along bottom center of the abacus board
    const tideNorm = Math.max(-1, Math.min(1, world.tideForce / Math.max(1, world.tideStrength)));
    const tideLabel =
      world.tidePhase === 'slack'
        ? '≈ SLACK TIDE ≈'
        : world.tidePhase === 'flood'
          ? 'FLOOD CURRENT →'
          : '← EBB CURRENT';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle =
      world.tidePhase === 'slack'
        ? 'rgba(92, 68, 46, 0.65)'
        : world.tidePhase === 'flood'
          ? 'rgba(45, 79, 108, 0.8)'
          : 'rgba(155, 61, 40, 0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(tideLabel, midX, y + h - 18);

    // Small proportional current bar
    const barW = 120;
    const barY = y + h - 10;
    ctx.fillStyle = 'rgba(92, 68, 46, 0.16)';
    ctx.fillRect(midX - barW * 0.5, barY, barW, 3);
    const fillW = Math.abs(tideNorm) * (barW * 0.5);
    ctx.fillStyle = tideNorm >= 0 ? '#2d4f6c' : '#b5543c';
    ctx.fillRect(tideNorm >= 0 ? midX : midX - fillW, barY, fillW, 3);
    ctx.restore();
  }

  drawRods(ctx, world, selectedRod = -1) {
    // Draw interconnected network links between coupled rods
    if (world.links && world.links.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200, 143, 50, 0.55)';
      ctx.lineWidth = 2.5;
      for (const link of world.links) {
        const ra = world.rods[link.a];
        const rb = world.rods[link.b];
        if (!ra || !rb) continue;
        const x = world.frame.x - 24;
        ctx.beginPath();
        ctx.moveTo(world.frame.x - 16, ra.y);
        ctx.bezierCurveTo(x - 12, ra.y, x - 12, rb.y, world.frame.x - 16, rb.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const rod of world.rods) {
      const isSelected = rod.index === selectedRod;

      // Subtle keyboard selection glow
      if (isSelected) {
        ctx.strokeStyle = 'rgba(45, 79, 108, 0.22)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rod.xStart, rod.y);
        ctx.lineTo(rod.xEnd, rod.y);
        ctx.stroke();
      }

      // Progressive drying lime plaster band along the rod + leading curing edge
      if (rod.dryness > 0.02) {
        const dryW = (rod.xEnd - rod.xStart) * rod.dryness;
        ctx.save();
        ctx.fillStyle = `rgba(242, 236, 224, ${rod.dryness * 0.42})`;
        ctx.fillRect(rod.xStart, rod.y - 18, dryW, 36);
        if (!rod.locked) {
          const edgeX = rod.xStart + dryW;
          ctx.strokeStyle = `rgba(255, 250, 236, ${0.35 + Math.sin(this.animTime * 4 + rod.index) * 0.2})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(edgeX, rod.y - 18);
          ctx.lineTo(edgeX, rod.y + 18);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Rod shadow
      ctx.strokeStyle = 'rgba(43, 33, 24, 0.22)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rod.xStart, rod.y + 3);
      ctx.lineTo(rod.xEnd, rod.y + 3);
      ctx.stroke();

      // Bronze rod body
      const rodGrad = ctx.createLinearGradient(0, rod.y - 4, 0, rod.y + 4);
      rodGrad.addColorStop(0, '#c29b59');
      rodGrad.addColorStop(0.5, '#8f6b36');
      rodGrad.addColorStop(1, '#5d421e');
      ctx.strokeStyle = rodGrad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(rod.xStart, rod.y);
      ctx.lineTo(rod.xEnd, rod.y);
      ctx.stroke();

      // Draggable mosaic number tile on left frame edge
      const isTileDragged = world.draggedTile && world.draggedTile.rodIndex === rod.index;
      const tileSize = isTileDragged ? 32 : 28;
      const tx = world.frame.x - 4 - tileSize * 0.5;
      const ty = rod.y - tileSize * 0.5;

      ctx.save();
      ctx.fillStyle = rod.locked ? '#8a7e6e' : isTileDragged ? '#2d4f6c' : '#3f2c1f';
      this.roundRect(ctx, tx, ty, tileSize, tileSize, 6);
      ctx.fill();
      ctx.strokeStyle = rod.locked ? 'rgba(255, 248, 235, 0.7)' : isTileDragged ? '#f4d380' : 'rgba(245, 235, 216, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#f5ebd8';
      ctx.font = '700 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rod.locked ? '🔒' : rod.label, world.frame.x - 4, rod.y + 0.5);
      ctx.restore();

      // Per-rod active sum badge on the right frame edge
      const activeCount = world.beads.filter(
        (b) => b.rodIndex === rod.index && b.x >= rod.dividerX,
      ).length;
      const rodSum = activeCount * rod.value;
      const bx = world.frame.x + world.frame.w + 4;
      ctx.save();
      ctx.fillStyle = rodSum > 0 ? '#2d4f6c' : 'rgba(63, 44, 31, 0.55)';
      this.roundRect(ctx, bx - 15, rod.y - 12, 30, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#f5ebd8';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rodSum), bx, rod.y + 0.5);
      ctx.restore();
    }
  }

  drawBeads(ctx, world, isSolved) {
    for (const bead of world.beads) {
      const rod = world.rods[bead.rodIndex];
      const isActive = bead.x >= rod.dividerX;
      const isDragged = bead === world.draggedBead;

      ctx.save();
      // Motion trail behind fast-sliding mosaic counters
      if (Math.abs(bead.vx) > 65) {
        const trailLen = Math.min(28, Math.abs(bead.vx) * 0.045);
        const dir = Math.sign(bead.vx);
        ctx.fillStyle = 'rgba(247, 241, 229, 0.26)';
        ctx.beginPath();
        ctx.ellipse(bead.x - dir * trailLen * 0.6, bead.y, bead.radius * 0.9 + trailLen * 0.5, bead.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drop shadow
      ctx.fillStyle = isDragged ? 'rgba(43, 33, 24, 0.32)' : 'rgba(43, 33, 24, 0.22)';
      ctx.beginPath();
      ctx.ellipse(bead.x + 2, bead.y + (isDragged ? 6 : 4), bead.radius * 0.95, bead.radius * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ceramic bead body
      const grad = ctx.createRadialGradient(
        bead.x - bead.radius * 0.32,
        bead.y - bead.radius * 0.32,
        bead.radius * 0.12,
        bead.x,
        bead.y,
        bead.radius,
      );
      grad.addColorStop(0, bead.palette.light);
      grad.addColorStop(0.65, bead.palette.base);
      grad.addColorStop(1, bead.palette.dark);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bead.x, bead.y, bead.radius, 0, Math.PI * 2);
      ctx.fill();

      // Active glow ring
      if (isActive || isSolved) {
        ctx.strokeStyle = isSolved ? 'rgba(244, 211, 128, 0.95)' : 'rgba(247, 241, 229, 0.72)';
        ctx.lineWidth = isActive ? 2.2 : 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(43, 33, 24, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Specular glint
      ctx.fillStyle = 'rgba(255, 250, 238, 0.42)';
      ctx.beginPath();
      ctx.ellipse(
        bead.x - bead.radius * 0.28,
        bead.y - bead.radius * 0.32,
        bead.radius * 0.26,
        bead.radius * 0.14,
        -0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
  }

  drawDustMotes(ctx, w, h, dt) {
    ctx.save();
    for (const m of this.dust) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y > 1.02) {
        m.y = -0.02;
        m.x = Math.random();
      }
      if (m.x < -0.02) m.x = 1.02;
      if (m.x > 1.02) m.x = -0.02;

      ctx.fillStyle = `rgba(255, 248, 228, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
