export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  secondaryColor?: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'spark' | 'ring' | 'circle' | 'triangle' | 'slash' | 'star' | 'smoke' | 'text';
  rotation: number;
  vRot: number;
  gravity: number;
  text?: string;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  scale: number;
}

export class ParticleSystem {
  public particles: Particle[] = [];
  public afterimages: Afterimage[] = [];
  public screenFlashAlpha = 0;
  public screenFlashColor = '#ffffff';

  public reset(): void {
    this.particles = [];
    this.afterimages = [];
    this.screenFlashAlpha = 0;
  }

  public flash(color: string, alpha = 0.55): void {
    this.screenFlashColor = color;
    this.screenFlashAlpha = Math.max(this.screenFlashAlpha, alpha);
  }

  public spawnHitSpark(
    x: number,
    y: number,
    color: string,
    heavy = false,
    blocked = false
  ): void {
    const count = heavy ? 20 : blocked ? 10 : 12;
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: heavy ? 24 : 14,
      color: blocked ? '#7fd3ff' : color,
      alpha: 0.95,
      life: heavy ? 16 : 11,
      maxLife: heavy ? 16 : 11,
      shape: 'ring',
      rotation: 0,
      vRot: 0,
      gravity: 0,
    });

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (heavy ? 7 : 4.5) + Math.random() * (heavy ? 11 : 6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (heavy ? 6 : 4) + Math.random() * 5,
        color: i % 3 === 0 ? '#ffffff' : blocked ? '#70c4ff' : color,
        alpha: 1,
        life: 12 + Math.floor(Math.random() * 10),
        maxLife: 22,
        shape: blocked ? 'circle' : 'spark',
        rotation: ang,
        vRot: 0,
        gravity: 0.12,
      });
    }
  }

  public spawnParryBurst(x: number, y: number): void {
    this.flash('#63e6ff', 0.42);
    for (let r = 0; r < 2; r++) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 18 + r * 16,
        color: r === 0 ? '#ffffff' : '#00e5ff',
        alpha: 1,
        life: 18 + r * 5,
        maxLife: 23,
        shape: 'ring',
        rotation: 0,
        vRot: 0,
        gravity: 0,
      });
    }
    for (let i = 0; i < 22; i++) {
      const ang = (Math.PI * 2 * i) / 22;
      const spd = 6 + Math.random() * 10;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 4,
        color: i % 2 === 0 ? '#ffe66d' : '#00f5ff',
        alpha: 1,
        life: 18 + Math.floor(Math.random() * 8),
        maxLife: 26,
        shape: 'star',
        rotation: ang,
        vRot: 0.25,
        gravity: 0,
      });
    }
  }

  public spawnWallBounce(x: number, y: number): void {
    this.flash('#ffae42', 0.28);
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 28,
      color: '#ff9500',
      alpha: 0.95,
      life: 18,
      maxLife: 18,
      shape: 'ring',
      rotation: 0,
      vRot: 0,
      gravity: 0,
    });
    for (let i = 0; i < 16; i++) {
      const dir = x < 0 ? 1 : -1;
      this.particles.push({
        x,
        y: y + (Math.random() - 0.5) * 60,
        vx: dir * (4 + Math.random() * 9),
        vy: (Math.random() - 0.3) * 8,
        size: 5 + Math.random() * 6,
        color: i % 2 === 0 ? '#ffcc55' : '#ffffff',
        alpha: 1,
        life: 18 + Math.floor(Math.random() * 10),
        maxLife: 28,
        shape: 'spark',
        rotation: Math.random() * Math.PI,
        vRot: 0.15,
        gravity: 0.22,
      });
    }
  }

  public spawnDust(x: number, y: number, count = 6, color = 'rgba(220,210,195,0.7)'): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + Math.random() * 8,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1 + Math.random() * 2.8,
        size: 6 + Math.random() * 8,
        color,
        alpha: 0.72,
        life: 16 + Math.floor(Math.random() * 10),
        maxLife: 26,
        shape: 'smoke',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.1,
        gravity: -0.02,
      });
    }
  }

  public spawnAuraBurst(x: number, y: number, color: string, shape: 'spark' | 'triangle' | 'star' = 'spark'): void {
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      const spd = 3 + Math.random() * 8;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + 60 + (Math.random() - 0.5) * 60,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 2,
        size: 6 + Math.random() * 7,
        color,
        alpha: 0.95,
        life: 20 + Math.floor(Math.random() * 14),
        maxLife: 34,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        gravity: -0.05,
      });
    }
  }

  public spawnDamageNumber(x: number, y: number, text: string, color: string): void {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y + 115,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 3.1,
      size: 20,
      color,
      alpha: 1,
      life: 32,
      maxLife: 32,
      shape: 'text',
      rotation: 0,
      vRot: 0,
      gravity: -0.04,
      text,
    });
  }

  public spawnAfterimage(x: number, y: number, facing: 1 | -1, color: string, scale = 1): void {
    this.afterimages.push({
      x,
      y,
      facing,
      color,
      alpha: 0.55,
      life: 11,
      maxLife: 11,
      scale,
    });
  }

  public update(): void {
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - 0.045);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx;
      p.y += p.vy;
      p.vy -= p.gravity;
      p.rotation += p.vRot;
      if (p.shape === 'ring') {
        p.size += 5.5;
      } else if (p.shape === 'smoke') {
        p.size += 0.45;
      }
      p.alpha = p.life / p.maxLife;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life--;
      if (a.life <= 0) {
        this.afterimages.splice(i, 1);
        continue;
      }
      a.alpha = (a.life / a.maxLife) * 0.5;
    }
  }
}
