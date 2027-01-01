import type { CombatEngine } from '../engine/combat';
import { FPS } from '../engine/constants';
import type { InputHistoryEntry } from '../types/combat';

const portraitImgCache = new Map<string, HTMLImageElement>();

function getCachedImage(src?: string): HTMLImageElement | null {
  if (!src || typeof Image === 'undefined') return null;
  let img = portraitImgCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    portraitImgCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderCombatHUD(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: CombatEngine,
  p1History: InputHistoryEntry[],
  touchControlsActive = false
): void {
  const [p1, p2] = engine.fighters;
  const compact = width < 820 || height < 480;
  const liftMeters = compact || touchControlsActive;
  const padX = compact ? 12 : Math.max(24, width * 0.032);
  const topY = compact ? 44 : 50;
  const timerW = compact ? 66 : 92;
  const gap = compact ? 10 : 18;
  const barW = Math.max(96, Math.min(440, (width - padX * 2 - timerW - gap * 2) * 0.5));
  const barH = compact ? 18 : 26;

  ctx.save();

  // 1. Central Timer & Round badge
  const cx = width * 0.5;
  ctx.fillStyle = 'rgba(11, 13, 22, 0.92)';
  ctx.strokeStyle = engine.rules.isGrandFinal ? '#ffd600' : '#4cc9f0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - timerW * 0.5, topY - 4, timerW, compact ? 44 : 56, 10);
  ctx.fill();
  ctx.stroke();

  const sec =
    engine.roundTimerFrames < 0
      ? '∞'
      : String(Math.ceil(engine.roundTimerFrames / FPS)).padStart(2, '0');
  ctx.fillStyle =
    engine.roundTimerFrames > 0 && engine.roundTimerFrames < 15 * FPS
      ? '#ff3b30'
      : '#ffffff';
  ctx.font = compact ? '900 22px sans-serif' : '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sec, cx, topY + (compact ? 22 : 30));
  ctx.fillStyle = '#9aa5be';
  ctx.font = compact ? 'bold 8px sans-serif' : 'bold 10px sans-serif';
  ctx.fillText(
    engine.training
      ? 'PRÁCTICA'
      : engine.rules.isGrandFinal
        ? `FINAL·R${engine.roundNumber}`
        : `ROUND ${engine.roundNumber}`,
    cx,
    topY + (compact ? 35 : 46)
  );

  // 2. P1 & P2 Health Bars + Round Orbs + Stun Bars
  drawHealthBlock(ctx, p1, cx - timerW * 0.5 - gap, topY, barW, barH, 'left', engine.rules.roundsToWin);
  drawHealthBlock(ctx, p2, cx + timerW * 0.5 + gap, topY, barW, barH, 'right', engine.rules.roundsToWin);

  // 3. Super Energy Meters (placed cleanly below health bars on mobile or whenever touch controls are visible!)
  const superW = compact ? Math.min(barW, 175) : 230;
  const superY = liftMeters ? topY + barH + 46 : height - 46;
  drawSuperMeter(ctx, p1, padX, superY, superW, 'left', engine.frame);
  drawSuperMeter(ctx, p2, width - padX - superW, superY, superW, 'right', engine.frame);

  // 4. Combo Counters
  const comboY = liftMeters ? superY + 54 : 138;
  if (p1.comboCount >= 2) {
    drawComboCounter(ctx, p1.comboCount, p1.comboDamage, padX + 8, comboY, 'left', p1.def.visual.accentColor);
  }
  if (p2.comboCount >= 2) {
    drawComboCounter(ctx, p2.comboCount, p2.comboDamage, width - padX - 8, comboY, 'right', p2.def.visual.accentColor);
  }

  // 5. Combat Callouts (COUNTER, PARRY, WALL BOUNCE, THROW)
  for (let i = 0; i < engine.callouts.length; i++) {
    const c = engine.callouts[i];
    const alpha = Math.min(1, c.life / 14);
    const x = c.slot === 0 ? padX + 16 : width - padX - 16;
    const y = 212 + (i % 3) * 28;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c.color;
    ctx.strokeStyle = '#090a10';
    ctx.lineWidth = 4;
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = c.slot === 0 ? 'left' : 'right';
    ctx.strokeText(c.text, x, y);
    ctx.fillText(c.text, x, y);
    ctx.restore();
  }

  // 6. Training Mode Frame Data + Input History Overlays
  if (engine.training) {
    if (engine.training.showFrameData && engine.lastFrameData) {
      const fd = engine.lastFrameData;
      const boxW = 305;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.84)';
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - boxW * 0.5, height - 102, boxW, 82, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#4cc9f0';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`MOV: ${fd.moveName}`, cx - boxW * 0.5 + 12, height - 80);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(
        `DAÑO: ${fd.damage}  COMBO: ${fd.comboDamage} (${fd.scalingPercent}%)`,
        cx - boxW * 0.5 + 12,
        height - 60
      );
      ctx.fillStyle = fd.advantage >= 0 ? '#69f0ae' : '#ff5252';
      ctx.fillText(
        `INICIO ${fd.startup}f · ACT ${fd.active}f · REC ${fd.recovery}f · VENT ${fd.advantage >= 0 ? '+' : ''}${fd.advantage}f`,
        cx - boxW * 0.5 + 12,
        height - 38
      );
    }

    if (engine.training.showInputHistory && p1History.length > 0) {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
      ctx.beginPath();
      ctx.roundRect(14, 155, 118, Math.min(260, p1History.length * 22 + 24), 8);
      ctx.fill();
      ctx.fillStyle = '#9aa5be';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('HISTORIAL P1', 24, 172);
      for (let i = 0; i < Math.min(10, p1History.length); i++) {
        const entry = p1History[i];
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(
          `${entry.dir} ${entry.buttons.join('+')}`,
          24,
          194 + i * 21
        );
      }
    }
  }

  // 7. Dramatic Cinematic Banners (Ultimate Cut-in, Round Start, KO, Gran Final)
  if (engine.cinematic.active) {
    renderCinematicOverlay(ctx, width, height, engine);
  }

  ctx.restore();
}

function drawHealthBlock(
  ctx: CanvasRenderingContext2D,
  f: CombatEngine['fighters'][0],
  anchorX: number,
  topY: number,
  barW: number,
  barH: number,
  side: 'left' | 'right',
  roundsToWin: number
): void {
  const pct = Math.max(0, f.health / f.def.stats.maxHealth);
  const recPct = Math.max(pct, f.recoverableHealth / f.def.stats.maxHealth);
  const startX = side === 'left' ? anchorX - barW : anchorX;

  // Background track
  ctx.fillStyle = 'rgba(12, 14, 22, 0.88)';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.fillRect(startX, topY, barW, barH);
  ctx.strokeRect(startX, topY, barW, barH);

  // Recoverable red trail
  ctx.fillStyle = '#ff3b30';
  if (side === 'left') {
    const rw = barW * recPct;
    ctx.fillRect(startX + (barW - rw), topY + 2, rw, barH - 4);
  } else {
    ctx.fillRect(startX, topY + 2, barW * recPct, barH - 4);
  }

  // Main HP gradient fill
  const hpGrad = ctx.createLinearGradient(startX, topY, startX + barW, topY);
  if (pct < 0.25) {
    hpGrad.addColorStop(0, '#ff1744');
    hpGrad.addColorStop(1, '#ff9100');
  } else {
    hpGrad.addColorStop(0, '#00e676');
    hpGrad.addColorStop(0.6, '#b2ff59');
    hpGrad.addColorStop(1, '#ffea00');
  }
  ctx.fillStyle = hpGrad;
  const hw = barW * pct;
  if (side === 'left') {
    ctx.fillRect(startX + (barW - hw), topY + 2, hw, barH - 4);
  } else {
    ctx.fillRect(startX, topY + 2, hw, barH - 4);
  }

  // Stun gauge thin bar under health
  const stunPct = Math.min(1, f.stun / 100);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(startX, topY + barH + 4, barW * 0.45, 5);
  ctx.fillStyle = '#ffd600';
  ctx.fillRect(startX, topY + barH + 4, barW * 0.45 * stunPct, 5);

  // Fighter name + Universe tag
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px sans-serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const nameX = side === 'left' ? startX : startX + barW;
  ctx.fillText(f.def.name.toUpperCase(), nameX, topY + barH + 26);

  // Round win orbs
  for (let i = 0; i < roundsToWin; i++) {
    const ox =
      side === 'left'
        ? anchorX - 10 - i * 20
        : anchorX + 10 + i * 20;
    const oy = topY + barH + 20;
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? '#ffd600' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawSuperMeter(
  ctx: CanvasRenderingContext2D,
  f: CombatEngine['fighters'][0],
  x: number,
  y: number,
  w: number,
  side: 'left' | 'right',
  frame: number
): void {
  const h = 18;
  const pct = Math.min(1, f.meter / 100);
  const ready = f.meter >= 100;

  ctx.fillStyle = 'rgba(10, 12, 22, 0.88)';
  ctx.strokeStyle = ready
    ? Math.floor(frame / 6) % 2 === 0
      ? '#ffea00'
      : '#00f5ff'
    : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = ready ? 3 : 1.5;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#00b4d8');
  grad.addColorStop(0.6, '#4361ee');
  grad.addColorStop(1, ready ? '#ffea00' : '#f72585');
  ctx.fillStyle = grad;
  const fillW = w * pct;
  if (side === 'left') {
    ctx.fillRect(x + 2, y + 2, Math.max(0, fillW - 4), h - 4);
  } else {
    ctx.fillRect(x + w - fillW + 2, y + 2, Math.max(0, fillW - 4), h - 4);
  }

  ctx.fillStyle = ready ? '#ffea00' : '#dbe4ff';
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const lx = side === 'left' ? x : x + w;
  ctx.fillText(
    ready
      ? `★ ULTIMATE LISTO · ${f.def.moves.ultimate.name.toUpperCase()} [${side === 'left' ? 'H' : 'Num8'}]`
      : `ENERGÍA ${Math.floor(f.meter)}%`,
    lx,
    y - 6
  );
}

function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  hits: number,
  damage: number,
  x: number,
  y: number,
  side: 'left' | 'right',
  color: string
): void {
  const rank =
    hits >= 10
      ? '¡MULTIVERSAL!'
      : hits >= 7
        ? '¡SALVAJE!'
        : hits >= 4
          ? '¡BRUTAL!'
          : '¡COMBO!';
  ctx.save();
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  ctx.strokeStyle = '#090910';
  ctx.lineWidth = 6;
  ctx.font = 'italic 900 44px sans-serif';
  ctx.strokeText(`${hits} HITS`, x, y);
  ctx.fillStyle = color;
  ctx.fillText(`${hits} HITS`, x, y);

  ctx.font = '900 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeText(`${rank} · ${damage} DAÑO`, x, y + 22);
  ctx.fillText(`${rank} · ${damage} DAÑO`, x, y + 22);
  ctx.restore();
}

function renderCinematicOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  engine: CombatEngine
): void {
  const cin = engine.cinematic;
  const cx = w * 0.5;
  const cy = h * 0.45;

  if (cin.type === 'ultimate') {
    const actor = engine.fighters[cin.actorSlot];
    ctx.fillStyle = 'rgba(5, 6, 14, 0.72)';
    ctx.fillRect(0, 0, w, h);

    // Diagonal speedlines banner
    ctx.fillStyle = actor.def.visual.primaryColor;
    ctx.beginPath();
    ctx.moveTo(0, cy - 72);
    ctx.lineTo(w, cy - 92);
    ctx.lineTo(w, cy + 72);
    ctx.lineTo(0, cy + 92);
    ctx.closePath();
    ctx.fill();

    // Official portrait cut-in for Greko & Vance (or big emblem)
    const img = getCachedImage(actor.def.visual.portraitImageUrl);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx - 250, cy, 68, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, cx - 318, cy - 68, 136, 136);
      ctx.restore();
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx - 250, cy, 68, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffea00';
    ctx.strokeStyle = '#090910';
    ctx.lineWidth = 8;
    ctx.font = 'italic 900 44px sans-serif';
    ctx.strokeText(cin.title, cx + (img ? 45 : 0), cy + 6);
    ctx.fillText(cin.title, cx + (img ? 45 : 0), cy + 6);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(cin.subtitle, cx + (img ? 45 : 0), cy + 40);
    return;
  }

  // Round start / Gran Final / KO Banner
  ctx.fillStyle = 'rgba(8, 10, 18, 0.56)';
  ctx.fillRect(0, cy - 58, w, 116);
  ctx.fillStyle = cin.type === 'finalBanner' ? '#ffd600' : '#ff3b30';
  ctx.fillRect(0, cy - 58, w, 4);
  ctx.fillRect(0, cy + 54, w, 4);

  ctx.textAlign = 'center';
  ctx.strokeStyle = '#080a12';
  ctx.lineWidth = 8;
  ctx.font = 'italic 900 58px sans-serif';
  ctx.strokeText(cin.title, cx, cy + 12);
  ctx.fillStyle = cin.type === 'ko' || cin.type === 'finalBanner' ? '#ffea00' : '#ffffff';
  ctx.fillText(cin.title, cx, cy + 12);

  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#d6e4ff';
  ctx.fillText(cin.subtitle, cx, cy + 42);
}
