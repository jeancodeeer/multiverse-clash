import type { CombatEngine } from '../engine/combat';
import type { FighterRuntime, ProjectileRuntime } from '../types/combat';
import { projectWorld, type ViewportTransform } from './viewport';

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

const spriteImageCache = new Map<string, HTMLImageElement>();

function getSpriteImg(src?: string): HTMLImageElement | null {
  if (!src || typeof Image === 'undefined') return null;
  let img = spriteImageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    spriteImageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function drawSpriteSetFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number
): boolean {
  const set = f.def.visual.spriteSet;
  if (!set) return false;
  let chosenSrc = set.idle;
  if (f.state === 'attack' || f.state === 'dash') {
    chosenSrc = set.attack;
  } else if (f.state === 'crouch' && set.crouch) {
    chosenSrc = set.crouch;
  } else if ((f.state === 'block' || f.state === 'hitstun') && set.guard) {
    chosenSrc = set.guard;
  }
  const img = getSpriteImg(chosenSrc) ?? getSpriteImg(set.idle);
  if (!img) return false;

  const targetH = (f.state === 'crouch' ? 124 : 178) * s;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetW = targetH * aspect;

  let bobY = 0;
  let tilt = 0;
  let lungeX = 0;
  let scaleX = 1;
  let scaleY = 1;

  if (f.state === 'idle' || f.state === 'intro') {
    const breath = Math.sin(t * 0.95);
    scaleY = 1 + breath * 0.02;
    scaleX = 1 - breath * 0.015;
  } else if (f.state === 'walkForward' || f.state === 'walkBackward') {
    bobY = Math.abs(Math.sin(t * 2.4)) * 9 * s;
    tilt = f.state === 'walkForward' ? 0.1 : -0.07;
  } else if (f.state === 'dash') {
    tilt = 0.24;
    lungeX = 14 * ws;
  } else if (f.state === 'hitstun') {
    tilt = -0.28;
    lungeX = -10 * ws;
  } else if (f.state === 'knockdown' || f.state === 'defeat') {
    tilt = -Math.PI * 0.45;
    bobY = -20 * s;
  } else if (f.state === 'victory') {
    bobY = Math.abs(Math.sin(t * 1.5)) * 12 * s;
  } else if (f.state === 'attack' && f.currentMove) {
    const active =
      f.stateFrame >= f.currentMove.startup &&
      f.stateFrame < f.currentMove.startup + f.currentMove.active;
    tilt = active ? 0.18 : -0.06;
    lungeX = active ? 22 * ws : 0;
    scaleX = active ? 1.07 : 0.97;
  }

  ctx.save();
  ctx.translate(lungeX, -bobY);
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  if (f.flashFrames > 0) {
    ctx.filter = 'brightness(2.4) contrast(1.4)';
  }
  ctx.drawImage(img, -targetW * 0.5, -targetH, targetW, targetH);
  ctx.filter = 'none';

  // Active glowing attack trail over sprite!
  if (
    f.state === 'attack' &&
    f.currentMove &&
    f.stateFrame >= f.currentMove.startup &&
    f.stateFrame < f.currentMove.startup + f.currentMove.active
  ) {
    drawMoveSwingEffect(ctx, f, s, ws);
  }
  ctx.restore();
  return true;
}

export function renderFighter25D(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  vp: ViewportTransform,
  engine: CombatEngine,
  showHitboxes = false
): void {
  const pos = projectWorld(f.x, f.y, vp, engine);
  const groundPos = projectWorld(f.x, 0, vp, engine);

  const v = f.def.visual;
  const scale = vp.worldScale;
  const s = scale * v.bodyScale;
  const ws = scale * v.widthScale;
  const t = engine.frame * 0.1;

  // 1. Soft multi-layer 2.5D ground shadow + subtle colored bounce reflection
  const shadowScale = Math.max(0.32, 1 - f.y / 380);
  ctx.save();
  const shGrad = ctx.createRadialGradient(
    groundPos.x,
    groundPos.y + 4 * scale,
    4 * scale,
    groundPos.x,
    groundPos.y + 4 * scale,
    52 * ws * shadowScale
  );
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  shGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.25)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(
    groundPos.x,
    groundPos.y + 4 * scale,
    54 * ws * shadowScale,
    14 * scale * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // 2. Layered dynamic energy aura when buffed, charging, or at 100% Super Meter
  if (f.buffTimer > 0 || f.meter >= 100 || (f.state === 'attack' && f.currentMove?.id === 'ultimate')) {
    ctx.save();
    ctx.translate(pos.x, pos.y - 82 * s);
    const auraColor =
      f.buffType === 'phoenix'
        ? '#ff6d00'
        : f.buffType === 'super'
          ? '#ffea00'
          : v.auraColor;
    const pulse = 1 + Math.sin(t * 2.8) * 0.11;
    const grad = ctx.createRadialGradient(0, 0, 10 * s, 0, 0, 96 * s * pulse);
    grad.addColorStop(0, `${auraColor}88`);
    grad.addColorStop(0.55, `${auraColor}30`);
    grad.addColorStop(1, `${auraColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 96 * s * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rising anime aura tongues
    ctx.strokeStyle = `${auraColor}aa`;
    ctx.lineWidth = 2.5 * s;
    for (let i = -2; i <= 2; i++) {
      const fx = i * 18 * ws;
      const fh = (52 + Math.sin(t * 3.5 + i * 1.7) * 20) * s;
      ctx.beginPath();
      ctx.moveTo(fx, 44 * s);
      ctx.quadraticCurveTo(fx + Math.sin(t * 2 + i) * 12 * s, 0, fx * 0.7, -fh);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(f.facing, 1);

  // Invulnerability shimmer
  if (f.invulnFrames > 0 && Math.floor(engine.frame / 2) % 2 === 0) {
    ctx.globalAlpha = 0.65;
  }

  if (v.spriteSet && drawSpriteSetFighter(ctx, f, s, ws, t)) {
    // Rendered with official full-body transparent sprite!
  } else if (v.isVehicle) {
    drawVehicleFighter(ctx, f, s, ws, t);
  } else if (v.isClawd) {
    drawClawdFighter(ctx, f, s, ws, t);
  } else {
    drawArticulatedFighter(ctx, f, s, ws, t, engine.stage.accentColor);
  }

  // Stylized Hex/Energy Guard & Parry Shield
  if (f.state === 'block' || f.parryWindow > 0) {
    const isParry = f.parryWindow > 0;
    ctx.save();
    ctx.strokeStyle = isParry ? '#00f5ff' : '#60a5fa';
    ctx.fillStyle = isParry ? 'rgba(0, 245, 255, 0.25)' : 'rgba(96, 165, 250, 0.18)';
    ctx.shadowColor = isParry ? '#00f5ff' : '#3b82f6';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.ellipse(26 * s, -82 * s, 28 * s, 70 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dizzy stun stars
  if (f.state === 'stunned') {
    for (let i = 0; i < 4; i++) {
      const ang = t * 1.6 + (i * Math.PI * 2) / 4;
      const sx = Math.cos(ang) * 30 * s;
      const sy = -172 * s + Math.sin(ang) * 9 * s;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();

  // Optional Training Hitbox / Hurtbox overlay
  if (showHitboxes) {
    const hurt = engine.getHurtbox(f);
    const hTL = projectWorld(hurt.x, hurt.y + hurt.h, vp, engine);
    ctx.strokeStyle = '#00e676';
    ctx.fillStyle = 'rgba(0, 230, 118, 0.14)';
    ctx.lineWidth = 2;
    ctx.fillRect(hTL.x, hTL.y, hurt.w * scale, hurt.h * scale);
    ctx.strokeRect(hTL.x, hTL.y, hurt.w * scale, hurt.h * scale);

    const hit = engine.getActiveHitbox(f);
    if (hit) {
      const aTL = projectWorld(hit.x, hit.y + hit.h, vp, engine);
      ctx.strokeStyle = '#ff1744';
      ctx.fillStyle = 'rgba(255, 23, 68, 0.3)';
      ctx.fillRect(aTL.x, aTL.y, hit.w * scale, hit.h * scale);
      ctx.strokeRect(aTL.x, aTL.y, hit.w * scale, hit.h * scale);
    }
  }
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
  outline: string,
  s: number
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.roundRect(-thickness * 0.35, -thickness * 0.5, len + thickness * 0.7, thickness, thickness * 0.45);
  ctx.fill();
  ctx.stroke();
  // Specular cel highlight edge
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(0, -thickness * 0.36, Math.max(2, len * 0.8), thickness * 0.28, thickness * 0.14);
  ctx.fill();
  ctx.restore();
}

function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  accent: string,
  outline: string,
  s: number,
  ws: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.roundRect(-11 * ws, -10 * s, 28 * ws, 13 * s, 5 * s);
  ctx.fill();
  ctx.stroke();
  // Sole highlight
  ctx.fillStyle = accent;
  ctx.fillRect(-9 * ws, 0, 24 * ws, 3.5 * s);
  ctx.restore();
}

function drawArticulatedFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number,
  stageRimColor: string
): void {
  const v = f.def.visual;
  const flash = f.flashFrames > 0;

  let bodyY = 0;
  let lean = 0.08;
  let stride = 0;
  let armFwdAngle = -0.35;
  let armBackAngle = 0.65;
  let armExtend = 0;
  let legKick = 0;
  let crouchDrop = 0;
  let expression: 'neutral' | 'angry' | 'hurt' | 'happy' = 'neutral';

  if (f.state === 'idle' || f.state === 'intro') {
    bodyY = Math.sin(t * 0.95) * 3.8;
    lean = 0.07;
  } else if (f.state === 'walkForward') {
    stride = Math.sin(t * 2.2) * 20;
    bodyY = Math.abs(Math.cos(t * 2.2)) * 5;
    lean = 0.16;
  } else if (f.state === 'walkBackward') {
    stride = -Math.sin(t * 1.9) * 15;
    lean = -0.05;
  } else if (f.state === 'crouch') {
    crouchDrop = 34;
    lean = 0.15;
  } else if (f.state === 'jump') {
    lean = 0.12;
    stride = 14;
  } else if (f.state === 'dash') {
    lean = 0.34;
    stride = 24;
    expression = 'angry';
  } else if (f.state === 'backdash') {
    lean = -0.26;
    stride = -18;
  } else if (f.state === 'block') {
    lean = -0.08;
    armFwdAngle = -1.35;
  } else if (f.state === 'hitstun') {
    lean = -0.36;
    bodyY = -5;
    expression = 'hurt';
  } else if (f.state === 'knockdown' || f.state === 'defeat') {
    ctx.rotate(-Math.PI * 0.48);
    ctx.translate(20 * s, 32 * s);
    expression = 'hurt';
  } else if (f.state === 'victory') {
    bodyY = Math.abs(Math.sin(t * 1.5)) * 10;
    armFwdAngle = -2.35;
    armBackAngle = -2.15;
    expression = 'happy';
  } else if (f.state === 'attack' && f.currentMove) {
    const m = f.currentMove;
    const isActive =
      f.stateFrame >= m.startup && f.stateFrame < m.startup + m.active;
    const progress = Math.min(1, f.stateFrame / Math.max(1, m.startup));
    expression = 'angry';
    lean = isActive ? 0.28 : 0.12 * progress;
    if (m.visualStyle === 'kick' || m.id === 'crouchMedium') {
      legKick = isActive ? 48 : 14 * progress;
      lean = isActive ? -0.16 : 0.05;
    } else if (m.id === 'launcher') {
      armFwdAngle = isActive ? -2.35 : -0.5;
      armExtend = isActive ? 24 : 0;
    } else if (m.kind === 'beam' || m.kind === 'projectile') {
      armFwdAngle = -0.04;
      armBackAngle = -0.12;
      armExtend = isActive ? 26 : 8;
    } else {
      armFwdAngle = isActive ? -0.06 : -0.95;
      armExtend = isActive ? 36 : 0;
    }
  }

  ctx.save();
  ctx.translate(0, (crouchDrop - bodyY) * s);
  ctx.rotate(lean);

  const outline = v.outlineColor;
  const primary = flash ? f.flashColor : v.primaryColor;
  const primaryDark = flash ? f.flashColor : shadeHex(v.primaryColor, 0.72);
  const secondary = flash ? f.flashColor : v.secondaryColor;
  const secondaryDark = flash ? f.flashColor : shadeHex(v.secondaryColor, 0.72);
  const skin = flash ? f.flashColor : v.skinColor;
  const accent = flash ? '#ffffff' : v.accentColor;

  // --- Back Accessories (Phoenix Wings, Cape, Tails, Space Wings, Iron Arms) ---
  drawBackAccessories(ctx, f, s, ws, t, primary, outline);

  // --- Back Arm (depth shaded) ---
  ctx.save();
  ctx.translate(-12 * ws, -104 * s);
  ctx.rotate(armBackAngle);
  drawLimbSegment(ctx, 0, 0, 24 * ws, 6 * s, 14 * s, primaryDark, outline, s);
  drawLimbSegment(ctx, 22 * ws, 6 * s, 42 * ws, 2 * s, 12 * s, primaryDark, outline, s);
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.arc(44 * ws, 2 * s, 8.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- Back Leg (2-segment articulated thigh + shin + shoe) ---
  const backHipX = -11 * ws;
  const backKneeX = (-14 - stride * 0.45) * ws;
  const backKneeY = -28 * s;
  const backFootX = (-18 - stride * 0.8) * ws;
  const backFootY = -6 * s;
  drawLimbSegment(ctx, backHipX, -52 * s, backKneeX, backKneeY, 17 * ws, secondaryDark, outline, s);
  drawLimbSegment(ctx, backKneeX, backKneeY, backFootX, backFootY, 15 * ws, secondaryDark, outline, s);
  drawShoe(
    ctx,
    backFootX,
    backFootY,
    f.def.id === 'sonic' ? '#e53935' : f.def.id === 'greko' ? '#e5e7eb' : '#18181b',
    accent,
    outline,
    s,
    ws
  );

  // --- Front Leg (2-segment or high extended kick!) ---
  if (legKick > 0) {
    drawLimbSegment(ctx, 8 * ws, -54 * s, (42 + legKick * 0.4) * ws, -68 * s, 17 * ws, secondary, outline, s);
    drawLimbSegment(ctx, (42 + legKick * 0.4) * ws, -68 * s, (64 + legKick * 0.85) * ws, -82 * s, 15 * ws, secondary, outline, s);
    drawShoe(ctx, (68 + legKick * 0.85) * ws, -84 * s, '#18181b', accent, outline, s, ws);
  } else {
    const fHipX = 9 * ws;
    const fKneeX = (14 + stride * 0.55) * ws;
    const fKneeY = -28 * s;
    const fFootX = (14 + stride * 0.9) * ws;
    const fFootY = -6 * s;
    drawLimbSegment(ctx, fHipX, -52 * s, fKneeX, fKneeY, 18 * ws, secondary, outline, s);
    drawLimbSegment(ctx, fKneeX, fKneeY, fFootX, fFootY, 15.5 * ws, secondary, outline, s);
    drawShoe(
      ctx,
      fFootX,
      fFootY,
      f.def.id === 'sonic' ? '#e53935' : f.def.id === 'greko' ? '#f3f4f6' : '#202026',
      accent,
      outline,
      s,
      ws
    );
  }

  // --- Sculpted Tapered 2.5D Torso with Cel Shading & Stage Rim Light ---
  ctx.save();
  const torsoGrad = ctx.createLinearGradient(-26 * ws, -118 * s, 26 * ws, -50 * s);
  torsoGrad.addColorStop(0, primaryDark);
  torsoGrad.addColorStop(0.55, primary);
  torsoGrad.addColorStop(1, flash ? '#ffffff' : shadeHex(v.primaryColor, 1.18));
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3 * s;

  ctx.beginPath();
  ctx.moveTo(-25 * ws, -114 * s);
  ctx.quadraticCurveTo(0, -122 * s, 26 * ws, -114 * s);
  ctx.lineTo(20 * ws, -50 * s);
  ctx.quadraticCurveTo(0, -44 * s, -21 * ws, -50 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rim light along the front chest edge matching stage lighting!
  ctx.strokeStyle = `${stageRimColor}88`;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(23 * ws, -110 * s);
  ctx.lineTo(18 * ws, -54 * s);
  ctx.stroke();

  // Belt / Waistline
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-20 * ws, -56 * s, 40 * ws, 8 * s);
  ctx.fillStyle = accent;
  ctx.fillRect(-4 * ws, -56 * s, 10 * ws, 8 * s);

  // Bespoke Outfit Details (Vance suit+tie, Greko bomber+crop, Spider web lines, etc.)
  if (f.def.id === 'vance') {
    // Crisp white shirt V + dark necktie + jacket lapels
    ctx.fillStyle = '#e9e5dc';
    ctx.beginPath();
    ctx.moveTo(-9 * ws, -116 * s);
    ctx.lineTo(11 * ws, -116 * s);
    ctx.lineTo(3 * ws, -72 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#171416';
    ctx.beginPath();
    ctx.moveTo(0, -114 * s);
    ctx.lineTo(5 * ws, -114 * s);
    ctx.lineTo(6 * ws, -74 * s);
    ctx.lineTo(2 * ws, -68 * s);
    ctx.lineTo(-1 * ws, -74 * s);
    ctx.closePath();
    ctx.fill();
  } else if (f.def.id === 'greko') {
    // Oversized burgundy bomber jacket opened over dark crop top with gold stripe
    ctx.fillStyle = '#171416';
    ctx.fillRect(-11 * ws, -112 * s, 24 * ws, 42 * s);
    ctx.fillStyle = '#e9a23b';
    ctx.fillRect(-11 * ws, -98 * s, 24 * ws, 9 * s);
    ctx.fillStyle = skin; // midriff accent matching official art
    ctx.fillRect(-9 * ws, -70 * s, 20 * ws, 13 * s);
    // Gold bomber sleeve stripe
    ctx.fillStyle = '#e9a23b';
    ctx.fillRect(-22 * ws, -108 * s, 6 * ws, 20 * s);
  } else if (v.emblem) {
    ctx.save();
    ctx.translate(4 * ws, -80 * s);
    ctx.scale(f.facing, 1);
    ctx.fillStyle = accent;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2 * s;
    ctx.font = `900 ${Math.round(16 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeText(v.emblem, 0, 0);
    ctx.fillText(v.emblem, 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Bowser shell spikes on back
  if (v.accessory === 'spikes') {
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.ellipse(-26 * ws, -84 * s, 19 * ws, 36 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    for (let sp = -1; sp <= 1; sp++) {
      ctx.beginPath();
      ctx.moveTo(-36 * ws, (-84 + sp * 19) * s);
      ctx.lineTo(-56 * ws, (-84 + sp * 21) * s);
      ctx.lineTo(-34 * ws, (-73 + sp * 19) * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // --- Neck ---
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4 * s;
  ctx.fillRect(-6 * ws, -124 * s, 13 * ws, 13 * s);
  ctx.strokeRect(-6 * ws, -124 * s, 13 * ws, 13 * s);

  // --- Sculpted Head & Animated Expression ---
  drawFighterHead(ctx, f, s, ws, skin, accent, outline, flash, expression);

  // --- Front Articulated Attacking Arm + Weapons ---
  ctx.save();
  ctx.translate(10 * ws, -104 * s);
  ctx.rotate(armFwdAngle);
  drawLimbSegment(ctx, 0, 0, (24 + armExtend * 0.45) * ws, 2 * s, 15 * s, primary, outline, s);
  drawLimbSegment(ctx, (22 + armExtend * 0.45) * ws, 2 * s, (44 + armExtend) * ws, 1 * s, 13 * s, primary, outline, s);
  // Hand / Fist
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.arc((46 + armExtend) * ws, 1 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawHeldWeapon(ctx, f, (50 + armExtend) * ws, s);
  ctx.restore();

  // --- Multi-layer Glowing Motion Trail during Active Attack Frames ---
  if (
    f.state === 'attack' &&
    f.currentMove &&
    f.stateFrame >= f.currentMove.startup &&
    f.stateFrame < f.currentMove.startup + f.currentMove.active
  ) {
    drawMoveSwingEffect(ctx, f, s, ws);
  }

  ctx.restore();
}

function drawBackAccessories(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number,
  primary: string,
  outline: string
): void {
  const v = f.def.visual;
  if (v.accessory === 'phoenixWings') {
    const wingFlap = Math.sin(t * 2.4) * 16;
    const wingMult = f.buffType === 'phoenix' || f.state === 'attack' ? 1.45 : 1.0;
    ctx.save();
    for (let layer = 0; layer < 2; layer++) {
      ctx.globalAlpha = layer === 0 ? 0.88 : 0.65;
      const wg = ctx.createLinearGradient(-110 * s, -170 * s, 15 * s, -70 * s);
      wg.addColorStop(0, layer === 0 ? '#fff59d' : '#ffffff');
      wg.addColorStop(0.45, '#ff9100');
      wg.addColorStop(1, '#d50000');
      ctx.fillStyle = wg;
      const m = wingMult * (layer === 0 ? 1 : 0.72);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -98 * s);
        ctx.quadraticCurveTo(
          side * 65 * s * m,
          (-185 + wingFlap) * s,
          side * 112 * s * m,
          (-138 + wingFlap) * s
        );
        ctx.quadraticCurveTo(side * 58 * s * m, -86 * s, 0, -76 * s);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (v.accessory === 'cape') {
    const wave = Math.sin(t * 2.1) * 14;
    const capeColor =
      f.def.id === 'mario'
        ? '#facc15'
        : f.def.id === 'calcetin-con-rombos-man'
          ? '#dc2626'
          : primary;
    const cg = ctx.createLinearGradient(-60 * ws, -110 * s, -10 * ws, -16 * s);
    cg.addColorStop(0, shadeHex(capeColor, 0.75));
    cg.addColorStop(1, capeColor);
    ctx.fillStyle = cg;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(-12 * ws, -112 * s);
    ctx.quadraticCurveTo(-58 * ws, -68 * s, (-66 + wave) * ws, -14 * s);
    ctx.quadraticCurveTo(-38 * ws, -20 * s, -14 * ws, -22 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'foxTail') {
    const wag = Math.sin(t * 1.3) * 9;
    ctx.save();
    ctx.fillStyle = '#b94a35';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-14 * ws, -54 * s);
    ctx.quadraticCurveTo(-72 * ws, -58 * s + wag, -82 * ws, -12 * s + wag);
    ctx.quadraticCurveTo(-50 * ws, 10 * s + wag, -14 * ws, -34 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#efd8b7';
    ctx.beginPath();
    ctx.ellipse(-70 * ws, -14 * s + wag, 17 * ws, 14 * s, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (v.accessory === 'geckoTail') {
    const wag = Math.sin(t * 2.2) * 11;
    const isFreezer = f.def.id === 'freezer';
    ctx.save();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * s;
    ctx.fillStyle = isFreezer ? '#e1bee7' : '#f0cba1';
    ctx.beginPath();
    ctx.moveTo(-12 * ws, -48 * s);
    ctx.quadraticCurveTo(-66 * ws, -34 * s + wag, -74 * ws, -72 * s + wag);
    ctx.quadraticCurveTo(-48 * ws, -48 * s + wag, -10 * ws, -30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isFreezer) {
      ctx.fillStyle = '#c9884c';
      ctx.beginPath();
      ctx.arc(-38 * ws, -43 * s + wag * 0.5, 4.8 * s, 0, Math.PI * 2);
      ctx.arc(-55 * ws, -55 * s + wag * 0.8, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (v.accessory === 'ironArms') {
    ctx.save();
    ctx.strokeStyle = '#ffd54f';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 5 * s;
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const spread = (i % 2 === 0 ? 1 : 0.62) * 54;
      ctx.beginPath();
      ctx.moveTo(0, -104 * s);
      ctx.lineTo(side * spread * ws, (-140 + i * 10) * s);
      ctx.lineTo(side * (spread + 20) * ws, (-104 + i * 14 + Math.sin(t * 2 + i) * 7) * s);
      ctx.stroke();
    }
    ctx.restore();
  } else if (v.accessory === 'spaceWings') {
    const spread = f.state === 'attack' || !f.grounded ? 1.4 : 0.9;
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-18 * ws, -106 * s);
    ctx.lineTo(-78 * ws * spread, -128 * s);
    ctx.lineTo(-68 * ws * spread, -90 * s);
    ctx.lineTo(-18 * ws, -86 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(-66 * ws * spread, -116 * s, 20 * ws, 18 * s);
    ctx.restore();
  } else if (
    v.accessory === 'iceTrail' &&
    (f.state === 'walkForward' || f.state === 'dash' || f.state === 'attack')
  ) {
    ctx.save();
    const ig = ctx.createLinearGradient(-88 * ws, 0, -10 * ws, 0);
    ig.addColorStop(0, 'rgba(56, 189, 248, 0)');
    ig.addColorStop(1, 'rgba(56, 189, 248, 0.75)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.moveTo(-10 * ws, 3 * s);
    ctx.lineTo(-92 * ws, 3 * s);
    ctx.lineTo(-42 * ws, -16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  handX: number,
  s: number
): void {
  const v = f.def.visual;
  const outline = v.outlineColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4 * s;
  if (v.accessory === 'sword') {
    const sg = ctx.createLinearGradient(handX, -6 * s, handX + 76 * s, 6 * s);
    sg.addColorStop(0, '#fde047');
    sg.addColorStop(0.5, '#f59e0b');
    sg.addColorStop(1, '#fef9c3');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(handX, -6 * s);
    ctx.lineTo(handX + 66 * s, -2 * s);
    ctx.lineTo(handX + 78 * s, 2 * s);
    ctx.lineTo(handX, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'bat') {
    ctx.fillStyle = '#d7a86e';
    ctx.beginPath();
    ctx.roundRect(handX - 4 * s, -5 * s, 58 * s, 12 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'mic') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(handX, -3.5 * s, 19 * s, 7 * s);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(handX + 23 * s, 0, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'guitar') {
    ctx.fillStyle = f.def.id === 'bonnie' ? '#dc2626' : '#c87f3a';
    ctx.fillRect(handX, -4 * s, 30 * s, 8 * s);
    ctx.beginPath();
    ctx.ellipse(handX + 40 * s, 0, 19 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'batons') {
    ctx.save();
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 14;
    ctx.fillRect(handX, -4 * s, 42 * s, 7.5 * s);
    ctx.restore();
  } else if (v.accessory === 'lasso') {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.ellipse(handX + 26 * s, 0, 24 * s, 11 * s, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (v.accessory === 'hook') {
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 5.5 * s;
    ctx.beginPath();
    ctx.arc(handX + 16 * s, 0, 15 * s, -Math.PI * 0.78, Math.PI * 0.58);
    ctx.stroke();
  } else if (v.accessory === 'cupcake') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(handX + 2 * s, 2 * s, 19 * s, 13 * s);
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(handX + 11.5 * s, 2 * s, 11.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(handX + 9.5 * s, -16 * s, 4 * s, 9 * s);
  } else if (v.accessory === 'crowbar') {
    // Gordon Freeman / Joker iconic red-and-steel Crowbar!
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(handX - 4 * s, 0);
    ctx.lineTo(handX + 44 * s, 0);
    ctx.quadraticCurveTo(handX + 56 * s, 0, handX + 52 * s, -14 * s);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(handX + 48 * s, -10 * s);
    ctx.lineTo(handX + 42 * s, -16 * s);
    ctx.stroke();
  } else if (v.accessory === 'portalGun') {
    // Aperture Science Portal Gun with glowing blue/orange core!
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.roundRect(handX - 4 * s, -10 * s, 40 * s, 18 * s, 9 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(handX + 18 * s, -1 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (v.accessory === 'minigun') {
    // Heavy's Sasha Minigun!
    ctx.fillStyle = '#3f3f46';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5 * s;
    ctx.fillRect(handX - 8 * s, -12 * s, 26 * s, 22 * s);
    ctx.strokeRect(handX - 8 * s, -12 * s, 26 * s, 22 * s);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(handX + 18 * s, -9 * s, 44 * s, 5 * s);
    ctx.fillRect(handX + 18 * s, -2 * s, 44 * s, 5 * s);
    ctx.fillRect(handX + 18 * s, 5 * s, 44 * s, 5 * s);
  } else if (v.accessory === 'fan') {
    // Rosalía crimson flamenco fan!
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(handX, 0);
    ctx.arc(handX, 0, 32 * s, -1.1, 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'balloon') {
    // Partygoer floating red balloon!
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(handX + 6 * s, 0);
    ctx.lineTo(handX + 12 * s, -34 * s);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.ellipse(handX + 12 * s, -50 * s, 14 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawFighterHead(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  skin: string,
  accent: string,
  outline: string,
  flash: boolean,
  expression: 'neutral' | 'angry' | 'hurt' | 'happy'
): void {
  const v = f.def.visual;
  const hx = 2 * ws;
  const hy = -140 * s;
  const r = 23.5 * s;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8 * s;

  // Back voluminous red hair for Greko
  if (v.headStyle === 'gecko') {
    const hg = ctx.createLinearGradient(-32 * s, -28 * s, 16 * s, 30 * s);
    hg.addColorStop(0, flash ? '#ffffff' : '#c81e27');
    hg.addColorStop(1, flash ? '#ffffff' : '#7f1117');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(-10 * s, 4 * s, 34 * s, 0, Math.PI * 2);
    ctx.arc(-20 * s, 24 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(10 * s, -14 * s, 25 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ears behind head
  if (v.headStyle === 'rabbit') {
    ctx.fillStyle = flash ? '#ffffff' : v.hairColor;
    ctx.beginPath();
    ctx.ellipse(-6 * s, -35 * s, 7.5 * s, 23 * s, -0.25, 0, Math.PI * 2);
    ctx.ellipse(8 * s, -35 * s, 7.5 * s, 23 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'fox') {
    for (const ex of [-14, 10]) {
      ctx.fillStyle = flash ? '#ffffff' : v.hairColor;
      ctx.beginPath();
      ctx.moveTo((ex - 10) * s, -12 * s);
      ctx.lineTo(ex * s, -44 * s);
      ctx.lineTo((ex + 10) * s, -14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#efd8b7';
      ctx.beginPath();
      ctx.moveTo((ex - 5) * s, -16 * s);
      ctx.lineTo(ex * s, -35 * s);
      ctx.lineTo((ex + 5) * s, -17 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (v.headStyle === 'cat') {
    ctx.fillStyle = skin;
    for (const ex of [-14, 12]) {
      ctx.beginPath();
      ctx.moveTo((ex - 8) * s, -12 * s);
      ctx.lineTo(ex * s, -34 * s);
      ctx.lineTo((ex + 8) * s, -12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Base sculpted head with cel highlight
  const headBase =
    v.headStyle === 'bearHat'
      ? '#ffffff'
      : v.headStyle === 'doomMask'
        ? '#78909c'
        : v.headStyle === 'fox'
          ? flash
            ? '#ffffff'
            : v.hairColor
          : skin;
  ctx.fillStyle = headBase;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head cel-shine arc
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(-6 * s, -11 * s, 11 * s, 6 * s, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Special face/head silhouettes
  if (v.headStyle === 'fox') {
    ctx.fillStyle = '#efd8b7';
    ctx.beginPath();
    ctx.ellipse(9 * s, 8 * s, 16 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#171416';
    ctx.beginPath();
    ctx.arc(23 * s, 6 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'bearHat') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15 * s, -19 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.arc(15 * s, -19 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(5 * s, 2 * s, 15 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'spiky') {
    const hair = f.buffType === 'super' ? '#ffea00' : flash ? '#ffffff' : v.hairColor;
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-22 * s, -4 * s);
    ctx.lineTo(-36 * s, -24 * s);
    ctx.lineTo(-14 * s, -18 * s);
    ctx.lineTo(-19 * s, -45 * s);
    ctx.lineTo(0, -25 * s);
    ctx.lineTo(15 * s, -46 * s);
    ctx.lineTo(17 * s, -20 * s);
    ctx.lineTo(34 * s, -27 * s);
    ctx.lineTo(20 * s, -6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'hedgehog') {
    const quill = f.buffType === 'super' ? '#ffea00' : flash ? '#ffffff' : v.primaryColor;
    ctx.fillStyle = quill;
    for (let q = 0; q < 3; q++) {
      ctx.beginPath();
      ctx.moveTo(-12 * s, (-14 + q * 12) * s);
      ctx.lineTo(-44 * s, (-20 + q * 15) * s);
      ctx.lineTo(-10 * s, (-2 + q * 12) * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (f.def.id === 'shadow') {
      ctx.strokeStyle = '#d50000';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(-14 * s, -8 * s);
      ctx.lineTo(-38 * s, -14 * s);
      ctx.stroke();
    }
  } else if (v.headStyle === 'cap') {
    ctx.fillStyle = v.primaryColor;
    ctx.beginPath();
    ctx.arc(0, -6 * s, 23.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(0, -10 * s, 29 * s, 7.5 * s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8 * s, -16 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e2710';
    ctx.fillRect(4 * s, 6 * s, 16 * s, 5 * s);
  }

  // Eyes / Masks / Headgear
  if (v.headStyle === 'mask' || v.headStyle === 'ironMask') {
    ctx.fillStyle = v.headStyle === 'ironMask' ? '#00e5ff' : '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.ellipse(9 * s, -3 * s, 9.5 * s, 6.2 * s, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'doomMask') {
    ctx.strokeStyle = '#1b5e20';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 25 * s, Math.PI * 0.7, Math.PI * 2.2);
    ctx.stroke();
    ctx.fillStyle = '#76ff03';
    ctx.fillRect(5 * s, -6 * s, 10 * s, 4.5 * s);
  } else if (v.headStyle === 'sunglasses') {
    ctx.fillStyle = v.hairColor;
    ctx.beginPath();
    ctx.arc(0, -6 * s, 23.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, -8 * s, 22 * s, 9 * s);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6 * s;
    ctx.strokeRect(0, -8 * s, 22 * s, 9 * s);
  } else if (v.headStyle === 'squidMask') {
    ctx.fillStyle = '#141418';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e11d74';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, Math.PI * 0.65, Math.PI * 2.25);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(6 * s, -12 * s);
    ctx.lineTo(17 * s, 9 * s);
    ctx.lineTo(-5 * s, 9 * s);
    ctx.closePath();
    ctx.stroke();
  } else if (v.headStyle === 'cowboyHat') {
    drawExpressiveFace(ctx, s, expression, outline);
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.ellipse(0, -16 * s, 37 * s, 8.5 * s, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-18 * s, -39 * s, 36 * s, 25 * s, 8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-18 * s, -22 * s, 36 * s, 5 * s);
  } else if (v.headStyle === 'spaceHelmet') {
    ctx.fillStyle = '#6d28d9';
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.6, Math.PI * 2.15);
    ctx.fill();
    drawExpressiveFace(ctx, s, expression, outline);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(0, -2 * s, r + 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'igorWig') {
    ctx.fillStyle = flash ? '#ffffff' : '#fde047';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(0, -6 * s, 27 * s, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(25 * s, 4 * s);
    ctx.lineTo(-26 * s, 6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, -6 * s, 22 * s, 9 * s);
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1.8 * s;
    ctx.strokeRect(0, -6 * s, 22 * s, 9 * s);
  } else if (v.headStyle === 'heroMask') {
    ctx.fillStyle = v.hairColor;
    ctx.beginPath();
    ctx.arc(0, -8 * s, 24 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.roundRect(-2 * s, -9 * s, 24 * s, 11 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(10 * s, -3.5 * s, 5 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'visor') {
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -4 * s, 23 * s, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#0c2338';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.roundRect(0, -10 * s, 24 * s, 12 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'bearTopHat') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-18 * s, -18 * s, 9.5 * s, 0, Math.PI * 2);
    ctx.arc(16 * s, -18 * s, 9.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.fillRect(-15 * s, -24 * s, 30 * s, 5 * s);
    ctx.fillRect(-10 * s, -43 * s, 20 * s, 19 * s);
    ctx.fillStyle = v.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(12 * s, 7 * s, 12 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(18 * s, 3 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(9 * s, -5 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.def.id === 'golden-freddy' ? '#ffffff' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, f.def.id === 'golden-freddy' ? 2.2 * s : 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'animatronicRabbit') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -53 * s, 10 * s, 35 * s, 4 * s);
    ctx.roundRect(4 * s, -53 * s, 10 * s, 35 * s, 4 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(10 * s, -4 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(11 * s, -4 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'animatronicChicken') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -22 * s);
    ctx.lineTo(0, -39 * s);
    ctx.lineTo(8 * s, -22 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(16 * s, 0);
    ctx.lineTo(35 * s, 6 * s);
    ctx.lineTo(16 * s, 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'pirateFox') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-16 * s, -14 * s);
    ctx.lineTo(-10 * s, -41 * s);
    ctx.lineTo(0, -16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16 * s, 6 * s, 14 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-20 * s, -10 * s);
    ctx.lineTo(20 * s, -2 * s);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(10 * s, -4 * s, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'springtrap') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -53 * s, 10 * s, 35 * s, 3 * s);
    ctx.roundRect(5 * s, -34 * s, 10 * s, 16 * s, 3 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(4 * s, 6 * s, 16 * s, 6 * s);
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, 6.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(11 * s, -5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'bacteria') {
    // Kane Pixels Backrooms Bacteria tangled black wire head + eerie void
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 4 * s;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 6 * s, -22 * s);
      ctx.quadraticCurveTo(k * 16 * s, -44 * s, (k + 1) * 10 * s, -12 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(10 * s, -4 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'partygoer') {
    // Yellow Partygoer with iconic red =) face!
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(4 * s, -10 * s, 4 * s, 8 * s);
    ctx.fillRect(13 * s, -10 * s, 4 * s, 8 * s);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.arc(10 * s, 2 * s, 10 * s, 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (v.headStyle === 'batmanCowl') {
    // Batman pointed cowl + fierce white eye slits + exposed chin
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, -2 * s, r + 1, Math.PI * 0.72, Math.PI * 2.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pointed bat ears
    ctx.beginPath();
    ctx.moveTo(-14 * s, -16 * s);
    ctx.lineTo(-10 * s, -44 * s);
    ctx.lineTo(-2 * s, -20 * s);
    ctx.moveTo(4 * s, -20 * s);
    ctx.lineTo(10 * s, -44 * s);
    ctx.lineTo(16 * s, -16 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(4 * s, -6 * s);
    ctx.lineTo(17 * s, -9 * s);
    ctx.lineTo(15 * s, -2 * s);
    ctx.closePath();
    ctx.fill();
  } else if (v.headStyle === 'supermanCurl') {
    // Classic dark hair with iconic S-shaped forehead curl!
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, -7 * s, 24 * s, Math.PI * 0.9, Math.PI * 2.08);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.arc(14 * s, -10 * s, 6 * s, 0, Math.PI * 1.4);
    ctx.stroke();
    drawExpressiveFace(ctx, s, expression, outline);
  } else if (v.headStyle === 'jokerHair') {
    // Messy electric green hair + wide crimson Joker grin
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(-6 * s, -14 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(8 * s, -18 * s, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawExpressiveFace(ctx, s, expression, outline);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(10 * s, 4 * s, 11 * s, 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (v.headStyle === 'gordonGlasses') {
    // Gordon Freeman brown hair, rectangular glasses, and iconic goatee!
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.arc(0, -8 * s, 23 * s, Math.PI, 0);
    ctx.fill();
    drawExpressiveFace(ctx, s, expression, outline);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.6 * s;
    ctx.strokeRect(2 * s, -9 * s, 19 * s, 10 * s);
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(8 * s, 10 * s, 12 * s, 9 * s);
  } else if (v.headStyle === 'portalHair') {
    // Chell dark high ponytail
    ctx.fillStyle = '#1f1612';
    ctx.beginPath();
    ctx.arc(0, -7 * s, 23 * s, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-26 * s, -6 * s, 10 * s, 18 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawExpressiveFace(ctx, s, expression, outline);
  } else if (v.headStyle === 'heavyBald') {
    drawExpressiveFace(ctx, s, expression, outline);
  } else if (v.headStyle === 'motomamiHelmet') {
    // Rosalía glossy MOTOMAMI motorcycle helmet with cute ears + dark visor!
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -2 * s, r + 3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute cat-ear helmet accents
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-14 * s, -20 * s);
    ctx.lineTo(-10 * s, -36 * s);
    ctx.lineTo(-2 * s, -23 * s);
    ctx.moveTo(4 * s, -23 * s);
    ctx.lineTo(12 * s, -36 * s);
    ctx.lineTo(16 * s, -20 * s);
    ctx.fill();
    ctx.stroke();
    // Glossy dark visor with red stripe
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.roundRect(1 * s, -10 * s, 23 * s, 15 * s, 6 * s);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.4 * s;
    ctx.stroke();
  } else {
    drawExpressiveFace(ctx, s, expression, outline);
  }

  // Signature rectangular black glasses with diagonal white lens glare for Greko & Vance!
  if (v.secondaryAccessory === 'glasses') {
    ctx.strokeStyle = '#171416';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3 * s;
    ctx.fillRect(-1 * s, -9 * s, 23 * s, 11.5 * s);
    ctx.strokeRect(-1 * s, -9 * s, 23 * s, 11.5 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(3 * s, -7 * s);
    ctx.lineTo(8 * s, 0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawExpressiveFace(
  ctx: CanvasRenderingContext2D,
  s: number,
  expression: 'neutral' | 'angry' | 'hurt' | 'happy',
  outline: string
): void {
  if (expression === 'hurt') {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(5 * s, -6 * s);
    ctx.lineTo(13 * s, -2 * s);
    ctx.lineTo(5 * s, 2 * s);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10 * s, -3 * s, 5.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(12 * s, -3 * s, 3.1 * s, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(13 * s, -4.5 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    // Eyebrow
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    if (expression === 'angry') {
      ctx.moveTo(4 * s, -12 * s);
      ctx.lineTo(17 * s, -8 * s);
    } else {
      ctx.moveTo(4 * s, -10 * s);
      ctx.lineTo(16 * s, -10 * s);
    }
    ctx.stroke();
  }
  // Mouth
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  if (expression === 'angry') {
    ctx.fillStyle = '#991b1b';
    ctx.ellipse(12 * s, 10 * s, 5.5 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'happy') {
    ctx.arc(10 * s, 8 * s, 6 * s, 0.1, Math.PI * 0.85);
    ctx.stroke();
  } else {
    ctx.moveTo(7 * s, 10 * s);
    ctx.lineTo(15 * s, 9.5 * s);
    ctx.stroke();
  }
}

function drawClawdFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number
): void {
  const v = f.def.visual;
  const flash = f.flashFrames > 0;
  const hop =
    f.state === 'walkForward' || f.state === 'walkBackward'
      ? Math.abs(Math.sin(t * 2.8)) * 13
      : Math.sin(t * 1.1) * 4.5;
  const tilt =
    f.state === 'attack'
      ? 0.2
      : f.state === 'hitstun'
        ? -0.28
        : f.state === 'dash'
          ? 0.25
          : 0;
  const crouchDrop = f.state === 'crouch' ? 22 : 0;

  ctx.save();
  ctx.translate(0, (crouchDrop - hop) * s);
  ctx.rotate(tilt);

  const outline = v.outlineColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.2 * s;

  const legOffsets = [-30, -12, 12, 30];
  for (let i = 0; i < legOffsets.length; i++) {
    const swing =
      f.state === 'walkForward' || f.state === 'walkBackward'
        ? Math.sin(t * 3 + i * 1.5) * 9
        : 0;
    ctx.fillStyle = flash ? f.flashColor : v.secondaryColor;
    ctx.fillRect((legOffsets[i] - 5) * ws, (-32 + swing) * s, 11 * ws, 32 * s);
    ctx.strokeRect((legOffsets[i] - 5) * ws, (-32 + swing) * s, 11 * ws, 32 * s);
  }

  // 2.5D Shaded Terracotta Pixel Body
  const bg = ctx.createLinearGradient(-44 * ws, -112 * s, 44 * ws, -32 * s);
  bg.addColorStop(0, flash ? f.flashColor : '#e58868');
  bg.addColorStop(0.55, flash ? f.flashColor : '#d97757');
  bg.addColorStop(1, flash ? f.flashColor : '#b35536');
  ctx.fillStyle = bg;
  ctx.fillRect(-44 * ws, -112 * s, 88 * ws, 80 * s);
  ctx.strokeRect(-44 * ws, -112 * s, 88 * ws, 80 * s);

  const armPush = f.state === 'attack' ? 28 : 0;
  ctx.fillStyle = flash ? f.flashColor : '#d97757';
  ctx.fillRect(-58 * ws, -86 * s, 16 * ws, 24 * s);
  ctx.strokeRect(-58 * ws, -86 * s, 16 * ws, 24 * s);
  ctx.fillRect(42 * ws, -86 * s, (18 + armPush) * ws, 24 * s);
  ctx.strokeRect(42 * ws, -86 * s, (18 + armPush) * ws, 24 * s);

  // Specular bevel highlight
  ctx.fillStyle = 'rgba(255, 245, 230, 0.24)';
  ctx.fillRect(-40 * ws, -108 * s, 80 * ws, 13 * s);

  // Iconic dark rectangular Clawd eyes
  ctx.fillStyle = '#181412';
  ctx.fillRect(-16 * ws, -86 * s, 11 * ws, 22 * s);
  ctx.fillRect(14 * ws, -86 * s, 11 * ws, 22 * s);

  // Floating glowing ✳ spark
  ctx.save();
  ctx.translate(0, (-134 + Math.sin(t * 2) * 5) * s);
  ctx.rotate(t * 0.9);
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#fef3c7';
  ctx.font = `900 ${Math.round(28 * s)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('✳', 0, 10 * s);
  ctx.restore();

  ctx.restore();
}

function drawVehicleFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number
): void {
  const v = f.def.visual;
  const flash = f.flashFrames > 0;
  const bounce = f.grounded ? Math.sin(t * 3) * 2.2 : 0;
  const tilt = f.state === 'attack' ? -0.14 : f.state === 'hitstun' ? 0.2 : 0;

  ctx.save();
  ctx.translate(0, (-34 + bounce) * s);
  ctx.rotate(tilt);

  // Multi-layer blue/gold nitro exhaust flame
  if (f.state === 'dash' || f.state === 'attack') {
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.moveTo(-64 * ws, 8 * s);
    ctx.lineTo((-115 - Math.random() * 28) * ws, 0);
    ctx.lineTo(-64 * ws, -10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff59d';
    ctx.beginPath();
    ctx.moveTo(-64 * ws, 4 * s);
    ctx.lineTo((-92 - Math.random() * 18) * ws, 0);
    ctx.lineTo(-64 * ws, -5 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Metallic red racecar body gradient
  const cg = ctx.createLinearGradient(0, -36 * s, 0, 18 * s);
  cg.addColorStop(0, flash ? '#ffffff' : '#ff3b30');
  cg.addColorStop(0.55, flash ? '#ffffff' : v.primaryColor);
  cg.addColorStop(1, flash ? '#ffffff' : '#7f1d1d');
  ctx.fillStyle = cg;
  ctx.strokeStyle = v.outlineColor;
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.moveTo(-64 * ws, 16 * s);
  ctx.lineTo(-66 * ws, -10 * s);
  ctx.lineTo(-34 * ws, -35 * s);
  ctx.lineTo(24 * ws, -35 * s);
  ctx.lineTo(68 * ws, -10 * s);
  ctx.lineTo(68 * ws, 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear Spoiler
  ctx.fillStyle = v.primaryColor;
  ctx.fillRect(-70 * ws, -40 * s, 19 * ws, 8 * s);
  ctx.strokeRect(-70 * ws, -40 * s, 19 * ws, 8 * s);

  // Glossy Windshield with eyes
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(-10 * ws, -31 * s);
  ctx.lineTo(22 * ws, -31 * s);
  ctx.lineTo(40 * ws, -12 * s);
  ctx.lineTo(-4 * ws, -12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(10 * ws, -21 * s, 4.6 * s, 0, Math.PI * 2);
  ctx.arc(24 * ws, -21 * s, 4.6 * s, 0, Math.PI * 2);
  ctx.fill();

  // Un-mirrored ⚡95 decal
  ctx.save();
  ctx.translate(-8 * ws, 6 * s);
  ctx.scale(f.facing, 1);
  ctx.fillStyle = '#ffea00';
  ctx.font = `900 ${Math.round(22 * s)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('⚡95', 0, 0);
  ctx.restore();

  for (const wx of [-38, 38]) {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(wx * ws, 18 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(wx * ws, 18 * s, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMoveSwingEffect(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number
): void {
  const m = f.currentMove;
  if (!m) return;
  ctx.save();
  ctx.shadowColor = f.def.visual.auraColor;
  ctx.shadowBlur = 18;

  // Sweeping 3-layer anime crescent slash / impact wave!
  if (
    m.visualStyle === 'slash' ||
    m.visualStyle === 'bat' ||
    m.visualStyle === 'chalk' ||
    m.visualStyle === 'kick'
  ) {
    ctx.strokeStyle = f.def.visual.auraColor;
    ctx.lineWidth = 14 * s;
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.arc(26 * ws, -82 * s, 72 * s, -1.05, 0.95);
    ctx.stroke();

    ctx.strokeStyle = f.def.visual.accentColor;
    ctx.lineWidth = 7 * s;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(26 * ws, -82 * s, 70 * s, -0.95, 0.85);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * s;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(26 * ws, -82 * s, 68 * s, -0.82, 0.72);
    ctx.stroke();
  } else {
    const grad = ctx.createRadialGradient(54 * ws, -82 * s, 4 * s, 54 * ws, -82 * s, 56 * s);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, f.def.visual.accentColor);
    grad.addColorStop(1, `${f.def.visual.auraColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(54 * ws, -82 * s, 56 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileRuntime[],
  vp: ViewportTransform,
  engine: CombatEngine
): void {
  const scale = vp.worldScale;
  for (const p of projectiles) {
    const pos = projectWorld(p.x, p.y, vp, engine);
    ctx.save();
    if (p.isBeam) {
      const attacker = engine.fighters[p.ownerSlot];
      const beamLen = (p.beamWidth ?? 520) * scale;
      const beamH = p.radius * 2 * scale;
      const startX = attacker.facing === 1 ? pos.x : pos.x - beamLen;

      ctx.shadowColor = p.spec.color;
      ctx.shadowBlur = 28;
      ctx.fillStyle = p.spec.color;
      ctx.fillRect(startX, pos.y - beamH * 0.56, beamLen, beamH * 1.12);
      ctx.fillStyle = p.spec.secondaryColor;
      ctx.fillRect(startX, pos.y - beamH * 0.3, beamLen, beamH * 0.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(startX, pos.y - beamH * 0.14, beamLen, beamH * 0.28);
    } else {
      const r = p.radius * scale;
      ctx.translate(pos.x, pos.y);
      ctx.rotate(engine.frame * 0.24);
      ctx.shadowColor = p.spec.color;
      ctx.shadowBlur = 18;

      if (p.spec.shape === 'triangle') {
        ctx.fillStyle = p.spec.color;
        ctx.strokeStyle = p.spec.secondaryColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.95, r * 0.85);
        ctx.lineTo(-r * 0.95, r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.spec.shape === 'ring') {
        ctx.strokeStyle = p.spec.color;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.spec.shape === 'spear' || p.spec.shape === 'lightning') {
        ctx.fillStyle = p.spec.color;
        ctx.beginPath();
        ctx.moveTo(r * 1.5, 0);
        ctx.lineTo(-r, -r * 0.55);
        ctx.lineTo(-r * 0.45, 0);
        ctx.lineTo(-r, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(r * 1.1, 0);
        ctx.lineTo(-r * 0.5, -r * 0.22);
        ctx.lineTo(-r * 0.5, r * 0.22);
        ctx.closePath();
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, p.spec.secondaryColor);
        g.addColorStop(1, p.spec.color);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
