import { DEFAULT_SETTINGS } from '../engine/constants';
import type { GameSettings, PlayerProgression } from '../types/modes';

const SETTINGS_KEY = 'multiverse_clash_settings_v1';
const PROGRESSION_KEY = 'multiverse_clash_progression_v1';

const DEFAULT_PROGRESSION: PlayerProgression = {
  totalMatches: 0,
  wins: 0,
  losses: 0,
  tournamentsWon: 0,
  arcadeClears: [],
  bestCombo: 0,
  totalParries: 0,
  favoriteFighterUsage: {},
};

export function loadSettings(): GameSettings {
  if (typeof localStorage === 'undefined') return structuredClone(DEFAULT_SETTINGS);
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      p1Keys: { ...DEFAULT_SETTINGS.p1Keys, ...(parsed.p1Keys ?? {}) },
      p2Keys: { ...DEFAULT_SETTINGS.p2Keys, ...(parsed.p2Keys ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadProgression(): PlayerProgression {
  if (typeof localStorage === 'undefined') return structuredClone(DEFAULT_PROGRESSION);
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESSION);
    return { ...DEFAULT_PROGRESSION, ...(JSON.parse(raw) as Partial<PlayerProgression>) };
  } catch {
    return structuredClone(DEFAULT_PROGRESSION);
  }
}

export function saveProgression(prog: PlayerProgression): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PROGRESSION_KEY, JSON.stringify(prog));
  } catch {
    // ignore
  }
}

export function recordMatchProgression(
  fighterId: string,
  won: boolean,
  maxCombo: number,
  parries: number
): PlayerProgression {
  const prog = loadProgression();
  prog.totalMatches++;
  if (won) prog.wins++;
  else prog.losses++;
  prog.bestCombo = Math.max(prog.bestCombo, maxCombo);
  prog.totalParries += parries;
  prog.favoriteFighterUsage[fighterId] =
    (prog.favoriteFighterUsage[fighterId] ?? 0) + 1;
  saveProgression(prog);
  return prog;
}

export function recordTournamentVictory(): PlayerProgression {
  const prog = loadProgression();
  prog.tournamentsWon++;
  saveProgression(prog);
  return prog;
}

export function recordArcadeClear(fighterId: string): PlayerProgression {
  const prog = loadProgression();
  if (!prog.arcadeClears.includes(fighterId)) {
    prog.arcadeClears.push(fighterId);
  }
  saveProgression(prog);
  return prog;
}
