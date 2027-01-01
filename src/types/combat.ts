export type UniverseId =
  | 'marvel'
  | 'mario'
  | 'sonic'
  | 'gta'
  | 'dragonball'
  | 'cars'
  | 'strangerthings'
  | 'gumball'
  | 'adventuretime'
  | '31minutos'
  | 'culture'
  | 'notakuna'
  | 'toystory'
  | 'squidgame'
  | 'incredibles'
  | 'claude'
  | 'fnaf'
  | 'backrooms'
  | 'dc'
  | 'valve';

export type FighterArchetype =
  | 'rushdown'
  | 'zoner'
  | 'shoto'
  | 'grappler'
  | 'powerhouse'
  | 'trickster'
  | 'psychic';

export type MoveId =
  | 'light'
  | 'medium'
  | 'heavy'
  | 'crouchLight'
  | 'crouchMedium'
  | 'launcher'
  | 'airLight'
  | 'airMedium'
  | 'airHeavy'
  | 'throw'
  | 'specialNeutral'
  | 'specialForward'
  | 'specialDown'
  | 'specialAir'
  | 'ultimate';

export type MoveKind =
  | 'strike'
  | 'projectile'
  | 'beam'
  | 'commandGrab'
  | 'dash'
  | 'counter'
  | 'buff'
  | 'teleport'
  | 'reflector'
  | 'ultimate';

export type MoveVisualStyle =
  | 'punch'
  | 'kick'
  | 'slash'
  | 'psychic'
  | 'web'
  | 'ki'
  | 'fire'
  | 'electric'
  | 'sound'
  | 'toon'
  | 'vehicle'
  | 'chalk'
  | 'mic'
  | 'bat'
  | 'beam'
  | 'phoenix'
  | 'time';

export interface HitboxSpec {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export interface ProjectileSpec {
  speed: number;
  radius: number;
  color: string;
  secondaryColor: string;
  shape:
    | 'orb'
    | 'fireball'
    | 'web'
    | 'beam'
    | 'missile'
    | 'triangle'
    | 'note'
    | 'ring'
    | 'bat'
    | 'mic'
    | 'lightning'
    | 'spear'
    | 'star'
    | 'flash';
  pierce?: boolean;
  homing?: boolean;
  gravity?: number;
  duration?: number;
  multiHit?: number;
}

export interface MoveData {
  id: MoveId;
  name: string;
  description: string;
  kind: MoveKind;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  stunDamage: number;
  meterGain: number;
  meterCost: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  launchY: number;
  wallBounce?: boolean;
  groundBounce?: boolean;
  knockdown?: boolean;
  isLow?: boolean;
  isOverhead?: boolean;
  unblockable?: boolean;
  hitbox: HitboxSpec;
  moveVelocity?: { x: number; y: number };
  invulnFrames?: [number, number];
  armorFrames?: [number, number];
  cancelInto?: MoveId[];
  projectile?: ProjectileSpec;
  visualStyle: MoveVisualStyle;
  multiHits?: number;
  cinematicBanner?: string;
}

export interface FighterStats {
  maxHealth: number;
  walkSpeed: number;
  dashSpeed: number;
  jumpForce: number;
  gravity: number;
  weight: number;
  powerRating: number; // 1-10 for UI
  speedRating: number; // 1-10 for UI
  rangeRating: number; // 1-10 for UI
  defenseRating: number; // 1-10 for UI
  techniqueRating: number; // 1-10 for UI
}

export type FighterHeadStyle =
  | 'human'
  | 'spiky'
  | 'mask'
  | 'ironMask'
  | 'cap'
  | 'shellMonster'
  | 'hedgehog'
  | 'cat'
  | 'bearHat'
  | 'puppet'
  | 'rabbit'
  | 'sockHero'
  | 'fox'
  | 'gecko'
  | 'car'
  | 'doomMask'
  | 'sunglasses'
  | 'cowboyHat'
  | 'spaceHelmet'
  | 'squidMask'
  | 'igorWig'
  | 'heroMask'
  | 'visor'
  | 'clawd'
  | 'bearTopHat'
  | 'animatronicRabbit'
  | 'animatronicChicken'
  | 'pirateFox'
  | 'springtrap'
  | 'bacteria'
  | 'partygoer'
  | 'batmanCowl'
  | 'supermanCurl'
  | 'jokerHair'
  | 'gordonGlasses'
  | 'portalHair'
  | 'heavyBald'
  | 'motomamiHelmet';

export type FighterAccessory =
  | 'none'
  | 'phoenixWings'
  | 'cape'
  | 'ironArms'
  | 'spikes'
  | 'sword'
  | 'bat'
  | 'mic'
  | 'guitar'
  | 'foxTail'
  | 'geckoTail'
  | 'glasses'
  | 'shades'
  | 'spoilers'
  | 'batons'
  | 'auraRings'
  | 'spaceWings'
  | 'lasso'
  | 'iceTrail'
  | 'hook'
  | 'cupcake'
  | 'crowbar'
  | 'portalGun'
  | 'minigun'
  | 'fan'
  | 'balloon';

export interface FighterVisualConfig {
  bodyScale: number; // 0.82 - 1.25
  widthScale: number; // 0.85 - 1.35
  skinColor: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  hairColor: string;
  auraColor: string;
  outlineColor: string;
  headStyle: FighterHeadStyle;
  accessory: FighterAccessory;
  secondaryAccessory?: FighterAccessory;
  emblem: string; // Short glyph or number (e.g. "95", "Δ", "M", "🕷")
  portraitImageUrl?: string;
  spriteSet?: {
    idle: string;
    attack: string;
    guard?: string;
    crouch?: string;
  };
  isVehicle?: boolean;
  isClawd?: boolean;
}

export type AIPersonality = 'agresiva' | 'defensiva' | 'equilibrada' | 'competitiva';

export interface FighterAIProfile {
  preferredRange: number;
  personality: AIPersonality;
  projectileRate: number;
  antiAirRate: number;
  throwRate: number;
  aggression: number;
}

export interface FighterDefinition {
  id: string;
  name: string;
  shortName: string;
  title: string;
  universe: UniverseId;
  universeLabel: string;
  archetype: FighterArchetype;
  bio: string;
  stats: FighterStats;
  visual: FighterVisualConfig;
  moves: Record<MoveId, MoveData>;
  introLine: string;
  winQuote: string;
  rivalId: string;
  rivalBanter: string;
  arcadeIntro: string;
  arcadeEnding: string;
  aiProfile: FighterAIProfile;
}

export type FighterActionState =
  | 'idle'
  | 'walkForward'
  | 'walkBackward'
  | 'crouch'
  | 'jump'
  | 'dash'
  | 'backdash'
  | 'attack'
  | 'block'
  | 'parrySuccess'
  | 'hitstun'
  | 'knockdown'
  | 'wakeup'
  | 'stunned'
  | 'thrown'
  | 'intro'
  | 'victory'
  | 'defeat';

export interface FighterRuntime {
  slot: 0 | 1;
  def: FighterDefinition;
  x: number;
  y: number; // 0 is ground, positive is UP
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  health: number;
  recoverableHealth: number;
  meter: number; // 0 to 100
  stun: number; // 0 to 100
  guardGauge: number; // 0 to 100
  state: FighterActionState;
  stateFrame: number;
  currentMove: MoveData | null;
  moveHitIds: Set<number>;
  moveHitsLanded: number;
  hitstunFrames: number;
  blockstunFrames: number;
  invulnFrames: number;
  dodgeCooldown: number;
  parryWindow: number;
  buffTimer: number;
  buffType: 'none' | 'power' | 'speed' | 'armor' | 'phoenix' | 'super';
  comboCount: number;
  comboDamage: number;
  comboTimer: number;
  wallBounceUsed: boolean;
  flashFrames: number;
  flashColor: string;
  airJumpsLeft: number;
  lastMoveAdvantage: number;
  roundsWon: number;
  matchStats: FighterMatchStats;
}

export interface FighterMatchStats {
  damageDealt: number;
  maxCombo: number;
  parries: number;
  counterHits: number;
  throwsLanded: number;
  specialsUsed: number;
  ultimatesUsed: number;
  wallBounces: number;
}

export interface ProjectileRuntime {
  id: number;
  ownerSlot: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  chipDamage: number;
  stunDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  launchY: number;
  spec: ProjectileSpec;
  life: number;
  maxLife: number;
  hitCount: number;
  maxHits: number;
  isBeam?: boolean;
  beamWidth?: number;
}

export interface StageHazardRuntime {
  active: boolean;
  x: number;
  y: number;
  cooldown: number;
  triggeredBy: 0 | 1 | null;
  triggerTimer: number;
  label: string;
}

export interface StageDefinition {
  id: string;
  name: string;
  universe: UniverseId;
  universeLabel: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  floorPrimary: string;
  floorSecondary: string;
  floorLine: string;
  accentColor: string;
  ambientParticle: 'sparks' | 'spores' | 'leaves' | 'coins' | 'rings' | 'triangles' | 'confetti' | 'ash' | 'stars' | 'rain' | 'neon';
  crowdEnabled: boolean;
  hazardName: string;
  hazardDescription: string;
  hazardEffect: 'bounce' | 'shock' | 'boost' | 'knockback';
  musicKey: 'heroic' | 'street' | 'martial' | 'retro' | 'speed' | 'dark' | 'cartoon' | 'news' | 'concert' | 'notakuna';
  themeType:
    | 'avengers'
    | 'latveria'
    | 'grovestreet'
    | 'budokai'
    | 'namek'
    | 'mushroom'
    | 'greenhill'
    | 'upsidedown'
    | 'elmore'
    | 'ooo'
    | 'radiator'
    | '31minutos'
    | 'stadium'
    | 'notakuna'
    | 'andysroom'
    | 'squidyard'
    | 'nomanisan'
    | 'claudeterminal'
    | 'fnafoffice'
    | 'backrooms'
    | 'gotham'
    | 'aperture';
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  medium: boolean;
  heavy: boolean;
  special: boolean;
  guard: boolean;
  dodge: boolean;
  throwBtn: boolean;
  ultimate: boolean;
  stageInteract: boolean;
  // Edge triggers (pressed on this frame)
  lightPressed: boolean;
  mediumPressed: boolean;
  heavyPressed: boolean;
  specialPressed: boolean;
  guardPressed: boolean;
  dodgePressed: boolean;
  throwPressed: boolean;
  ultimatePressed: boolean;
  upPressed: boolean;
  stageInteractPressed: boolean;
  dashForwardPressed: boolean;
  dashBackPressed: boolean;
}

export interface InputHistoryEntry {
  dir: string;
  buttons: string[];
  frame: number;
}

export interface CombatCallout {
  id: number;
  slot: 0 | 1;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CinematicState {
  active: boolean;
  type: 'none' | 'ultimate' | 'ko' | 'intro' | 'roundBanner' | 'finalBanner';
  actorSlot: 0 | 1;
  title: string;
  subtitle: string;
  timer: number;
  duration: number;
}

export interface FrameDataSnapshot {
  moveName: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  comboDamage: number;
  scalingPercent: number;
  advantage: number;
}
