export class FightingCamera {
  public x = 0;
  public y = 95;
  public zoom = 1.0;
  public targetX = 0;
  public targetY = 95;
  public targetZoom = 1.0;
  public shakeMagnitude = 0;
  public shakeX = 0;
  public shakeY = 0;
  public enabledShake = true;

  public reset(): void {
    this.x = 0;
    this.y = 95;
    this.zoom = 1.0;
    this.targetX = 0;
    this.targetY = 95;
    this.targetZoom = 1.0;
    this.shakeMagnitude = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  public addShake(amount: number): void {
    if (!this.enabledShake) return;
    this.shakeMagnitude = Math.min(28, Math.max(this.shakeMagnitude, amount));
  }

  public focusCinematic(x: number, y: number, zoom: number): void {
    this.targetX = x;
    this.targetY = y;
    this.targetZoom = zoom;
  }

  public update(
    p1x: number,
    p1y: number,
    p2x: number,
    p2y: number,
    cinematicActive: boolean
  ): void {
    if (!cinematicActive) {
      const midX = (p1x + p2x) * 0.5;
      const maxY = Math.max(p1y, p2y);
      const dist = Math.abs(p1x - p2x);

      // Zoom out smoothly as fighters separate so both always stay framed on iPhone & desktop
      const desiredZoom = Math.max(0.72, Math.min(1.18, 1.28 - dist / 1150));
      const clampRange = 390 / desiredZoom;
      this.targetX = Math.max(-clampRange, Math.min(clampRange, midX));
      this.targetY = 95 + Math.min(95, maxY * 0.44);
      this.targetZoom = desiredZoom;
    }

    const lerp = cinematicActive ? 0.18 : 0.12;
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;

    if (this.shakeMagnitude > 0.25) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
      this.shakeMagnitude *= 0.82;
    } else {
      this.shakeMagnitude = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
