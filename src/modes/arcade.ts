import { getAllFighters, getFighterById } from '../data/fighters';
import { STAGES } from '../data/stages';
import type { ArcadeStage, ArcadeState, DifficultyLevel } from '../types/modes';

function stageForUniverse(universe: string, fallbackIndex: number): string {
  const found = STAGES.find((s) => s.universe === universe);
  return found ? found.id : STAGES[fallbackIndex % STAGES.length].id;
}

export function createArcadeRun(
  playerFighterId: string,
  difficulty: DifficultyLevel
): ArcadeState {
  const player = getFighterById(playerFighterId);
  const all = getAllFighters().filter((f) => f.id !== playerFighterId);
  const rival = getFighterById(player.rivalId);

  // Choose Final Boss distinct from player & rival
  const bossCandidates = ['doctor-doom', 'goku', 'jean-grey', 'greko', 'tulio-trivino'];
  const bossId =
    bossCandidates.find((id) => id !== playerFighterId && id !== rival.id) ??
    all[0].id;
  const boss = getFighterById(bossId);

  const pool = all.filter((f) => f.id !== rival.id && f.id !== boss.id);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);

  const opp1 = shuffled[0];
  const opp2 = shuffled[1];
  const opp4 = shuffled[2];

  const stages: ArcadeStage[] = [
    {
      index: 0,
      opponentId: opp1.id,
      stageId: stageForUniverse(opp1.universe, 0),
      label: 'COMBATE 1 · CRUCE INICIAL',
      dialogueBefore: `${opp1.shortName}: ${opp1.introLine}`,
    },
    {
      index: 1,
      opponentId: opp2.id,
      stageId: stageForUniverse(opp2.universe, 2),
      label: 'COMBATE 2 · CHOQUE DE UNIVERSOS',
      dialogueBefore: `${opp2.shortName}: ${opp2.introLine}`,
    },
    {
      index: 2,
      opponentId: rival.id,
      stageId: stageForUniverse(rival.universe, 4),
      label: 'COMBATE 3 · DUELO DE RIVALES',
      dialogueBefore: `${player.shortName}: ${player.rivalBanter}`,
      isRival: true,
    },
    {
      index: 3,
      opponentId: opp4.id,
      stageId: stageForUniverse(opp4.universe, 6),
      label: 'COMBATE 4 · SEMIFINAL DIMENSIONAL',
      dialogueBefore: `${opp4.shortName}: ${opp4.introLine}`,
    },
    {
      index: 4,
      opponentId: boss.id,
      stageId: stageForUniverse(boss.universe, 1),
      label: 'JEFE FINAL · DESTINO DEL MULTIVERSO',
      dialogueBefore: `${boss.shortName}: ${boss.introLine}`,
      isBoss: true,
    },
  ];

  return {
    playerFighterId,
    difficulty,
    stages,
    currentStageIndex: 0,
    completed: false,
    totalScore: 0,
  };
}
