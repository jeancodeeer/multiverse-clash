import { renderStage25D } from '../data/stages/stageRenderer';
import type { CombatEngine } from '../engine/combat';
import type { InputHistoryEntry } from '../types/combat';
import { renderFighter25D, renderProjectiles } from './fighterRenderer';
import { renderCombatHUD } from './hudRenderer';
import { computeViewportTransform, projectWorld } from './viewport';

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

  const vp = computeViewportTransform(
    width,
    height,
    engine.camera.zoom,
    touchControlsActive
  );
  const scale = vp.worldScale;

  // 1. 2.5D Perspective Stage + Lighting + Portrait Touch Console Deck
  renderStage25D(ctx, vp, engine, touchControlsActive);

  // 2. Dash / Buff Afterimages
  for (const a of engine.particles.afterimages) {
    const pos = projectWorld(a.x, a.y, vp, engine);
    ctx.save();
    ctx.globalAlpha = a.alpha * 0.48;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.roundRect(
      pos.x - 24 * scale * a.scale,
      pos.y - 148 * scale * a.scale,
      48 * scale * a.scale,
      142 * scale * a.scale,
      16 * scale
    );
    ctx.fill();
    ctx.restore();
  }

  // 3. Detailed Cel-Shaded Articulated Fighters
  renderFighter25D(ctx, engine.fighters[0], vp, engine, showHitboxes);
  renderFighter25D(ctx, engine.fighters[1], vp, engine, showHitboxes);

  // 4. Projectiles & Energy Beams
  renderProjectiles(ctx, engine.projectiles, vp, engine);

  // 5. High-Impact Particles & Floating Damage Numbers
  for (const p of engine.particles.particles) {
    const pos = projectWorld(p.x, p.y, vp, engine);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
    ctx.translate(pos.x, pos.y);
    ctx.rotate(p.rotation);

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * scale, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * scale, -2.5 * scale, p.size * 2 * scale, 5 * scale);
    } else if (p.shape === 'triangle') {
      const sz = p.size * scale;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz, sz);
      ctx.lineTo(-sz, sz);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'star') {
      const sz = p.size * scale;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? sz * 1.45 : sz * 0.55;
        const ang = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'text' && p.text) {
      ctx.rotate(-p.rotation);
      ctx.font = `900 ${Math.max(13, Math.round(p.size * scale))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090910';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * scale, 0, Math.PI * 2);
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

  // 7. Commercial Angled Combat HUD & Cinematic Cut-ins
  renderCombatHUD(ctx, vp, engine, p1History, touchControlsActive);
}
