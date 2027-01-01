import type { CombatEngine } from '../engine/combat';
import type { FighterRuntime, ProjectileRuntime } from '../types/combat';

export function worldToScreen(
  worldX: number,
  worldY: number,
  width: number,
  height: number,
  camX: number,
  camY: number,
  zoom: number,
  shakeX: number,
  shakeY: number
): { x: number; y: number } {
  const groundScreenY = height * 0.79;
  const x = width * 0.5 + (worldX - camX) * zoom + shakeX;
  const y = groundScreenY - (worldY - (camY - 95) * 0.55) * zoom + shakeY;
  return { x, y };
}

export function renderFighter25D(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  width: number,
  height: number,
  engine: CombatEngine,
  showHitboxes = false
): void {
  const cam = engine.camera;
  const pos = worldToScreen(
    f.x,
    f.y,
    width,
    height,
    cam.x,
    cam.y,
    cam.zoom,
    cam.shakeX,
    cam.shakeY
  );
  const groundPos = worldToScreen(
    f.x,
    0,
    width,
    height,
    cam.x,
    cam.y,
    cam.zoom,
    cam.shakeX,
    cam.shakeY
  );

  const v = f.def.visual;
  const s = cam.zoom * v.bodyScale;
  const ws = cam.zoom * v.widthScale;
  const t = engine.frame * 0.1;

  // 1. Dynamic 2.5D ground shadow
  const shadowScale = Math.max(0.35, 1 - f.y / 380);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    groundPos.x,
    groundPos.y + 4 * cam.zoom,
    44 * ws * shadowScale,
    12 * cam.zoom * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // 2. Buff / Power aura behind fighter
  if (f.buffTimer > 0 || f.meter >= 100) {
    ctx.save();
    ctx.translate(pos.x, pos.y - 78 * s);
    const auraColor =
      f.buffType === 'phoenix'
        ? '#ff6d00'
        : f.buffType === 'super'
          ? '#ffea00'
          : v.auraColor;
    const pulse = 1 + Math.sin(t * 2.4) * 0.1;
    const grad = ctx.createRadialGradient(0, 0, 12 * s, 0, 0, 82 * s * pulse);
    grad.addColorStop(0, `${auraColor}66`);
    grad.addColorStop(1, `${auraColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 82 * s * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(f.facing, 1);

  // Invulnerability blink
  if (f.invulnFrames > 0 && Math.floor(engine.frame / 2) % 2 === 0) {
    ctx.globalAlpha = 0.65;
  }

  // Dedicated stylized rigs for Rayo McQueen (vehicle) and Claude (Clawd mascot)!
  if (v.isVehicle) {
    drawVehicleFighter(ctx, f, s, ws, t);
  } else if (v.isClawd) {
    drawClawdFighter(ctx, f, s, ws, t);
  } else {
    drawHumanoidFighter(ctx, f, s, ws, t, engine);
  }

  // Guard shield bubble
  if (f.state === 'block' || f.parryWindow > 0) {
    ctx.strokeStyle = f.parryWindow > 0 ? '#00f5ff' : '#64b5f6';
    ctx.fillStyle =
      f.parryWindow > 0 ? 'rgba(0,245,255,0.24)' : 'rgba(100,181,246,0.18)';
    ctx.lineWidth = 3 * cam.zoom;
    ctx.beginPath();
    ctx.ellipse(22 * s, -78 * s, 26 * s, 66 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stunned spinning stars
  if (f.state === 'stunned') {
    for (let i = 0; i < 3; i++) {
      const ang = t * 1.4 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * 28 * s;
      const sy = -168 * s + Math.sin(ang) * 8 * s;
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(sx, sy, 6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // 3. Training Mode Hitboxes / Hurtboxes overlay
  if (showHitboxes) {
    const hurt = engine.getHurtbox(f);
    const hTL = worldToScreen(
      hurt.x,
      hurt.y + hurt.h,
      width,
      height,
      cam.x,
      cam.y,
      cam.zoom,
      cam.shakeX,
      cam.shakeY
    );
    ctx.strokeStyle = '#00e676';
    ctx.fillStyle = 'rgba(0, 230, 118, 0.14)';
    ctx.lineWidth = 2;
    ctx.fillRect(hTL.x, hTL.y, hurt.w * cam.zoom, hurt.h * cam.zoom);
    ctx.strokeRect(hTL.x, hTL.y, hurt.w * cam.zoom, hurt.h * cam.zoom);

    const hit = engine.getActiveHitbox(f);
    if (hit) {
      const aTL = worldToScreen(
        hit.x,
        hit.y + hit.h,
        width,
        height,
        cam.x,
        cam.y,
        cam.zoom,
        cam.shakeX,
        cam.shakeY
      );
      ctx.strokeStyle = '#ff1744';
      ctx.fillStyle = 'rgba(255, 23, 68, 0.28)';
      ctx.fillRect(aTL.x, aTL.y, hit.w * cam.zoom, hit.h * cam.zoom);
      ctx.strokeRect(aTL.x, aTL.y, hit.w * cam.zoom, hit.h * cam.zoom);
    }
  }
}

function drawHumanoidFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  t: number,
  engine: CombatEngine
): void {
  const v = f.def.visual;
  const flash = f.flashFrames > 0;

  // Pose computation based on action state & move
  let bodyY = 0;
  let lean = 0;
  let stride = 0;
  let armFwdAngle = -0.3;
  let armBackAngle = 0.5;
  let armExtend = 0;
  let legKick = 0;
  let crouchDrop = 0;

  if (f.state === 'idle' || f.state === 'intro') {
    bodyY = Math.sin(t * 0.9) * 3.5;
    lean = 0.06;
  } else if (f.state === 'walkForward') {
    stride = Math.sin(t * 2.1) * 18;
    bodyY = Math.abs(Math.cos(t * 2.1)) * 4;
    lean = 0.14;
  } else if (f.state === 'walkBackward') {
    stride = -Math.sin(t * 1.8) * 14;
    lean = -0.06;
  } else if (f.state === 'crouch') {
    crouchDrop = 36;
    lean = 0.12;
  } else if (f.state === 'jump') {
    lean = 0.1;
    stride = 10;
  } else if (f.state === 'dash') {
    lean = 0.36;
    stride = 22;
  } else if (f.state === 'backdash') {
    lean = -0.28;
    stride = -18;
  } else if (f.state === 'block') {
    lean = -0.1;
    armFwdAngle = -1.2;
  } else if (f.state === 'hitstun') {
    lean = -0.34;
    bodyY = -4;
  } else if (f.state === 'knockdown' || f.state === 'defeat') {
    ctx.rotate(-Math.PI * 0.48);
    ctx.translate(20 * s, 32 * s);
  } else if (f.state === 'victory') {
    bodyY = Math.abs(Math.sin(t * 1.5)) * 10;
    armFwdAngle = -2.4;
    armBackAngle = -2.2;
  } else if (f.state === 'attack' && f.currentMove) {
    const m = f.currentMove;
    const isActive =
      f.stateFrame >= m.startup && f.stateFrame < m.startup + m.active;
    const progress = Math.min(1, f.stateFrame / Math.max(1, m.startup));
    lean = isActive ? 0.28 : 0.12 * progress;
    if (m.visualStyle === 'kick' || m.id === 'crouchMedium') {
      legKick = isActive ? 42 : 12 * progress;
      lean = isActive ? -0.18 : 0.05;
    } else if (m.id === 'launcher') {
      armFwdAngle = isActive ? -2.3 : -0.6;
      armExtend = isActive ? 22 : 0;
    } else if (m.kind === 'beam' || m.kind === 'projectile') {
      armFwdAngle = -0.05;
      armBackAngle = -0.12;
      armExtend = isActive ? 24 : 6;
    } else {
      armFwdAngle = isActive ? -0.08 : -0.9;
      armExtend = isActive ? 34 : 0;
    }
  }

  ctx.save();
  ctx.translate(0, (crouchDrop - bodyY) * s);
  ctx.rotate(lean);

  const outline = v.outlineColor;
  const primary = flash ? f.flashColor : v.primaryColor;
  const secondary = flash ? f.flashColor : v.secondaryColor;
  const skin = flash ? f.flashColor : v.skinColor;
  const accent = flash ? '#ffffff' : v.accentColor;

  // --- Back accessories (Phoenix wings, Cape, Tails, Iron Spider Arms) ---
  if (v.accessory === 'phoenixWings') {
    const wingFlap = Math.sin(t * 2.2) * 14;
    const wingMult = f.buffType === 'phoenix' || f.state === 'attack' ? 1.35 : 0.9;
    ctx.save();
    ctx.globalAlpha = 0.85;
    const wg = ctx.createLinearGradient(-85 * s, -140 * s, 10 * s, -70 * s);
    wg.addColorStop(0, '#fff176');
    wg.addColorStop(0.5, '#ff6d00');
    wg.addColorStop(1, '#d50000');
    ctx.fillStyle = wg;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -96 * s);
      ctx.quadraticCurveTo(
        side * 55 * s * wingMult,
        (-168 + wingFlap) * s,
        side * 96 * s * wingMult,
        (-132 + wingFlap) * s
      );
      ctx.quadraticCurveTo(
        side * 52 * s * wingMult,
        -88 * s,
        0,
        -76 * s
      );
      ctx.fill();
    }
    ctx.restore();
  }

  if (v.accessory === 'cape') {
    const wave = Math.sin(t * 1.8) * 12;
    ctx.fillStyle = f.def.id === 'mario' ? '#ffd600' : f.def.id === 'calcetin-con-rombos-man' ? '#e53935' : primary;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(-12 * ws, -110 * s);
    ctx.quadraticCurveTo(-52 * ws, -68 * s, (-58 + wave) * ws, -18 * s);
    ctx.lineTo(-14 * ws, -24 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (v.accessory === 'foxTail') {
    // Vance's big bushy reddish fox tail with cream tip!
    const wag = Math.sin(t * 1.2) * 8;
    ctx.save();
    ctx.fillStyle = '#b94a35';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-14 * ws, -54 * s);
    ctx.quadraticCurveTo(-68 * ws, -56 * s + wag, -76 * ws, -14 * s + wag);
    ctx.quadraticCurveTo(-48 * ws, 6 * s + wag, -14 * ws, -34 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cream tip
    ctx.fillStyle = '#efd8b7';
    ctx.beginPath();
    ctx.ellipse(-66 * ws, -16 * s + wag, 15 * ws, 13 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (v.accessory === 'geckoTail') {
    // Greko's spotted beige gecko tail (or Freezer purple tail)
    const wag = Math.sin(t * 2.1) * 10;
    const isFreezer = f.def.id === 'freezer';
    ctx.save();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3 * s;
    ctx.fillStyle = isFreezer ? '#e1bee7' : '#f0cba1';
    ctx.beginPath();
    ctx.moveTo(-12 * ws, -48 * s);
    ctx.quadraticCurveTo(-62 * ws, -34 * s + wag, -68 * ws, -68 * s + wag);
    ctx.quadraticCurveTo(-46 * ws, -48 * s + wag, -10 * ws, -32 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isFreezer) {
      ctx.fillStyle = '#c9884c';
      ctx.beginPath();
      ctx.arc(-36 * ws, -42 * s + wag * 0.5, 4.5 * s, 0, Math.PI * 2);
      ctx.arc(-52 * ws, -52 * s + wag * 0.8, 3.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (v.accessory === 'ironArms') {
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 5 * s;
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const spread = (i % 2 === 0 ? 1 : 0.6) * 52;
      ctx.beginPath();
      ctx.moveTo(0, -102 * s);
      ctx.lineTo(side * spread * ws, (-136 + i * 10) * s);
      ctx.lineTo(side * (spread + 18) * ws, (-104 + i * 14 + Math.sin(t * 2 + i) * 6) * s);
      ctx.stroke();
    }
  }

  // --- Legs ---
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = outline;
  // Back leg
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.roundRect((-18 - stride * 0.5) * ws, -52 * s, 18 * ws, 50 * s, 7 * s);
  ctx.fill();
  ctx.stroke();
  // Front leg (extends on kicks)
  ctx.save();
  ctx.translate(4 * ws, -48 * s);
  if (legKick > 0) {
    ctx.rotate(-1.35);
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.roundRect(-8 * ws, 0, 18 * ws, (52 + legKick) * s, 7 * s);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.roundRect((2 + stride * 0.5) * ws, -4 * s, 18 * ws, 50 * s, 7 * s);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // --- Torso with 2.5D cel-shading highlight ---
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-24 * ws, -114 * s, 48 * ws, 68 * s, 12 * s);
  ctx.fill();
  ctx.stroke();

  // Cel highlight strip on chest
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(-16 * ws, -108 * s, 14 * ws, 54 * s);

  // Vance tie / Greko yellow crop stripe / Emblem
  if (f.def.id === 'vance') {
    ctx.fillStyle = '#e9e5dc';
    ctx.beginPath();
    ctx.moveTo(-7 * ws, -112 * s);
    ctx.lineTo(9 * ws, -112 * s);
    ctx.lineTo(3 * ws, -74 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#171416';
    ctx.fillRect(-2 * ws, -110 * s, 6 * ws, 36 * s);
  } else if (f.def.id === 'greko') {
    ctx.fillStyle = '#1a1718';
    ctx.fillRect(-14 * ws, -108 * s, 28 * ws, 42 * s);
    ctx.fillStyle = '#e9a23b';
    ctx.fillRect(-14 * ws, -96 * s, 28 * ws, 10 * s);
  } else if (v.emblem) {
    ctx.save();
    ctx.translate(4 * ws, -76 * s);
    ctx.scale(f.facing, 1);
    ctx.fillStyle = accent;
    ctx.font = `900 ${Math.round(16 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(v.emblem, 0, 0);
    ctx.restore();
  }

  // Bowser shell spikes on back
  if (v.accessory === 'spikes') {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.ellipse(-26 * ws, -82 * s, 18 * ws, 34 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    for (let sp = -1; sp <= 1; sp++) {
      ctx.beginPath();
      ctx.moveTo(-36 * ws, (-82 + sp * 18) * s);
      ctx.lineTo(-54 * ws, (-82 + sp * 20) * s);
      ctx.lineTo(-34 * ws, (-72 + sp * 18) * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // --- Front Attacking Arm + Weapons ---
  ctx.save();
  ctx.translate(10 * ws, -100 * s);
  ctx.rotate(armFwdAngle);
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-7 * ws, -6 * s, (42 + armExtend) * ws, 16 * s, 7 * s);
  ctx.fill();
  ctx.stroke();
  // Fist / Glove
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc((38 + armExtend) * ws, 2 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Held Weapons / Props
  const handX = (42 + armExtend) * ws;
  if (v.accessory === 'sword') {
    ctx.fillStyle = '#ffd600';
    ctx.beginPath();
    ctx.moveTo(handX, -5 * s);
    ctx.lineTo(handX + 64 * s, -2 * s);
    ctx.lineTo(handX + 74 * s, 3 * s);
    ctx.lineTo(handX, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'bat') {
    ctx.fillStyle = '#d7a86e';
    ctx.beginPath();
    ctx.roundRect(handX - 4 * s, -5 * s, 54 * s, 12 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'mic') {
    ctx.fillStyle = '#37474f';
    ctx.fillRect(handX, -3 * s, 18 * s, 6 * s);
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath();
    ctx.arc(handX + 22 * s, 0, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'guitar') {
    ctx.fillStyle = '#c87f3a';
    ctx.fillRect(handX, -4 * s, 28 * s, 8 * s);
    ctx.beginPath();
    ctx.ellipse(handX + 38 * s, 0, 18 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.accessory === 'batons') {
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 10;
    ctx.fillRect(handX, -4 * s, 38 * s, 7 * s);
    ctx.shadowBlur = 0;
  } else if (v.accessory === 'lasso') {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.ellipse(handX + 26 * s, 0, 22 * s, 10 * s, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (v.accessory === 'hook') {
    // Foxy curved steel pirate hook!
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(handX + 16 * s, 0, 14 * s, -Math.PI * 0.75, Math.PI * 0.55);
    ctx.stroke();
  } else if (v.accessory === 'cupcake') {
    // Chica's Mr. Cupcake (Carl) with pink frosting & candle!
    ctx.fillStyle = '#92400e';
    ctx.fillRect(handX + 2 * s, 2 * s, 18 * s, 12 * s);
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(handX + 11 * s, 2 * s, 11 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(handX + 9 * s, -15 * s, 4 * s, 8 * s);
  }
  ctx.restore();

  // Buzz Lightyear space wings & Frozone ice skates trail
  if (v.accessory === 'spaceWings') {
    const spread = f.state === 'attack' || !f.grounded ? 1.35 : 0.85;
    ctx.save();
    ctx.fillStyle = '#f5f5f7';
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-18 * ws, -104 * s);
    ctx.lineTo(-74 * ws * spread, -124 * s);
    ctx.lineTo(-64 * ws * spread, -90 * s);
    ctx.lineTo(-18 * ws, -86 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(-62 * ws * spread, -114 * s, 18 * ws, 16 * s);
    ctx.restore();
  } else if (v.accessory === 'iceTrail' && (f.state === 'walkForward' || f.state === 'dash' || f.state === 'attack')) {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-12 * ws, 2 * s);
    ctx.lineTo(-82 * ws, 2 * s);
    ctx.lineTo(-42 * ws, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // --- Head & Iconic Silhouettes ---
  drawFighterHead(ctx, f, s, ws, skin, accent, outline, flash);

  // Active attack slash/energy arc VFX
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

function drawFighterHead(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  s: number,
  ws: number,
  skin: string,
  accent: string,
  outline: string,
  flash: boolean
): void {
  const v = f.def.visual;
  const hx = 2 * ws;
  const hy = -138 * s;
  const r = 23 * s;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3 * s;

  // Big voluminous red hair behind Greko's head
  if (v.headStyle === 'gecko') {
    ctx.fillStyle = flash ? '#ffffff' : v.hairColor;
    ctx.beginPath();
    ctx.arc(-8 * s, 4 * s, 32 * s, 0, Math.PI * 2);
    ctx.arc(-18 * s, 22 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(8 * s, -12 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rabbit ears for Bodoque
  if (v.headStyle === 'rabbit') {
    ctx.fillStyle = flash ? '#ffffff' : v.hairColor;
    ctx.beginPath();
    ctx.ellipse(-6 * s, -34 * s, 7 * s, 22 * s, -0.25, 0, Math.PI * 2);
    ctx.ellipse(8 * s, -34 * s, 7 * s, 22 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Fox ears for Vance
  if (v.headStyle === 'fox') {
    ctx.fillStyle = flash ? '#ffffff' : v.hairColor;
    for (const ex of [-14, 10]) {
      ctx.beginPath();
      ctx.moveTo((ex - 9) * s, -12 * s);
      ctx.lineTo(ex * s, -42 * s);
      ctx.lineTo((ex + 10) * s, -14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Cat ears for Gumball
  if (v.headStyle === 'cat') {
    ctx.fillStyle = skin;
    for (const ex of [-14, 12]) {
      ctx.beginPath();
      ctx.moveTo((ex - 8) * s, -12 * s);
      ctx.lineTo(ex * s, -32 * s);
      ctx.lineTo((ex + 8) * s, -12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Base head shape
  ctx.fillStyle =
    v.headStyle === 'bearHat'
      ? '#ffffff'
      : v.headStyle === 'doomMask'
        ? '#78909c'
        : v.headStyle === 'fox'
          ? (flash ? '#ffffff' : v.hairColor)
          : skin;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vance cream fox snout & spiky cheek tufts
  if (v.headStyle === 'fox') {
    ctx.fillStyle = '#efd8b7';
    ctx.beginPath();
    ctx.ellipse(8 * s, 8 * s, 16 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Black fox nose
    ctx.fillStyle = '#171416';
    ctx.beginPath();
    ctx.arc(22 * s, 6 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Finn face inside white bear hat
  if (v.headStyle === 'bearHat') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15 * s, -18 * s, 7 * s, 0, Math.PI * 2);
    ctx.arc(15 * s, -18 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(4 * s, 2 * s, 15 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spiky Saiyajin hair (turns golden in Super Saiyajin buff!)
  if (v.headStyle === 'spiky') {
    const hair =
      f.buffType === 'super' ? '#ffea00' : flash ? '#ffffff' : v.hairColor;
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-22 * s, -4 * s);
    ctx.lineTo(-34 * s, -22 * s);
    ctx.lineTo(-14 * s, -18 * s);
    ctx.lineTo(-18 * s, -42 * s);
    ctx.lineTo(0, -24 * s);
    ctx.lineTo(14 * s, -44 * s);
    ctx.lineTo(16 * s, -20 * s);
    ctx.lineTo(32 * s, -26 * s);
    ctx.lineTo(20 * s, -6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Hedgehog quills (Sonic / Shadow)
  if (v.headStyle === 'hedgehog') {
    const quill =
      f.buffType === 'super' ? '#ffea00' : flash ? '#ffffff' : v.primaryColor;
    ctx.fillStyle = quill;
    for (let q = 0; q < 3; q++) {
      ctx.beginPath();
      ctx.moveTo(-12 * s, (-14 + q * 12) * s);
      ctx.lineTo(-42 * s, (-20 + q * 15) * s);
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
      ctx.lineTo(-36 * s, -14 * s);
      ctx.stroke();
    }
  }

  // Mario Red Cap
  if (v.headStyle === 'cap') {
    ctx.fillStyle = v.primaryColor;
    ctx.beginPath();
    ctx.arc(0, -6 * s, 23 * s, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(0, -10 * s, 28 * s, 7 * s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8 * s, -16 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    // Mustache
    ctx.fillStyle = '#4e2710';
    ctx.fillRect(4 * s, 6 * s, 16 * s, 5 * s);
  }

  // Spider-Man big expressive white/gold eyes
  if (v.headStyle === 'mask' || v.headStyle === 'ironMask') {
    ctx.fillStyle = v.headStyle === 'ironMask' ? '#00e5ff' : '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.ellipse(8 * s, -3 * s, 9 * s, 6 * s, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'doomMask') {
    // Green hood & glowing eyes
    ctx.strokeStyle = '#1b5e20';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 25 * s, Math.PI * 0.7, Math.PI * 2.2);
    ctx.stroke();
    ctx.fillStyle = '#76ff03';
    ctx.fillRect(4 * s, -6 * s, 10 * s, 4 * s);
  } else if (v.headStyle === 'sunglasses') {
    // Hair + Cool Shades
    ctx.fillStyle = v.hairColor;
    ctx.beginPath();
    ctx.arc(0, -6 * s, 23 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, -8 * s, 22 * s, 9 * s);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5 * s;
    ctx.strokeRect(0, -8 * s, 22 * s, 9 * s);
  } else if (v.headStyle === 'squidMask') {
    // Black Squid Game mask with bold white triangle △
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
    // Expressive eyes + Woody cowboy hat
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9 * s, -3 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(11 * s, -3 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    // Cowboy hat brim & crown
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.ellipse(0, -16 * s, 36 * s, 8 * s, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-18 * s, -38 * s, 36 * s, 24 * s, 8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-18 * s, -22 * s, 36 * s, 5 * s);
  } else if (v.headStyle === 'spaceHelmet') {
    // Purple hood + eyes + translucent Buzz Lightyear glass dome
    ctx.fillStyle = '#6d28d9';
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.6, Math.PI * 2.15);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9 * s, -3 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1565c0';
    ctx.beginPath();
    ctx.arc(11 * s, -3 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(0, -2 * s, r + 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (v.headStyle === 'igorWig') {
    // Tyler, The Creator iconic blonde IGOR bowl-cut wig + dark sunglasses!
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
    // Incredibles hair + classic black domino mask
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
    // Frozone futuristic cyan visor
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
    // Freddy & Golden Freddy round bear ears + black top hat + glowing/hollow eyes
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-18 * s, -18 * s, 9 * s, 0, Math.PI * 2);
    ctx.arc(16 * s, -18 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Black Top Hat
    ctx.fillStyle = '#111111';
    ctx.fillRect(-15 * s, -24 * s, 30 * s, 5 * s);
    ctx.fillRect(-10 * s, -42 * s, 20 * s, 18 * s);
    // Snout
    ctx.fillStyle = v.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(12 * s, 7 * s, 12 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(18 * s, 3 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    // Eyes: Golden Freddy hollow black sockets with white pinpoint; Freddy glowing cyan
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(9 * s, -5 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.def.id === 'golden-freddy' ? '#ffffff' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, f.def.id === 'golden-freddy' ? 2.2 * s : 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'animatronicRabbit') {
    // Bonnie tall jointed purple rabbit ears + red/magenta eyes
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -52 * s, 10 * s, 34 * s, 4 * s);
    ctx.roundRect(4 * s, -52 * s, 10 * s, 34 * s, 4 * s);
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
    // Chica head feathers + orange beak + magenta eyes
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -22 * s);
    ctx.lineTo(0, -38 * s);
    ctx.lineTo(8 * s, -22 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(16 * s, 0);
    ctx.lineTo(34 * s, 6 * s);
    ctx.lineTo(16 * s, 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.headStyle === 'pirateFox') {
    // Foxy pointed fox ears + eyepatch + golden glowing eye
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-16 * s, -14 * s);
    ctx.lineTo(-10 * s, -40 * s);
    ctx.lineTo(0, -16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fox snout
    ctx.beginPath();
    ctx.ellipse(16 * s, 6 * s, 14 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Black pirate eyepatch strap + glowing yellow eye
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
    // Springtrap: one tall tattered ear, one broken half-ear + eerie pale eyes + stitched grimace
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.roundRect(-14 * s, -52 * s, 10 * s, 34 * s, 3 * s);
    ctx.roundRect(5 * s, -34 * s, 10 * s, 16 * s, 3 * s); // broken half ear!
    ctx.fill();
    ctx.stroke();
    // Grimace teeth
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(4 * s, 6 * s, 16 * s, 6 * s);
    // Hollow socket with pale metallic glowing pupil
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(10 * s, -5 * s, 6.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(11 * s, -5 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Expressive eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9 * s, -3 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(11 * s, -3 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Signature rectangular black glasses for Greko & Vance!
  if (v.secondaryAccessory === 'glasses') {
    ctx.strokeStyle = '#171416';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3 * s;
    ctx.fillRect(-1 * s, -9 * s, 22 * s, 11 * s);
    ctx.strokeRect(-1 * s, -9 * s, 22 * s, 11 * s);
  }

  ctx.restore();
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
  const hop = f.state === 'walkForward' || f.state === 'walkBackward'
    ? Math.abs(Math.sin(t * 2.8)) * 12
    : Math.sin(t * 1.1) * 4;
  const tilt =
    f.state === 'attack'
      ? 0.18
      : f.state === 'hitstun'
        ? -0.28
        : f.state === 'dash'
          ? 0.24
          : 0;
  const crouchDrop = f.state === 'crouch' ? 22 : 0;

  ctx.save();
  ctx.translate(0, (crouchDrop - hop) * s);
  ctx.rotate(tilt);

  const bodyColor = flash ? f.flashColor : v.primaryColor; // #d97757 terracotta
  const shadeColor = flash ? f.flashColor : v.secondaryColor;
  const outline = v.outlineColor;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.5 * s;

  // 4 iconic Clawd pixel legs (animated stride!)
  const legOffsets = [-30, -12, 12, 30];
  for (let i = 0; i < legOffsets.length; i++) {
    const swing =
      f.state === 'walkForward' || f.state === 'walkBackward'
        ? Math.sin(t * 3 + i * 1.5) * 9
        : 0;
    ctx.fillStyle = shadeColor;
    ctx.fillRect((legOffsets[i] - 5) * ws, (-32 + swing) * s, 11 * ws, 32 * s);
    ctx.strokeRect((legOffsets[i] - 5) * ws, (-32 + swing) * s, 11 * ws, 32 * s);
  }

  // Iconic blocky Clawd terracotta body
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-44 * ws, -112 * s, 88 * ws, 80 * s);
  ctx.strokeRect(-44 * ws, -112 * s, 88 * ws, 80 * s);

  // Classic left/right pixel side arms (front arm extends on attack!)
  const armPush = f.state === 'attack' ? 26 : 0;
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-58 * ws, -86 * s, 16 * ws, 24 * s);
  ctx.strokeRect(-58 * ws, -86 * s, 16 * ws, 24 * s);

  ctx.fillRect(42 * ws, -86 * s, (18 + armPush) * ws, 24 * s);
  ctx.strokeRect(42 * ws, -86 * s, (18 + armPush) * ws, 24 * s);

  // Pixel cel-highlight top strip
  ctx.fillStyle = 'rgba(255, 245, 230, 0.2)';
  ctx.fillRect(-40 * ws, -108 * s, 80 * ws, 14 * s);

  // Iconic Clawd dark rectangular eyes
  ctx.fillStyle = '#181412';
  ctx.fillRect(-16 * ws, -86 * s, 11 * ws, 22 * s);
  ctx.fillRect(14 * ws, -86 * s, 11 * ws, 22 * s);

  // Glowing ✳ Claude Spark above head when attacking or meter >= 50
  if (f.state === 'attack' || f.meter >= 50) {
    ctx.save();
    ctx.translate(0, -134 * s);
    ctx.rotate(t * 0.9);
    ctx.fillStyle = '#fef3c7';
    ctx.font = `900 ${Math.round(28 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✳', 0, 10 * s);
    ctx.restore();
  }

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
  const bounce = f.grounded ? Math.sin(t * 3) * 2 : 0;
  const tilt =
    f.state === 'attack' ? -0.14 : f.state === 'hitstun' ? 0.2 : 0;

  ctx.save();
  ctx.translate(0, (-34 + bounce) * s);
  ctx.rotate(tilt);

  // Nitro exhaust flame during dash / attack
  if (f.state === 'dash' || f.state === 'attack') {
    ctx.fillStyle = '#ffea00';
    ctx.beginPath();
    ctx.moveTo(-64 * ws, 6 * s);
    ctx.lineTo((-105 - Math.random() * 25) * ws, 0);
    ctx.lineTo(-64 * ws, -8 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Car chassis (Rayo McQueen #95)
  ctx.fillStyle = flash ? '#ffffff' : v.primaryColor;
  ctx.strokeStyle = v.outlineColor;
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(-62 * ws, 16 * s);
  ctx.lineTo(-64 * ws, -10 * s);
  ctx.lineTo(-34 * ws, -34 * s);
  ctx.lineTo(24 * ws, -34 * s);
  ctx.lineTo(66 * ws, -10 * s);
  ctx.lineTo(66 * ws, 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear Spoiler
  ctx.fillStyle = v.primaryColor;
  ctx.fillRect(-68 * ws, -38 * s, 18 * ws, 8 * s);
  ctx.strokeRect(-68 * ws, -38 * s, 18 * ws, 8 * s);

  // Windshield with expressive eyes!
  ctx.fillStyle = '#e3f2fd';
  ctx.beginPath();
  ctx.moveTo(-10 * ws, -30 * s);
  ctx.lineTo(22 * ws, -30 * s);
  ctx.lineTo(38 * ws, -12 * s);
  ctx.lineTo(-4 * ws, -12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1565c0';
  ctx.beginPath();
  ctx.arc(10 * ws, -21 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.arc(24 * ws, -21 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.fill();

  // Yellow lightning bolt & #95 decal
  ctx.save();
  ctx.translate(-8 * ws, 6 * s);
  ctx.scale(f.facing, 1);
  ctx.fillStyle = '#ffea00';
  ctx.font = `900 ${Math.round(22 * s)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('⚡95', 0, 0);
  ctx.restore();

  // Spinning wheels
  for (const wx of [-38, 38]) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(wx * ws, 18 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.arc(wx * ws, 18 * s, 8 * s, 0, Math.PI * 2);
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
  ctx.strokeStyle = f.def.visual.accentColor;
  ctx.fillStyle = `${f.def.visual.auraColor}55`;
  ctx.lineWidth = 5 * s;

  if (m.visualStyle === 'slash' || m.visualStyle === 'bat' || m.visualStyle === 'chalk') {
    ctx.beginPath();
    ctx.arc(30 * ws, -82 * s, 64 * s, -0.9, 0.9);
    ctx.stroke();
  } else if (m.visualStyle === 'psychic' || m.visualStyle === 'phoenix' || m.visualStyle === 'sound') {
    ctx.beginPath();
    ctx.arc(46 * ws, -82 * s, 44 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(24 * ws, -96 * s);
    ctx.lineTo(95 * ws, -82 * s);
    ctx.lineTo(24 * ws, -68 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileRuntime[],
  width: number,
  height: number,
  engine: CombatEngine
): void {
  const cam = engine.camera;
  for (const p of projectiles) {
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
    if (p.isBeam) {
      const attacker = engine.fighters[p.ownerSlot];
      const beamLen = (p.beamWidth ?? 520) * cam.zoom;
      const beamH = p.radius * 2 * cam.zoom;
      const startX = attacker.facing === 1 ? pos.x : pos.x - beamLen;

      ctx.shadowColor = p.spec.color;
      ctx.shadowBlur = 24;
      ctx.fillStyle = p.spec.color;
      ctx.fillRect(startX, pos.y - beamH * 0.5, beamLen, beamH);
      ctx.fillStyle = p.spec.secondaryColor;
      ctx.fillRect(startX, pos.y - beamH * 0.24, beamLen, beamH * 0.48);
    } else {
      const r = p.radius * cam.zoom;
      ctx.translate(pos.x, pos.y);
      ctx.rotate(engine.frame * 0.22);
      ctx.shadowColor = p.spec.color;
      ctx.shadowBlur = 16;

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
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.spec.shape === 'spear' || p.spec.shape === 'lightning') {
        ctx.fillStyle = p.spec.color;
        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0);
        ctx.lineTo(-r, -r * 0.55);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r, r * 0.55);
        ctx.closePath();
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
        g.addColorStop(0, p.spec.secondaryColor);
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
