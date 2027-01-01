import { getAllFighters, getFighterById } from '../data/fighters';
import { STAGES } from '../data/stages';
import type { MatchResultSummary } from '../engine/combat';
import type {
  DifficultyLevel,
  TournamentMatch,
  TournamentState,
} from '../types/modes';

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function getRoundLabel(roundIndex: number, totalRounds: number): string {
  const fromEnd = totalRounds - 1 - roundIndex;
  if (fromEnd === 0) return 'GRAN FINAL';
  if (fromEnd === 1) return 'SEMIFINALES';
  if (fromEnd === 2) return 'CUARTOS DE FINAL';
  if (fromEnd === 3) return 'OCTAVOS DE FINAL';
  return 'RONDA DE 32';
}

export function createTournament(
  size: 8 | 16 | 32,
  playerFighterId: string,
  difficulty: DifficultyLevel,
  customPool?: string[]
): TournamentState {
  const all = getAllFighters().map((f) => f.id);
  const others = shuffle(
    (customPool && customPool.length > 0 ? customPool : all).filter(
      (id) => id !== playerFighterId
    )
  );

  // Fill up to size participants (if size=32 > roster size, fill remaining with alternate multiverse variants)
  const participants: string[] = [playerFighterId];
  let idx = 0;
  while (participants.length < size) {
    participants.push(others[idx % others.length]);
    idx++;
  }

  // Build rounds array
  const totalRounds = Math.log2(size);
  const rounds: TournamentMatch[][] = [];
  const shuffledStages = shuffle(STAGES.map((s) => s.id));
  let stageCursor = 0;

  for (let r = 0; r < totalRounds; r++) {
    const matchCount = size / Math.pow(2, r + 1);
    const roundMatches: TournamentMatch[] = [];
    for (let m = 0; m < matchCount; m++) {
      const p1Id = r === 0 ? participants[m * 2] : null;
      const p2Id = r === 0 ? participants[m * 2 + 1] : null;
      const isPlayerMatch = r === 0 && (p1Id === playerFighterId || p2Id === playerFighterId);
      roundMatches.push({
        id: `R${r}-M${m}`,
        roundIndex: r,
        matchIndex: m,
        p1Id,
        p2Id,
        winnerId: null,
        stageId: shuffledStages[stageCursor++ % shuffledStages.length],
        isPlayerMatch,
        played: false,
      });
    }
    rounds.push(roundMatches);
  }

  return {
    id: `tourney-${Date.now()}`,
    size,
    playerFighterId,
    difficulty,
    participants,
    rounds,
    currentRound: 0,
    championId: null,
    eliminated: false,
    stats: {
      matchesPlayed: 0,
      totalDamage: 0,
      highestCombo: 0,
      totalParries: 0,
      totalKOs: 0,
    },
  };
}

export function getNextPlayableMatch(state: TournamentState): TournamentMatch | null {
  if (state.championId) return null;
  const round = state.rounds[state.currentRound];
  if (!round) return null;

  // Prefer the player's own unplayed match in this round
  const playerMatch = round.find((m) => !m.played && m.isPlayerMatch && m.p1Id && m.p2Id);
  if (playerMatch) return playerMatch;

  // Otherwise return any unplayed AI match in the current round
  return round.find((m) => !m.played && m.p1Id && m.p2Id) ?? null;
}

export function simulateAIMatch(match: TournamentMatch): {
  winnerId: string;
  scoreText: string;
} {
  const f1 = getFighterById(match.p1Id!);
  const f2 = getFighterById(match.p2Id!);
  const power1 =
    f1.stats.powerRating +
    f1.stats.speedRating +
    f1.stats.techniqueRating +
    Math.random() * 8;
  const power2 =
    f2.stats.powerRating +
    f2.stats.speedRating +
    f2.stats.techniqueRating +
    Math.random() * 8;
  const p1Wins = power1 >= power2;
  const loserRounds = Math.random() < 0.45 ? 1 : 0;
  return {
    winnerId: p1Wins ? f1.id : f2.id,
    scoreText: p1Wins ? `2 - ${loserRounds}` : `${loserRounds} - 2`,
  };
}

export function recordTournamentMatchResult(
  state: TournamentState,
  matchId: string,
  winnerId: string,
  scoreText: string,
  summary?: MatchResultSummary
): void {
  const round = state.rounds[state.currentRound];
  const match = round?.find((m) => m.id === matchId);
  if (!match || match.played) return;

  match.winnerId = winnerId;
  match.played = true;
  match.scoreText = scoreText;

  if (summary && match.isPlayerMatch) {
    const playerSlot: 0 | 1 = match.p1Id === state.playerFighterId ? 0 : 1;
    const pStats = playerSlot === 0 ? summary.p1Stats : summary.p2Stats;
    state.stats.matchesPlayed++;
    state.stats.totalDamage += pStats.damageDealt;
    state.stats.highestCombo = Math.max(state.stats.highestCombo, pStats.maxCombo);
    state.stats.totalParries += pStats.parries;
    state.stats.totalKOs += playerSlot === 0 ? summary.p1Rounds : summary.p2Rounds;

    if (winnerId !== state.playerFighterId) {
      state.eliminated = true;
    }
  }

  // Advance winner into next round slot
  const nextRoundIdx = state.currentRound + 1;
  if (nextRoundIdx < state.rounds.length) {
    const nextMatchIdx = Math.floor(match.matchIndex / 2);
    const nextMatch = state.rounds[nextRoundIdx][nextMatchIdx];
    if (match.matchIndex % 2 === 0) {
      nextMatch.p1Id = winnerId;
    } else {
      nextMatch.p2Id = winnerId;
    }
    if (winnerId === state.playerFighterId) {
      nextMatch.isPlayerMatch = true;
    }
  } else {
    // Final match finished!
    state.championId = winnerId;
  }

  // If all matches in current round are complete, advance round index
  if (round.every((m) => m.played) && nextRoundIdx < state.rounds.length) {
    state.currentRound = nextRoundIdx;
  }
}

export function simulateRemainingAIMatchesInRound(state: TournamentState): void {
  const round = state.rounds[state.currentRound];
  if (!round) return;
  for (const m of round) {
    if (!m.played && (!m.isPlayerMatch || state.eliminated) && m.p1Id && m.p2Id) {
      const sim = simulateAIMatch(m);
      recordTournamentMatchResult(state, m.id, sim.winnerId, sim.scoreText);
    }
  }
}
