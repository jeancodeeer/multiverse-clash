import type { GameSettings, KeyBindings } from '../types/modes';

export const STAGE_LEFT = -620;
export const STAGE_RIGHT = 620;
export const GROUND_Y = 0;

export const FIGHTER_PUSH_WIDTH = 66;
export const FIGHTER_HURT_WIDTH = 74;
export const FIGHTER_STAND_HEIGHT = 158;
export const FIGHTER_CROUCH_HEIGHT = 104;

export const FPS = 60;
export const FIXED_DT = 1 / FPS;

export const PARRY_WINDOW_FRAMES = 9;
export const DODGE_INVULN_FRAMES = 14;
export const DODGE_DURATION_FRAMES = 20;
export const DODGE_COOLDOWN_FRAMES = 42;
export const WAKEUP_INVULN_FRAMES = 22;
export const STUN_DURATION_FRAMES = 115;

export const COMBO_DECAY_FRAMES = 52;
export const MIN_COMBO_SCALING = 0.25;

export const DEFAULT_P1_KEYS: KeyBindings = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  light: 'KeyJ',
  medium: 'KeyK',
  heavy: 'KeyL',
  special: 'KeyI',
  guard: 'KeyU',
  dodge: 'ShiftLeft',
  throwBtn: 'KeyO',
  ultimate: 'KeyH',
  stageInteract: 'KeyE',
};

export const DEFAULT_P2_KEYS: KeyBindings = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  light: 'Numpad1',
  medium: 'Numpad2',
  heavy: 'Numpad3',
  special: 'Numpad5',
  guard: 'Numpad4',
  dodge: 'Numpad0',
  throwBtn: 'Numpad6',
  ultimate: 'Numpad8',
  stageInteract: 'Numpad9',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.72,
  sfxVolume: 0.85,
  musicVolume: 0.45,
  screenShake: true,
  showHitboxesDefault: false,
  p1Keys: { ...DEFAULT_P1_KEYS },
  p2Keys: { ...DEFAULT_P2_KEYS },
};

export const UNIVERSE_META: Record<
  string,
  { name: string; color: string; short: string }
> = {
  marvel: { name: 'Marvel / MCU', color: '#e62429', short: 'MARVEL' },
  mario: { name: 'Super Mario', color: '#ff3b30', short: 'MARIO' },
  sonic: { name: 'Sonic', color: '#1b76ff', short: 'SONIC' },
  gta: { name: 'Grand Theft Auto', color: '#45b852', short: 'GTA' },
  dragonball: { name: 'Dragon Ball', color: '#ff8c00', short: 'DBZ' },
  cars: { name: 'Cars', color: '#d91e2a', short: 'CARS' },
  strangerthings: { name: 'Stranger Things', color: '#b71c1c', short: 'ST' },
  gumball: { name: 'Gumball', color: '#2cb6ff', short: 'GUMBALL' },
  adventuretime: { name: 'Hora de Aventura', color: '#f7c92a', short: 'OOO' },
  '31minutos': { name: '31 Minutos', color: '#e53935', short: '31 MIN' },
  culture: { name: 'Música & Internet', color: '#a855f7', short: 'CULTURA' },
  notakuna: { name: 'Greko & Vance (Original)', color: '#dba872', short: 'NOTAKUNA' },
  toystory: { name: 'Toy Story', color: '#f59e0b', short: 'TOY STORY' },
  squidgame: { name: 'Squid Game', color: '#ec4899', short: 'SQUID GAME' },
  incredibles: { name: 'Los Increíbles', color: '#dc2626', short: 'INCREÍBLES' },
  claude: { name: 'Claude · Clawd', color: '#d97757', short: 'CLAWD' },
  fnaf: { name: "Five Nights at Freddy's", color: '#92400e', short: 'FNAF' },
  backrooms: { name: 'The Backrooms', color: '#d4b846', short: 'BACKROOMS' },
  dc: { name: 'DC Comics', color: '#2563eb', short: 'DC' },
  valve: { name: 'Valve (Half-Life / Portal / TF2)', color: '#f97316', short: 'VALVE' },
};
