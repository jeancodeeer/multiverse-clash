import type { CombatEngine } from '../engine/combat';
import { FPS } from '../engine/constants';
import type { InputHistoryEntry } from '../types/combat';
import { getFighterPortraitUrl } from './portraitRenderer';
import type { ViewportTransform } from './viewport';

const portraitImgCache = new Map<string, HTMLImageElement>();

function getFighterPortraitImg(def: CombatEngine['fighters'][0]['def']): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const src = getFighterPortraitUrl(def);
  let img = portraitImgCache.get(def.id);
  if (!img) {
    img = new Image();
    img.src = src;
    portraitImgCache.set(def.id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderCombatHUD(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  engine: CombatEngine,
  p1History: InputHistoryEntry[],
  touchControlsActive = false
): void {
  const { width, height, isCompact, isPortrait, isLandscapeMobile } = vp;
  const [p1, p2] = engine.fighters;
  const liftMeters = isCompact || touchControlsActive;
  const padX = isLandscapeMobile
    ? Math.max(28, width * 0.045)
    : isCompact
      ? 10
      : Math.max(24, width * 0.03);
  const topY = isLandscapeMobile ? 12 : isCompact ? 46 : 62;
  const portraitR = isLandscapeMobile ? 20 : isCompact ? 17 : 26;
  const timerW = isLandscapeMobile ? 66 : isCompact ? 58 : 88;
  const gap = isLandscapeMobile ? 10 : isCompact ? 8 : 14;
  const barW = Math.max(
    74,
    Math.min(410, (width - padX * 2 - timerW - gap * 2 - portraitR * 4 - 18) * 0.5)
  );
  const barH = isLandscapeMobile ? 18 : isCompact ? 16 : 24;

  ctx.save();

  // 1. Central Sleek Angled Timer & Round Badge
  const cx = width * 0.5;
  const tH = isLandscapeMobile ? 42 : isCompact ? 40 : 54;
  ctx.fillStyle = 'rgba(8, 11, 22, 0.94)';
  ctx.strokeStyle = engine.rules.isGrandFinal ? '#ffd600' : '#00e5ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - timerW * 0.5, topY - 4, timerW, tH, 10);
  ctx.fill();
  ctx.stroke();

  const sec =
    engine.roundTimerFrames < 0
      ? '∞'
      : String(Math.ceil(engine.roundTimerFrames / FPS)).padStart(2, '0');
  ctx.fillStyle =
    engine.roundTimerFrames > 0 && engine.roundTimerFrames < 15 * FPS
      ? '#ff2e55'
      : '#ffffff';
  ctx.font = isCompact ? '900 20px sans-serif' : '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sec, cx, topY + (isCompact ? 19 : 29));
  ctx.fillStyle = '#9aa7c7';
  ctx.font = isCompact ? 'bold 8px sans-serif' : 'bold 10px sans-serif';
  ctx.fillText(
    engine.training
      ? 'PRÁCTICA'
      : engine.rules.isGrandFinal
        ? `FINAL·R${engine.roundNumber}`
        : `ROUND ${engine.roundNumber}`,
    cx,
    topY + (isCompact ? 32 : 44)
  );

  // 2. P1 & P2 Angled AAA Health Bars with Live Portraits!
  drawHealthBlock(
    ctx,
    p1,
    cx - timerW * 0.5 - gap,
    topY,
    barW,
    barH,
    portraitR,
    'left',
    engine.rules.roundsToWin,
    isCompact
  );
  drawHealthBlock(
    ctx,
    p2,
    cx + timerW * 0.5 + gap,
    topY,
    barW,
    barH,
    portraitR,
    'right',
    engine.rules.roundsToWin,
    isCompact
  );

  // 3. Super Energy Meters (lifted cleanly beneath health bars on iPhone / touch mode)
  const superW = isLandscapeMobile
    ? Math.min(barW * 0.72, 185)
    : isCompact
      ? Math.min(barW + portraitR, 152)
      : 230;
  const superY = liftMeters
    ? topY + barH + (isLandscapeMobile ? 34 : isCompact ? 32 : 42)
    : height - 44;
  drawSuperMeter(ctx, p1, padX, superY, superW, 'left', engine.frame, isCompact);
  drawSuperMeter(ctx, p2, width - padX - superW, superY, superW, 'right', engine.frame, isCompact);

  // 4. Dynamic Combo Counters
  const comboY = liftMeters ? superY + (isCompact ? 40 : 52) : 138;
  if (p1.comboCount >= 2) {
    drawComboCounter(ctx, p1.comboCount, p1.comboDamage, padX + 6, comboY, 'left', p1.def.visual.accentColor, isCompact);
  }
  if (p2.comboCount >= 2) {
    drawComboCounter(ctx, p2.comboCount, p2.comboDamage, width - padX - 6, comboY, 'right', p2.def.visual.accentColor, isCompact);
  }

  // 5. Combat Callouts (COUNTER, PARRY, WALL BOUNCE, THROW)
  for (let i = 0; i < engine.callouts.length; i++) {
    const c = engine.callouts[i];
    const alpha = Math.min(1, c.life / 14);
    const x = c.slot === 0 ? padX + 10 : width - padX - 10;
    const y = (liftMeters ? comboY + 30 : 210) + (i % 3) * 22;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c.color;
    ctx.strokeStyle = '#090a10';
    ctx.lineWidth = 4;
    ctx.font = isCompact ? '900 14px sans-serif' : '900 18px sans-serif';
    ctx.textAlign = c.slot === 0 ? 'left' : 'right';
    ctx.strokeText(c.text, x, y);
    ctx.fillText(c.text, x, y);
    ctx.restore();
  }

  // 6. Training Mode Frame Data + Input History Overlays
  if (engine.training) {
    if (engine.training.showFrameData && engine.lastFrameData) {
      const fd = engine.lastFrameData;
      const boxW = Math.min(305, width - 24);
      const boxY = isPortrait ? vp.groundScreenY - 82 : height - 102;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - boxW * 0.5, boxY, boxW, 74, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#4cc9f0';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`MOV: ${fd.moveName}`, cx - boxW * 0.5 + 10, boxY + 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(
        `DAÑO: ${fd.damage}  COMBO: ${fd.comboDamage} (${fd.scalingPercent}%)`,
        cx - boxW * 0.5 + 10,
        boxY + 40
      );
      ctx.fillStyle = fd.advantage >= 0 ? '#69f0ae' : '#ff5252';
      ctx.fillText(
        `INI ${fd.startup}f · ACT ${fd.active}f · REC ${fd.recovery}f · VENT ${fd.advantage >= 0 ? '+' : ''}${fd.advantage}f`,
        cx - boxW * 0.5 + 10,
        boxY + 60
      );
    }

    if (engine.training.showInputHistory && p1History.length > 0 && !isPortrait) {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
      ctx.beginPath();
      ctx.roundRect(12, 155, 114, Math.min(230, p1History.length * 21 + 22), 8);
      ctx.fill();
      ctx.fillStyle = '#9aa5be';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('HISTORIAL P1', 20, 171);
      for (let i = 0; i < Math.min(9, p1History.length); i++) {
        const entry = p1History[i];
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`${entry.dir} ${entry.buttons.join('+')}`, 20, 192 + i * 20);
      }
    }
  }

  // 7. Dramatic Cinematic Banners (Ultimate Cut-in with ANY fighter portrait, Round Start, KO!)
  if (engine.cinematic.active) {
    renderCinematicOverlay(ctx, vp, engine);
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
  portraitR: number,
  side: 'left' | 'right',
  roundsToWin: number,
  compact: boolean
): void {
  const pct = Math.max(0, f.health / f.def.stats.maxHealth);
  const recPct = Math.max(pct, f.recoverableHealth / f.def.stats.maxHealth);
  const startX = side === 'left' ? anchorX - barW : anchorX;

  // Fighter portrait badge at outer corner!
  const pCenterX =
    side === 'left'
      ? startX - portraitR - 6
      : startX + barW + portraitR + 6;
  const pCenterY = topY + barH * 0.5 + 3;
  const img = getFighterPortraitImg(f.def);

  ctx.save();
  ctx.beginPath();
  ctx.arc(pCenterX, pCenterY, portraitR, 0, Math.PI * 2);
  ctx.fillStyle = '#0e1326';
  ctx.fill();
  if (img) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(
      img,
      pCenterX - portraitR,
      pCenterY - portraitR,
      portraitR * 2,
      portraitR * 2
    );
    ctx.restore();
  }
  ctx.strokeStyle = side === 'left' ? '#00e5ff' : '#ff2e55';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  // Angled AAA parallelogram track
  const skew = side === 'left' ? -8 : 8;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(startX + (side === 'left' ? 0 : skew), topY);
  ctx.lineTo(startX + barW + (side === 'left' ? skew : 0), topY);
  ctx.lineTo(startX + barW, topY + barH);
  ctx.lineTo(startX, topY + barH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 12, 22, 0.9)';
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Recoverable red damage trail
  ctx.fillStyle = '#ff2e55';
  if (side === 'left') {
    const rw = barW * recPct;
    ctx.fillRect(startX + (barW - rw), topY, rw, barH);
  } else {
    ctx.fillRect(startX, topY, barW * recPct, barH);
  }

  // Main glossy HP gradient fill
  const hpGrad = ctx.createLinearGradient(startX, topY, startX + barW, topY);
  if (pct < 0.25) {
    hpGrad.addColorStop(0, '#ff1744');
    hpGrad.addColorStop(1, '#ff9100');
  } else {
    hpGrad.addColorStop(0, '#00e676');
    hpGrad.addColorStop(0.55, '#a3e635');
    hpGrad.addColorStop(1, '#facc15');
  }
  ctx.fillStyle = hpGrad;
  const hw = barW * pct;
  if (side === 'left') {
    ctx.fillRect(startX + (barW - hw), topY, hw, barH);
  } else {
    ctx.fillRect(startX, topY, hw, barH);
  }

  // Top glossy glass sheen across health bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(startX, topY, barW, barH * 0.42);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // Stun gauge thin bar under health
  const stunPct = Math.min(1, f.stun / 100);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(startX, topY + barH + 3, barW * 0.45, 4);
  ctx.fillStyle = '#ffd600';
  ctx.fillRect(startX, topY + barH + 3, barW * 0.45 * stunPct, 4);

  // Fighter name
  ctx.fillStyle = '#ffffff';
  ctx.font = compact ? '900 10px sans-serif' : '900 14px sans-serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const nameX = side === 'left' ? startX : startX + barW;
  ctx.fillText(
    (compact ? f.def.shortName : f.def.name).toUpperCase(),
    nameX,
    topY + barH + (compact ? 18 : 22)
  );

  // Golden Round Win Orbs
  const orbR = compact ? 4.5 : 6.5;
  for (let i = 0; i < roundsToWin; i++) {
    const ox =
      side === 'left'
        ? anchorX - 8 - i * (orbR * 2.7)
        : anchorX + 8 + i * (orbR * 2.7);
    const oy = topY + barH + (compact ? 14 : 17);
    ctx.beginPath();
    ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? '#ffd600' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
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
  frame: number,
  compact: boolean
): void {
  const h = compact ? 12 : 16;
  const pct = Math.min(1, f.meter / 100);
  const ready = f.meter >= 100;

  ctx.fillStyle = 'rgba(10, 12, 22, 0.9)';
  ctx.strokeStyle = ready
    ? Math.floor(frame / 5) % 2 === 0
      ? '#ffea00'
      : '#00f5ff'
    : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = ready ? 2.5 : 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();

  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#00b4d8');
  grad.addColorStop(0.55, '#6366f1');
  grad.addColorStop(1, ready ? '#ffea00' : '#f72585');
  ctx.fillStyle = grad;
  const fillW = Math.max(0, (w - 4) * pct);
  if (side === 'left') {
    ctx.fillRect(x + 2, y + 2, fillW, h - 4);
  } else {
    ctx.fillRect(x + w - 2 - fillW, y + 2, fillW, h - 4);
  }

  ctx.fillStyle = ready ? '#ffea00' : '#cbd5e1';
  ctx.font = compact ? '900 9px sans-serif' : '900 11px sans-serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const lx = side === 'left' ? x : x + w;
  ctx.fillText(
    ready
      ? compact
        ? '★ ULTIMATE LISTO!'
        : `★ ULTIMATE · ${f.def.moves.ultimate.name.toUpperCase()}`
      : `ENERGÍA ${Math.floor(f.meter)}%`,
    lx,
    y - 4
  );
}

function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  hits: number,
  damage: number,
  x: number,
  y: number,
  side: 'left' | 'right',
  color: string,
  compact: boolean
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
  ctx.lineWidth = compact ? 4 : 6;
  ctx.font = compact ? 'italic 900 28px sans-serif' : 'italic 900 44px sans-serif';
  ctx.strokeText(`${hits} HITS`, x, y);
  ctx.fillStyle = color;
  ctx.fillText(`${hits} HITS`, x, y);

  ctx.font = compact ? '900 11px sans-serif' : '900 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeText(`${rank} · ${damage}`, x, y + (compact ? 15 : 22));
  ctx.fillText(`${rank} · ${damage}`, x, y + (compact ? 15 : 22));
  ctx.restore();
}

function renderCinematicOverlay(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  engine: CombatEngine
): void {
  const { width: w, height: h, isCompact, groundScreenY, isPortrait } = vp;
  const cin = engine.cinematic;
  const cx = w * 0.5;
  const cy = isPortrait ? groundScreenY * 0.56 : h * 0.44;

  if (cin.type === 'ultimate') {
    const actor = engine.fighters[cin.actorSlot];
    ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
    ctx.fillRect(0, 0, w, h);

    // Dramatic anime speedlines around screen!
    ctx.save();
    ctx.strokeStyle = `${actor.def.visual.auraColor}55`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const ang = (i * Math.PI * 2) / 24 + engine.frame * 0.04;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 140, cy + Math.sin(ang) * 140);
      ctx.lineTo(cx + Math.cos(ang) * Math.max(w, h), cy + Math.sin(ang) * Math.max(w, h));
      ctx.stroke();
    }
    ctx.restore();

    // Diagonal blazing banner
    const bandH = isCompact ? 56 : 78;
    ctx.fillStyle = actor.def.visual.primaryColor;
    ctx.beginPath();
    ctx.moveTo(0, cy - bandH);
    ctx.lineTo(w, cy - bandH - 18);
    ctx.lineTo(w, cy + bandH);
    ctx.lineTo(0, cy + bandH + 18);
    ctx.closePath();
    ctx.fill();

    // Portrait cut-in for ALL 43 fighters!
    const img = getFighterPortraitImg(actor.def);
    const pr = isCompact ? 42 : 66;
    const pOffsetX = isCompact ? -w * 0.34 : -245;
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx + pOffsetX, cy, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, cx + pOffsetX - pr, cy - pr, pr * 2, pr * 2);
      ctx.restore();
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx + pOffsetX, cy, pr, 0, Math.PI * 2);
      ctx.stroke();
    }

    const tx = cx + (img ? (isCompact ? 34 : 52) : 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffea00';
    ctx.strokeStyle = '#090910';
    ctx.lineWidth = isCompact ? 5 : 8;
    ctx.font = isCompact ? 'italic 900 22px sans-serif' : 'italic 900 42px sans-serif';
    ctx.strokeText(cin.title, tx, cy + 4);
    ctx.fillText(cin.title, tx, cy + 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = isCompact ? 'bold 11px sans-serif' : 'bold 16px sans-serif';
    ctx.fillText(cin.subtitle, tx, cy + (isCompact ? 26 : 38));
    return;
  }

  // Round start / Gran Final / KO Banner
  const bh = isCompact ? 42 : 58;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.65)';
  ctx.fillRect(0, cy - bh, w, bh * 2);
  ctx.fillStyle = cin.type === 'finalBanner' ? '#ffd600' : '#ff2e55';
  ctx.fillRect(0, cy - bh, w, 4);
  ctx.fillRect(0, cy + bh - 4, w, 4);

  ctx.textAlign = 'center';
  ctx.strokeStyle = '#080a12';
  ctx.lineWidth = isCompact ? 5 : 8;
  ctx.font = isCompact ? 'italic 900 34px sans-serif' : 'italic 900 56px sans-serif';
  ctx.strokeText(cin.title, cx, cy + (isCompact ? 8 : 12));
  ctx.fillStyle = cin.type === 'ko' || cin.type === 'finalBanner' ? '#ffea00' : '#ffffff';
  ctx.fillText(cin.title, cx, cy + (isCompact ? 8 : 12));

  ctx.font = isCompact ? 'bold 12px sans-serif' : 'bold 17px sans-serif';
  ctx.fillStyle = '#d6e4ff';
  ctx.fillText(cin.subtitle, cx, cy + (isCompact ? 28 : 40));
}
