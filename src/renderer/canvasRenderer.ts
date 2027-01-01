import { renderStage25D } from '../data/stages/stageRenderer';
import type { CombatEngine } from '../engine/combat';
import type { InputHistoryEntry } from '../types/combat';
import {
  renderFighter25D,
  renderProjectiles,
  worldToScreen,
} from './fighterRenderer';
import { renderCombatHUD } from './hudRenderer';

export function renderCombatFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: CombatEngine,
  p1History: InputHistoryEntry[],
  showHitboxes = false,
  touchControlsActive = false
): void {
  ctx.clearRect(0, 0, width, height);

  // 1. 2.5D Perspective Stage
  renderStage25D(ctx, width, height, engine);

  // 2. Dash / Buff Afterimages
  const cam = engine.camera;
  for (const a of engine.particles.afterimages) {
    const pos = worldToScreen(
      a.x,
      a.y,
      width,
      height,
      cam.x,
      cam.y,
      cam.zoom,
      cam.shakeX,
      cam.shakeY
    );
    ctx.save();
    ctx.globalAlpha = a.alpha * 0.45;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.roundRect(
      pos.x - 24 * cam.zoom * a.scale,
      pos.y - 148 * cam.zoom * a.scale,
      48 * cam.zoom * a.scale,
      142 * cam.zoom * a.scale,
      16 * cam.zoom
    );
    ctx.fill();
    ctx.restore();
  }

  // 3. Fighters
  renderFighter25D(ctx, engine.fighters[0], width, height, engine, showHitboxes);
  renderFighter25D(ctx, engine.fighters[1], width, height, engine, showHitboxes);

  // 4. Projectiles & Energy Beams
  renderProjectiles(ctx, engine.projectiles, width, height, engine);

  // 5. High-Impact Particles & Floating Damage Numbers
  for (const p of engine.particles.particles) {
    const pos = worldToScreen(
      p.x,
      p.y,
      width,
      height,
      cam.x,
      cam.y,
      cam.zoom,
      cam.shakeX,
      cam.shakeY
    );
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
    ctx.translate(pos.x, pos.y);
    ctx.rotate(p.rotation);

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * cam.zoom;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * cam.zoom, -2.5 * cam.zoom, p.size * 2 * cam.zoom, 5 * cam.zoom);
    } else if (p.shape === 'triangle') {
      const sz = p.size * cam.zoom;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz, sz);
      ctx.lineTo(-sz, sz);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'star') {
      const sz = p.size * cam.zoom;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? sz * 1.4 : sz * 0.55;
        const ang = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'text' && p.text) {
      ctx.rotate(-p.rotation);
      ctx.font = `900 ${Math.round(p.size * cam.zoom)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090910';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Screen Flash (Parry / KO / Ultimate)
  if (engine.particles.screenFlashAlpha > 0.01) {
    ctx.fillStyle = engine.particles.screenFlashColor;
    ctx.globalAlpha = engine.particles.screenFlashAlpha;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  // 7. Commercial Combat HUD & Cinematic Overlays
  renderCombatHUD(ctx, width, height, engine, p1History, touchControlsActive);
}
