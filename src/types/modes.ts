import type { AIPersonality } from './combat';

export type GameMode = 'versus_ai' | 'versus_p2' | 'team_battle' | 'tournament' | 'arcade' | 'training';

export type DifficultyLevel = 'facil' | 'normal' | 'dificil' | 'competitivo';

export type DummyBehavior =
  | 'stand'
  | 'crouch'
  | 'guard_all'
  | 'guard_after_first'
  | 'jump'
  | 'counter_attack'
  | 'ai_active';

export interface MatchRules {
  roundsToWin: 1 | 2 | 3; // Best of 1, 3, or 5
  roundTimeSeconds: 60 | 99 | 0; // 0 = infinite
  difficulty: DifficultyLevel;
  aiPersonality: AIPersonality | 'auto';
  stageHazards: boolean;
  isGrandFinal?: boolean;
  teamMode?: boolean;
}

export interface TeamRoster {
  p1Team: string[];
  p2Team: string[];
  p1Index: number;
  p2Index: number;
}

export interface TrainingConfig {
  dummyBehavior: DummyBehavior;
  showHitboxes: boolean;
  showFrameData: boolean;
  showInputHistory: boolean;
  autoRefillHealth: boolean;
  infiniteMeter: boolean;
}

export interface TournamentMatch {
  id: string;
  roundIndex: number; // 0 = first round, last = Final
  matchIndex: number;
  p1Id: string | null;
  p2Id: string | null;
  winnerId: string | null;
  stageId: string;
  isPlayerMatch: boolean;
  played: boolean;
  scoreText?: string;
}

export interface TournamentStats {
  matchesPlayed: number;
  totalDamage: number;
  highestCombo: number;
  totalParries: number;
  totalKOs: number;
}

export interface TournamentState {
  id: string;
  size: 8 | 16 | 32;
  playerFighterId: string;
  difficulty: DifficultyLevel;
  participants: string[];
  rounds: TournamentMatch[][];
  currentRound: number;
  championId: string | null;
  eliminated: boolean;
  stats: TournamentStats;
}

export interface ArcadeStage {
  index: number;
  opponentId: string;
  stageId: string;
  label: string;
  dialogueBefore: string;
  isRival?: boolean;
  isBoss?: boolean;
}

export interface ArcadeState {
  playerFighterId: string;
  difficulty: DifficultyLevel;
  stages: ArcadeStage[];
  currentStageIndex: number;
  completed: boolean;
  totalScore: number;
}

export interface KeyBindings {
  left: string;
  right: string;
  up: string;
  down: string;
  light: string;
  medium: string;
  heavy: string;
  special: string;
  guard: string;
  dodge: string;
  throwBtn: string;
  ultimate: string;
  stageInteract: string;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  screenShake: boolean;
  showHitboxesDefault: boolean;
  p1Keys: KeyBindings;
  p2Keys: KeyBindings;
}

export interface PlayerProgression {
  totalMatches: number;
  wins: number;
  losses: number;
  tournamentsWon: number;
  arcadeClears: string[]; // fighter IDs
  bestCombo: number;
  totalParries: number;
  favoriteFighterUsage: Record<string, number>;
}
