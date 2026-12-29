/**
 * HTML5 2D Canvas renderer for the G1261 Fresco Abacus.
 * Draws a warm lime-plaster fresco background, carved timber/stone frame,
 * horizontal bronze rods, center counting line, and ceramic beads.
 */

export class FrescoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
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
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);

    this.drawFrescoBackground(ctx, width, height);
    this.drawAbacusFrame(ctx, world);
    this.drawRods(ctx, world, state.selectedRod);
    this.drawBeads(ctx, world, state.phase === 'solved');
    this.drawDustMotes(ctx, width, height, state.phase === 'paused' ? 0 : dt);
  }

  drawFrescoBackground(ctx, w, h) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, '#eee4d1');
    grad.addColorStop(0.6, '#dfd0b6');
    grad.addColorStop(1, '#c3ae8b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle fresco border rule
    ctx.strokeStyle = 'rgba(115, 76, 48, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Faint geometric arch behind the abacus
    ctx.save();
    ctx.strokeStyle = 'rgba(181, 84, 60, 0.09)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.56, Math.min(w, h) * 0.44, Math.PI, 0, false);
    ctx.stroke();
    ctx.restore();
  }

  drawAbacusFrame(ctx, world) {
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
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(45, 79, 108, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, y + 10);
    ctx.lineTo(midX, y + h - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active-zone subtle label
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(45, 79, 108, 0.62)';
    ctx.textAlign = 'right';
    ctx.fillText('ACTIVE SUM →', x + w - 14, y + 22);
    ctx.restore();
  }

  drawRods(ctx, world, selectedRod = -1) {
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

      // Place-value medallion on left frame edge
      ctx.fillStyle = '#3f2c1f';
      ctx.beginPath();
      ctx.arc(world.frame.x - 4, rod.y, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5ebd8';
      ctx.font = '700 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rod.label, world.frame.x - 4, rod.y + 0.5);
    }
  }

  drawBeads(ctx, world, isSolved) {
    for (const bead of world.beads) {
      const rod = world.rods[bead.rodIndex];
      const isActive = bead.x >= rod.dividerX;
      const isDragged = bead === world.draggedBead;

      ctx.save();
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
