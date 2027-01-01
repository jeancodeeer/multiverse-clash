import type { CombatEngine } from '../engine/combat';

export interface ViewportTransform {
  width: number;
  height: number;
  isPortrait: boolean;
  isLandscapeMobile: boolean;
  isCompact: boolean;
  groundScreenY: number;
  worldScale: number;
}

/**
 * Computes responsive 2.5D projection parameters tailored for desktop,
 * iPhone landscape (~844x390 / ~932x430), and iPhone portrait (~390x844).
 */
export function computeViewportTransform(
  width: number,
  height: number,
  camZoom: number,
  touchControlsActive: boolean
): ViewportTransform {
  const isPortrait = height > width * 1.05;
  const isLandscapeMobile = !isPortrait && height <= 540;
  const isCompact = isPortrait || isLandscapeMobile || width < 860;

  let baseScale: number;
  let groundScreenY: number;

  if (isPortrait) {
    // Portrait iPhone: place the 2.5D arena cleanly in the upper 60%
    // so the lower arcade touch deck NEVER covers the fighters' feet.
    baseScale = Math.max(0.46, Math.min(0.76, width / 610));
    groundScreenY = touchControlsActive ? height * 0.56 : height * 0.72;
  } else if (isLandscapeMobile) {
    // Landscape iPhone (~844x390, ~932x430): bold widescreen arcade perspective
    // with sleek top HUD and wide central combat stage between thumb pads.
    baseScale = Math.max(0.64, Math.min(0.88, Math.min(width / 960, height / 455)));
    groundScreenY = height * 0.875;
  } else {
    // Desktop / iPad
    baseScale = Math.max(0.78, Math.min(1.18, Math.min(width / 1180, height / 660)));
    groundScreenY = height * 0.8;
  }

  return {
    width,
    height,
    isPortrait,
    isLandscapeMobile,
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
