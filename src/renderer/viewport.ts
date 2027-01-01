import type { CombatEngine } from '../engine/combat';

export interface ViewportTransform {
  width: number;
  height: number;
  isPortrait: boolean;
  isCompact: boolean;
  groundScreenY: number;
  worldScale: number;
}

/**
 * Computes responsive 2.5D projection parameters tailored for desktop,
 * iPhone landscape (~844x390), and iPhone portrait (~390x844) with touch pad space.
 */
export function computeViewportTransform(
  width: number,
  height: number,
  camZoom: number,
  touchControlsActive: boolean
): ViewportTransform {
  const isPortrait = height > width * 1.05;
  const isCompact = width < 860 || height < 500;

  let baseScale: number;
  let groundScreenY: number;

  if (isPortrait) {
    // Portrait iPhone: place the 2.5D arena cleanly in the upper 60%
    // so the lower arcade touch deck NEVER covers the fighters' feet!
    baseScale = Math.max(0.46, Math.min(0.76, width / 610));
    groundScreenY = touchControlsActive ? height * 0.56 : height * 0.72;
  } else if (height < 500) {
    // Landscape iPhone (~844x390): wide cinematic framing with full fighter visibility
    baseScale = Math.max(0.56, Math.min(0.84, Math.min(width / 1040, height / 490)));
    groundScreenY = height * 0.83;
  } else {
    // Desktop / iPad
    baseScale = Math.max(0.78, Math.min(1.18, Math.min(width / 1180, height / 660)));
    groundScreenY = height * 0.8;
  }

  return {
    width,
    height,
    isPortrait,
    isCompact,
    groundScreenY,
    worldScale: baseScale * camZoom,
  };
}

export function projectWorld(
  worldX: number,
  worldY: number,
  vp: ViewportTransform,
  engine: CombatEngine
): { x: number; y: number } {
  const cam = engine.camera;
  const x = vp.width * 0.5 + (worldX - cam.x) * vp.worldScale + cam.shakeX;
  const y =
    vp.groundScreenY -
    (worldY - (cam.y - 95) * 0.45) * vp.worldScale +
    cam.shakeY;
  return { x, y };
}
