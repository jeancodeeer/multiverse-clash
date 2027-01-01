import type { CombatEngine } from '../../engine/combat';
import { STAGE_LEFT, STAGE_RIGHT } from '../../engine/constants';
import type { StageDefinition } from '../../types/combat';

export function renderStage25D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: CombatEngine
): void {
  const stage = engine.stage;
  const cam = engine.camera;
  const t = engine.frame * 0.016;

  // Dynamic tension lighting when any fighter is under 30% HP or final round
  const lowHp =
    engine.fighters[0].health / engine.fighters[0].def.stats.maxHealth < 0.3 ||
    engine.fighters[1].health / engine.fighters[1].def.stats.maxHealth < 0.3;
  const intensity = lowHp ? 1.0 : 0.0;

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  skyGrad.addColorStop(0, stage.skyTop);
  skyGrad.addColorStop(0.75, stage.skyBottom);
  skyGrad.addColorStop(1, stage.horizonColor);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle intense pulse overlay in clutch moments
  if (intensity > 0) {
    const pulse = 0.08 + Math.sin(t * 6) * 0.04;
    ctx.fillStyle = `rgba(255, 50, 40, ${pulse})`;
    ctx.fillRect(0, 0, width, height);
  }

  const horizonY = height * 0.62 - (cam.y - 95) * 0.25 + cam.shakeY * 0.3;
  const pxFar = -cam.x * 0.14 + cam.shakeX * 0.25;
  const pxMid = -cam.x * 0.32 + cam.shakeX * 0.45;

  // 2. Stage-specific parallax 2.5D landmarks
  ctx.save();
  drawStageBackdrop(ctx, stage, width, height, horizonY, pxFar, pxMid, t, engine);
  ctx.restore();

  // 3. Animated crowd if enabled
  if (stage.crowdEnabled) {
    drawAnimatedCrowd(ctx, width, horizonY, pxMid, t, stage.accentColor, engine);
  }

  // 4. 2.5D Perspective Floor with vanishing point grid
  drawPerspectiveFloor(ctx, width, height, horizonY, stage, cam.x, cam.zoom, t, engine);

  // 5. Ambient floating particles (spores, coins, triangles, rings, neon)
  drawAmbientParticles(ctx, width, height, stage, t);
}

function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  stage: StageDefinition,
  w: number,
  h: number,
  horizonY: number,
  pxFar: number,
  pxMid: number,
  t: number,
  engine: CombatEngine
): void {
  const cx = w * 0.5;
  switch (stage.themeType) {
    case 'notakuna': {
      // Giant technical triangle Δ blueprint watermark
      ctx.save();
      ctx.translate(cx + pxFar, horizonY - 120);
      ctx.strokeStyle = 'rgba(219, 168, 114, 0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -170);
      ctx.lineTo(185, 110);
      ctx.lineTo(-185, 110);
      ctx.closePath();
      ctx.stroke();

      // Inner glowing Δ
      ctx.strokeStyle = 'rgba(233, 162, 59, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -110);
      ctx.lineTo(115, 72);
      ctx.lineTo(-115, 72);
      ctx.closePath();
      ctx.stroke();

      // Technical blueprint grid
      ctx.strokeStyle = 'rgba(219, 168, 114, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = -520; gx <= 520; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, -220);
        ctx.lineTo(gx, 140);
        ctx.stroke();
      }
      ctx.restore();

      // Floating chalkboard panels with equations
      ctx.save();
      ctx.translate(cx + pxMid, horizonY - 105);
      const boards = [-310, 310];
      for (const bx of boards) {
        ctx.fillStyle = '#21170f';
        ctx.strokeStyle = '#dba872';
        ctx.lineWidth = 3;
        ctx.fillRect(bx - 105, -75, 210, 125);
        ctx.strokeRect(bx - 105, -75, 210, 125);
        ctx.fillStyle = '#f4eadd';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('Δ = CAMBIO', bx - 78, -40);
        ctx.fillStyle = '#e9a23b';
        ctx.font = '13px monospace';
        ctx.fillText('NOTAKUNA · CERO INVENTOS', bx - 90, -12);
        ctx.fillStyle = '#d2c0ab';
        ctx.fillText('p. 42 · Greko & Vance', bx - 84, 18);
      }
      ctx.restore();
      break;
    }
    case 'avengers': {
      // Manhattan skyline
      ctx.fillStyle = '#0e1a36';
      for (let i = -8; i <= 8; i++) {
        const bx = cx + pxFar + i * 95;
        const bh = 110 + ((Math.abs(i * 47) % 140));
        ctx.fillRect(bx - 36, horizonY - bh, 72, bh);
        // Lit windows
        ctx.fillStyle = 'rgba(130, 220, 255, 0.25)';
        for (let wy = horizonY - bh + 12; wy < horizonY - 14; wy += 16) {
          ctx.fillRect(bx - 26, wy, 52, 4);
        }
        ctx.fillStyle = '#0e1a36';
      }
      // Iconic Avengers Tower in center
      const tx = cx + pxMid * 0.65;
      ctx.fillStyle = '#1d2d50';
      ctx.beginPath();
      ctx.moveTo(tx - 62, horizonY);
      ctx.lineTo(tx - 48, horizonY - 260);
      ctx.lineTo(tx + 42, horizonY - 280);
      ctx.lineTo(tx + 68, horizonY);
      ctx.closePath();
      ctx.fill();
      // Glowing Avengers "A"
      ctx.fillStyle = '#00e5ff';
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 18;
      ctx.font = '900 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A', tx, horizonY - 175);
      ctx.shadowBlur = 0;

      // Flying Quinjet silhouette
      const qx = ((t * 95) % (w + 240)) - 120;
      ctx.fillStyle = '#90caf9';
      ctx.beginPath();
      ctx.moveTo(qx, 105);
      ctx.lineTo(qx - 28, 118);
      ctx.lineTo(qx + 18, 116);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'latveria': {
      // Storm clouds + occasional lightning
      if (Math.sin(t * 3.1) > 0.94) {
        ctx.fillStyle = 'rgba(160, 255, 190, 0.22)';
        ctx.fillRect(0, 0, w, horizonY);
      }
      // Gothic castle towers
      const lx = cx + pxFar;
      ctx.fillStyle = '#101b16';
      const towers = [-280, -140, 0, 140, 280];
      for (const off of towers) {
        const th = off === 0 ? 250 : 175;
        ctx.fillRect(lx + off - 34, horizonY - th, 68, th);
        ctx.beginPath();
        ctx.moveTo(lx + off - 42, horizonY - th);
        ctx.lineTo(lx + off, horizonY - th - 58);
        ctx.lineTo(lx + off + 42, horizonY - th);
        ctx.fill();
        // Green arcane window
        ctx.fillStyle = '#76ff03';
        ctx.fillRect(lx + off - 6, horizonY - th + 28, 12, 34);
        ctx.fillStyle = '#101b16';
      }
      break;
    }
    case 'grovestreet': {
      // San Andreas glowing orange sun
      ctx.fillStyle = '#ffca28';
      ctx.beginPath();
      ctx.arc(cx + pxFar * 0.4, horizonY - 150, 62, 0, Math.PI * 2);
      ctx.fill();

      // Grove Street cul-de-sac houses
      const gx = cx + pxMid;
      const houses = [-320, -120, 120, 320];
      for (const hx of houses) {
        ctx.fillStyle = '#3e2723';
        ctx.fillRect(gx + hx - 70, horizonY - 82, 140, 82);
        ctx.fillStyle = '#4e342e';
        ctx.beginPath();
        ctx.moveTo(gx + hx - 82, horizonY - 82);
        ctx.lineTo(gx + hx, horizonY - 122);
        ctx.lineTo(gx + hx + 82, horizonY - 82);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(gx + hx - 42, horizonY - 54, 24, 22);
        ctx.fillRect(gx + hx + 18, horizonY - 54, 24, 22);
      }

      // Palm trees silhouettes
      const palms = [-420, -210, 0, 210, 420];
      for (const px of palms) {
        const tx = gx + px;
        ctx.strokeStyle = '#1b1414';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(tx, horizonY);
        ctx.quadraticCurveTo(tx + 12, horizonY - 110, tx + 4, horizonY - 210);
        ctx.stroke();
        // Fronds
        ctx.strokeStyle = '#1b3a1b';
        ctx.lineWidth = 6;
        for (let a = 0; a < 6; a++) {
          const ang = -Math.PI + (a * Math.PI) / 5 + Math.sin(t * 1.4 + px) * 0.05;
          ctx.beginPath();
          ctx.moveTo(tx + 4, horizonY - 210);
          ctx.lineTo(tx + 4 + Math.cos(ang) * 56, horizonY - 210 + Math.sin(ang) * 32 + 18);
          ctx.stroke();
        }
      }

      // Bouncing green Grove Street Lowrider!
      const bounce = Math.abs(Math.sin(t * 5.2)) * 12;
      const carX = gx + 15;
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(carX - 66, horizonY - 40 - bounce, 132, 26);
      ctx.fillStyle = '#1b5e20';
      ctx.fillRect(carX - 40, horizonY - 58 - bounce, 80, 20);
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(carX - 40, horizonY - 12, 13, 0, Math.PI * 2);
      ctx.arc(carX + 40, horizonY - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'budokai': {
      // Distant stadium walls & iconic Tenkaichi Budokai temple archway
      const bx = cx + pxMid;
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(bx - 420, horizonY - 95, 840, 95);
      // Red/Gold Budokai archway
      ctx.fillStyle = '#c62828';
      ctx.fillRect(bx - 165, horizonY - 195, 28, 195);
      ctx.fillRect(bx + 137, horizonY - 195, 28, 195);
      ctx.fillStyle = '#d32f2f';
      ctx.fillRect(bx - 210, horizonY - 215, 420, 34);
      ctx.fillStyle = '#ffd600';
      ctx.font = '900 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('天 下 一 武 道 会', bx, horizonY - 190);
      break;
    }
    case 'namek': {
      // Three suns of Namek
      ctx.fillStyle = '#e0f7fa';
      ctx.beginPath();
      ctx.arc(cx - 240 + pxFar * 0.4, 110, 34, 0, Math.PI * 2);
      ctx.arc(cx + 180 + pxFar * 0.4, 85, 46, 0, Math.PI * 2);
      ctx.arc(cx + 280 + pxFar * 0.4, 135, 22, 0, Math.PI * 2);
      ctx.fill();
      // Namekian islands & Ajisa trees
      const nx = cx + pxMid;
      for (const ix of [-340, -110, 140, 350]) {
        ctx.fillStyle = '#1b5e20';
        ctx.beginPath();
        ctx.arc(nx + ix, horizonY, 90, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#4e342e';
        ctx.fillRect(nx + ix - 6, horizonY - 135, 12, 65);
        ctx.fillStyle = '#26a69a';
        ctx.beginPath();
        ctx.arc(nx + ix, horizonY - 145, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mushroom': {
      // Smiling Mario hills & clouds
      const mx = cx + pxFar;
      for (const hx of [-360, -140, 150, 380]) {
        ctx.fillStyle = '#43a047';
        ctx.beginPath();
        ctx.ellipse(mx + hx, horizonY + 10, 110, 150, 0, Math.PI, 0);
        ctx.fill();
      }
      // Peach's Castle center
      const pcx = cx + pxMid * 0.7;
      ctx.fillStyle = '#fff3e0';
      ctx.fillRect(pcx - 75, horizonY - 140, 150, 140);
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.moveTo(pcx - 50, horizonY - 140);
      ctx.lineTo(pcx, horizonY - 235);
      ctx.lineTo(pcx + 50, horizonY - 140);
      ctx.fill();
      // Floating ? blocks
      const bob = Math.sin(t * 4) * 5;
      for (const qx of [-210, 0, 210]) {
        const bx = cx + pxMid + qx;
        ctx.fillStyle = '#ffb300';
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 3;
        ctx.fillRect(bx - 22, horizonY - 150 + bob, 44, 44);
        ctx.strokeRect(bx - 22, horizonY - 150 + bob, 44, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', bx, horizonY - 118 + bob);
      }
      // Green Warp Pipes
      for (const wx of [-330, 330]) {
        const px = cx + pxMid + wx;
        ctx.fillStyle = '#2e7d32';
        ctx.fillRect(px - 28, horizonY - 76, 56, 76);
        ctx.fillStyle = '#43a047';
        ctx.fillRect(px - 36, horizonY - 94, 72, 22);
      }
      break;
    }
    case 'greenhill': {
      // Iconic Green Hill checkered loop-de-loop
      const gx = cx + pxMid;
      ctx.strokeStyle = '#8d5524';
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.arc(gx, horizonY - 120, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#2ecc71';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(gx, horizonY - 120, 122, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
      // Spinning golden rings
      for (let i = -2; i <= 2; i++) {
        const rx = gx + i * 110;
        const ry = horizonY - 90 + Math.sin(t * 4 + i) * 10;
        const rw = Math.max(4, Math.abs(Math.cos(t * 5 + i)) * 16);
        ctx.strokeStyle = '#ffd600';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rw, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'upsidedown': {
      // Mind Flayer giant shadow in crimson lightning sky
      const ux = cx + pxFar * 0.5;
      const flash = Math.sin(t * 4.7) > 0.88 ? 0.9 : 0.35;
      ctx.strokeStyle = `rgba(255, 23, 68, ${flash})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ux - 140, 40);
      ctx.lineTo(ux - 95, 130);
      ctx.lineTo(ux - 125, 210);
      ctx.stroke();
      // Shadow spider silhouette
      ctx.fillStyle = 'rgba(12, 6, 16, 0.85)';
      ctx.beginPath();
      ctx.ellipse(ux, horizonY - 180, 75, 45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 6, 16, 0.85)';
      ctx.lineWidth = 14;
      for (let leg = -3; leg <= 3; leg++) {
        ctx.beginPath();
        ctx.moveTo(ux + leg * 18, horizonY - 170);
        ctx.quadraticCurveTo(
          ux + leg * 80,
          horizonY - 220,
          ux + leg * 115,
          horizonY
        );
        ctx.stroke();
      }
      break;
    }
    case 'elmore': {
      // Colorful Elmore school lockers
      const ex = cx + pxMid;
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(0, horizonY - 210, w, 210);
      for (let i = -7; i <= 7; i++) {
        const lx = ex + i * 74;
        ctx.fillStyle = i % 2 === 0 ? '#29b6f6' : '#ff7043';
        ctx.fillRect(lx - 32, horizonY - 155, 64, 155);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(lx - 32, horizonY - 155, 64, 155);
      }
      break;
    }
    case 'ooo': {
      // Giant Treehouse of Finn & Jake
      const ox = cx + pxMid;
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(ox - 46, horizonY - 210, 92, 210);
      ctx.fillStyle = '#43a047';
      ctx.beginPath();
      ctx.arc(ox, horizonY - 215, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ox - 80, horizonY - 175, 68, 0, Math.PI * 2);
      ctx.arc(ox + 80, horizonY - 175, 68, 0, Math.PI * 2);
      ctx.fill();
      // Rainbow Lady Rainicorn ribbon in sky
      const rainbow = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#2979ff', '#aa00ff'];
      for (let r = 0; r < rainbow.length; r++) {
        ctx.strokeStyle = rainbow[r];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 90 + r * 4);
        ctx.quadraticCurveTo(w * 0.5, 40 + Math.sin(t * 2) * 20 + r * 4, w, 100 + r * 4);
        ctx.stroke();
      }
      break;
    }
    case 'radiator': {
      // Red rock desert mesas
      const rx = cx + pxFar;
      ctx.fillStyle = '#8d2f1e';
      ctx.beginPath();
      ctx.moveTo(rx - 520, horizonY);
      ctx.lineTo(rx - 440, horizonY - 165);
      ctx.lineTo(rx - 220, horizonY - 165);
      ctx.lineTo(rx - 140, horizonY);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(rx + 120, horizonY);
      ctx.lineTo(rx + 210, horizonY - 190);
      ctx.lineTo(rx + 420, horizonY - 190);
      ctx.lineTo(rx + 500, horizonY);
      ctx.fill();
      // Glowing Neon Sign "COZY CONE · RUTA 66"
      const nx = cx + pxMid;
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff6d00';
      ctx.shadowBlur = 16;
      ctx.strokeRect(nx - 140, horizonY - 145, 280, 68);
      ctx.fillStyle = '#ffea00';
      ctx.font = '900 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RADIADOR SPRINGS · 66', nx, horizonY - 102);
      ctx.shadowBlur = 0;
      break;
    }
    case '31minutos': {
      // Iconic 31 Minutos News Studio!
      const sx = cx + pxMid;
      // Studio backdrop wall
      ctx.fillStyle = '#1f2b54';
      ctx.fillRect(0, horizonY - 240, w, 240);
      // Giant red/yellow 31 MINUTOS sign
      ctx.fillStyle = '#d50000';
      ctx.fillRect(sx - 180, horizonY - 215, 360, 82);
      ctx.strokeStyle = '#ffd600';
      ctx.lineWidth = 5;
      ctx.strokeRect(sx - 180, horizonY - 215, 360, 82);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('31 MINUTOS', sx, horizonY - 160);
      // Blinking "AL AIRE" red sign
      const onAir = Math.floor(t * 2.5) % 2 === 0;
      ctx.fillStyle = onAir ? '#ff1744' : '#5e1120';
      ctx.fillRect(sx + 220, horizonY - 205, 118, 38);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('● AL AIRE', sx + 279, horizonY - 179);
      // News desk in midground
      ctx.fillStyle = '#b71c1c';
      ctx.fillRect(sx - 150, horizonY - 68, 300, 68);
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(sx - 155, horizonY - 74, 310, 10);
      break;
    }
    case 'stadium': {
      // Concert laser beams & giant live jumbotron!
      const sx = cx + pxMid;
      for (let i = -3; i <= 3; i++) {
        const ang = Math.sin(t * 2.2 + i) * 0.45;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(224,64,251,0.32)' : 'rgba(0,229,255,0.32)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(sx + i * 160, horizonY - 20);
        ctx.lineTo(sx + i * 160 + Math.sin(ang) * 320, 0);
        ctx.stroke();
      }
      // Giant LED Jumbotron reacting to combo count!
      const maxCombo = Math.max(engine.fighters[0].comboCount, engine.fighters[1].comboCount);
      ctx.fillStyle = '#140b24';
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.fillRect(sx - 195, horizonY - 210, 390, 105);
      ctx.strokeRect(sx - 195, horizonY - 210, 390, 105);
      ctx.fillStyle = maxCombo >= 3 ? '#ffea00' : '#e040fb';
      ctx.font = '900 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        maxCombo >= 2 ? `¡COMBO x${maxCombo} EN VIVO!` : 'MULTIVERSE CLASH LIVE',
        sx,
        horizonY - 148
      );
      break;
    }
    case 'andysroom': {
      // Iconic blue cloud wallpaper
      ctx.fillStyle = '#ffffff';
      for (let i = -5; i <= 5; i++) {
        const clx = cx + pxFar + i * 145;
        const cly = 85 + (Math.abs(i) % 2) * 65;
        ctx.beginPath();
        ctx.arc(clx, cly, 22, 0, Math.PI * 2);
        ctx.arc(clx + 20, cly - 8, 26, 0, Math.PI * 2);
        ctx.arc(clx + 42, cly, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      // Giant wooden ABC blocks + Luxo ball
      const ax = cx + pxMid;
      const blocks = [
        { x: -270, c: '#ef4444', l: 'A' },
        { x: -185, c: '#3b82f6', l: 'B' },
        { x: 220, c: '#22c55e', l: 'C' },
      ];
      for (const b of blocks) {
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = b.c;
        ctx.lineWidth = 6;
        ctx.fillRect(ax + b.x - 36, horizonY - 72, 72, 72);
        ctx.strokeRect(ax + b.x - 36, horizonY - 72, 72, 72);
        ctx.fillStyle = b.c;
        ctx.font = '900 40px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.l, ax + b.x, horizonY - 22);
      }
      // Luxo yellow ball with blue stripe & red star
      const bx = ax + 335;
      const bounce = Math.abs(Math.sin(t * 2.6)) * 18;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(bx, horizonY - 38 - bounce, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(bx - 35, horizonY - 46 - bounce, 70, 14);
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 26px sans-serif';
      ctx.fillText('★', bx, horizonY - 30 - bounce);
      break;
    }
    case 'squidyard': {
      // Painted sky wall & giant Young-hee doll watching!
      const sx = cx + pxMid;
      const redLight = Math.sin(t * 1.4) > 0;
      // Giant tree silhouette
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx - 24, horizonY - 230, 48, 230);
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(sx, horizonY - 225, 85, 0, Math.PI * 2);
      ctx.fill();
      // Giant Young-hee doll in center
      ctx.fillStyle = '#f97316'; // orange dress
      ctx.beginPath();
      ctx.moveTo(sx - 44, horizonY);
      ctx.lineTo(sx - 24, horizonY - 125);
      ctx.lineTo(sx + 24, horizonY - 125);
      ctx.lineTo(sx + 44, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047'; // yellow shirt
      ctx.fillRect(sx - 24, horizonY - 155, 48, 34);
      ctx.fillStyle = '#fed7aa'; // head
      ctx.beginPath();
      ctx.arc(sx, horizonY - 182, 26, 0, Math.PI * 2);
      ctx.fill();
      // Glowing red/green scanning eyes
      ctx.fillStyle = redLight ? '#ff1744' : '#00e676';
      ctx.beginPath();
      ctx.arc(sx - 9, horizonY - 184, 5, 0, Math.PI * 2);
      ctx.arc(sx + 9, horizonY - 184, 5, 0, Math.PI * 2);
      ctx.fill();
      // Traffic light banner
      ctx.fillStyle = '#18181b';
      ctx.fillRect(sx + 170, horizonY - 210, 128, 42);
      ctx.fillStyle = redLight ? '#ff1744' : '#00e676';
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(redLight ? '● LUZ ROJA' : '● LUZ VERDE', sx + 234, horizonY - 184);
      break;
    }
    case 'nomanisan': {
      // Volcano silhouette & glowing lava veins
      const nx = cx + pxFar;
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(nx - 340, horizonY);
      ctx.lineTo(nx - 95, horizonY - 255);
      ctx.lineTo(nx + 95, horizonY - 255);
      ctx.lineTo(nx + 340, horizonY);
      ctx.closePath();
      ctx.fill();
      // Glowing lava flow
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(nx - 15, horizonY - 252);
      ctx.quadraticCurveTo(nx + 20, horizonY - 140, nx - 10, horizonY);
      ctx.stroke();
      // Omnidroid lurking in midground!
      const ox = cx + pxMid + Math.sin(t * 0.9) * 55;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(ox, horizonY - 90, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(ox, horizonY - 90, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
    case 'claudeterminal': {
      // Warm dark Anthropic/Claude Code terminal backdrop!
      const cxT = cx + pxMid;
      ctx.fillStyle = '#14110f';
      ctx.strokeStyle = '#d97757';
      ctx.lineWidth = 3;
      ctx.fillRect(cxT - 270, horizonY - 220, 540, 175);
      ctx.strokeRect(cxT - 270, horizonY - 220, 540, 175);

      // Terminal header dots
      ctx.fillStyle = '#d97757';
      ctx.beginPath();
      ctx.arc(cxT - 248, horizonY - 202, 5, 0, Math.PI * 2);
      ctx.arc(cxT - 230, horizonY - 202, 5, 0, Math.PI * 2);
      ctx.arc(cxT - 212, horizonY - 202, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5e6d3';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('✳ claude-code — multiverse-clash (1M context)', cxT - 190, horizonY - 197);
      ctx.fillStyle = '#d97757';
      ctx.fillText('> Thinking... analyzing opponent frame data', cxT - 248, horizonY - 160);
      ctx.fillStyle = '#86efac';
      ctx.fillText('✓ 37 fighters loaded · 0 errors · 60 FPS locked', cxT - 248, horizonY - 130);
      ctx.fillStyle = '#fde68a';
      const blink = Math.floor(t * 3) % 2 === 0 ? '█' : ' ';
      ctx.fillText(`> ready for combo execution ${blink}`, cxT - 248, horizonY - 98);
      break;
    }
    case 'fnafoffice': {
      // Iconic FNAF 1 Security Office with doors, CELEBRATE! poster, CRT monitors & battery HUD!
      const fx = cx + pxMid;
      // Dark tiled back wall
      ctx.fillStyle = '#181820';
      ctx.fillRect(0, horizonY - 240, w, 240);
      // Red/white checkered trim stripe
      for (let i = -14; i <= 14; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#e5e7eb';
        ctx.fillRect(fx + i * 32, horizonY - 120, 32, 12);
        ctx.fillStyle = i % 2 === 0 ? '#e5e7eb' : '#111116';
        ctx.fillRect(fx + i * 32, horizonY - 108, 32, 12);
      }
      // Left & Right Security Blast Doors with glowing red/green buttons
      for (const side of [-1, 1]) {
        const dx = fx + side * 310;
        ctx.fillStyle = '#09090d';
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 6;
        ctx.fillRect(dx - 55, horizonY - 210, 110, 210);
        ctx.strokeRect(dx - 55, horizonY - 210, 110, 210);
        // Red DOOR button & White LIGHT button
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(dx - side * 72, horizonY - 130, 16, 18);
        ctx.fillStyle = Math.sin(t * 4 + side) > 0.2 ? '#fef08a' : '#52525b';
        ctx.fillRect(dx - side * 72, horizonY - 106, 16, 18);
      }
      // Iconic CELEBRATE! Poster in center
      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.fillRect(fx - 76, horizonY - 220, 152, 102);
      ctx.strokeRect(fx - 76, horizonY - 220, 152, 102);
      ctx.fillStyle = '#facc15';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CELEBRATE!', fx, horizonY - 196);
      // 3 miniature bear/bunny/chicken silhouettes on poster
      ctx.fillStyle = '#7c4a21';
      ctx.beginPath();
      ctx.arc(fx, horizonY - 156, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(fx - 40, horizonY - 150, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(fx + 40, horizonY - 150, 14, 0, Math.PI * 2);
      ctx.fill();
      // Security Desk + Flickering CRT Monitors + Battery Status
      ctx.fillStyle = '#27272a';
      ctx.fillRect(fx - 135, horizonY - 56, 270, 56);
      for (const mx of [-80, 0, 80]) {
        ctx.fillStyle = Math.floor(t * 6 + mx) % 5 === 0 ? '#3f3f46' : '#0f172a';
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 2;
        ctx.fillRect(fx + mx - 24, horizonY - 94, 48, 34);
        ctx.strokeRect(fx + mx - 24, horizonY - 94, 48, 34);
      }
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('12:00 AM · POWER: 14%', fx, horizonY - 24);
      break;
    }
  }
}

function drawAnimatedCrowd(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  pxMid: number,
  t: number,
  accent: string,
  engine: CombatEngine
): void {
  const hype =
    Math.max(engine.fighters[0].comboCount, engine.fighters[1].comboCount) > 1
      ? 11
      : 4;
  ctx.fillStyle = 'rgba(15, 15, 22, 0.72)';
  for (let i = -18; i <= 18; i++) {
    const x = w * 0.5 + pxMid * 0.8 + i * 36;
    const hop = Math.abs(Math.sin(t * 6 + i * 0.9)) * hype;
    ctx.beginPath();
    ctx.arc(x, horizonY - 18 - hop, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 10, horizonY - 10 - hop, 20, 16);
    if (i % 5 === 0) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 8, horizonY - 30 - hop, 4, 14);
      ctx.fillStyle = 'rgba(15, 15, 22, 0.72)';
    }
  }
}

function drawPerspectiveFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  stage: StageDefinition,
  camX: number,
  zoom: number,
  t: number,
  engine: CombatEngine
): void {
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  floorGrad.addColorStop(0, stage.floorSecondary);
  floorGrad.addColorStop(0.35, stage.floorPrimary);
  floorGrad.addColorStop(1, '#09090d');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Horizon bright rim
  ctx.strokeStyle = stage.floorLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w, horizonY);
  ctx.stroke();

  // 2.5D Perspective depth lines radiating from center vanishing point
  const vanishX = w * 0.5 - camX * 0.15;
  ctx.strokeStyle = `${stage.floorLine}44`;
  ctx.lineWidth = 1.5;
  for (let gx = STAGE_LEFT - 200; gx <= STAGE_RIGHT + 200; gx += 110) {
    const bottomX = w * 0.5 + (gx - camX) * zoom * 1.15;
    const topX = vanishX + (bottomX - vanishX) * 0.38;
    ctx.beginPath();
    ctx.moveTo(topX, horizonY);
    ctx.lineTo(bottomX, h);
    ctx.stroke();
  }

  // Horizontal perspective depth bands
  for (let row = 1; row <= 5; row++) {
    const frac = (row * row) / 25;
    const ry = horizonY + frac * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
  }

  // Interactive Stage Hazard zone marker in center of arena!
  if (engine.rules.stageHazards) {
    const hzScreenX = w * 0.5 + (engine.hazard.x - camX) * zoom;
    const hzScreenY = h * 0.79;
    const ready = engine.hazard.cooldown <= 0;
    const pulse = 0.55 + Math.sin(t * 5) * 0.25;
    ctx.save();
    ctx.translate(hzScreenX, hzScreenY);
    ctx.strokeStyle = ready ? stage.accentColor : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = ready ? 3 : 1.5;
    ctx.globalAlpha = ready ? pulse : 0.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56 * zoom, 15 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (ready) {
      ctx.fillStyle = stage.accentColor;
      ctx.font = `bold ${Math.max(10, Math.round(11 * zoom))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ ${stage.hazardName.toUpperCase()} [E]`, 0, 26 * zoom);
    }
    ctx.restore();
  }
}

function drawAmbientParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stage: StageDefinition,
  t: number
): void {
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const seed = i * 137.5;
    const px = ((seed * 19 + t * (22 + (i % 5) * 9)) % (w + 60)) - 30;
    const py = ((seed * 11 + Math.sin(t + i) * 35 + t * (i % 2 === 0 ? 12 : -10)) % (h * 0.78) + h * 0.78) % (h * 0.78);
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = i % 2 === 0 ? stage.accentColor : stage.horizonColor;

    if (stage.ambientParticle === 'triangles') {
      ctx.beginPath();
      ctx.moveTo(px, py - 6);
      ctx.lineTo(px + 6, py + 5);
      ctx.lineTo(px - 6, py + 5);
      ctx.closePath();
      ctx.fill();
    } else if (stage.ambientParticle === 'rings' || stage.ambientParticle === 'coins') {
      ctx.strokeStyle = '#ffd600';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, 2.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
