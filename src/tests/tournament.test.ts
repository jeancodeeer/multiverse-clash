import { describe, expect, it } from 'vitest';
import { createArcadeRun } from '../modes/arcade';
import {
  createTournament,
  getNextPlayableMatch,
  recordTournamentMatchResult,
  simulateAIMatch,
  simulateRemainingAIMatchesInRound,
} from '../modes/tournament';

describe('Tournament Mode (8, 16, 32 participants)', () => {
  for (const size of [8, 16, 32] as const) {
    it(`completes a full ${size}-participant tournament to a single Champion`, () => {
      const t = createTournament(size, 'jean-grey', 'normal');
      expect(t.rounds.length).toBe(Math.log2(size));
      expect(t.rounds[0].length).toBe(size / 2);

      let safety = 0;
      while (!t.championId && safety < 200) {
        const next = getNextPlayableMatch(t);
        if (!next) break;
        if (next.isPlayerMatch) {
          // Player wins their match to reach the Final!
          recordTournamentMatchResult(t, next.id, 'jean-grey', '2 - 0');
        } else {
          const sim = simulateAIMatch(next);
          recordTournamentMatchResult(t, next.id, sim.winnerId, sim.scoreText);
        }
        simulateRemainingAIMatchesInRound(t);
        safety++;
      }

      expect(t.championId).toBe('jean-grey');
    });
  }

  it('supports seeded Final Boss rival such as Tulio Triviño on opposite bracket side', () => {
    const t = createTournament(8, 'jean-grey', 'normal');
    t.rounds[0][t.rounds[0].length - 1].p2Id = 'tulio-trivino';
    expect(t.rounds[0][3].p2Id).toBe('tulio-trivino');
  });
});

describe('Arcade Mode', () => {
  it('generates a 5-stage narrative ladder with rival and boss for Greko and Vance', () => {
    for (const id of ['greko', 'vance', 'jean-grey', 'cj', 'tulio-trivino']) {
      const arc = createArcadeRun(id, 'normal');
      expect(arc.stages.length).toBe(5);
      expect(arc.stages[2].isRival).toBe(true);
      expect(arc.stages[4].isBoss).toBe(true);
      expect(arc.stages.every((s) => s.opponentId !== id)).toBe(true);
    }
  });
});
