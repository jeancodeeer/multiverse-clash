import { audioEngine } from '../engine/audio';
import type { MatchResultSummary } from '../engine/combat';
import { createArcadeRun } from '../modes/arcade';
import {
  loadProgression,
  loadSettings,
  recordArcadeClear,
  recordMatchProgression,
  recordTournamentVictory,
  saveSettings,
} from '../modes/progression';
import {
  createTournament,
  getRoundLabel,
  recordTournamentMatchResult,
} from '../modes/tournament';
import type {
  ArcadeState,
  DifficultyLevel,
  GameMode,
  GameSettings,
  PlayerProgression,
  TournamentMatch,
  TournamentState,
} from '../types/modes';
import { MatchController } from './matchController';
import {
  type CharacterSelectState,
  renderArcadeScreen,
  renderCharacterSelect,
  renderGalleryScreen,
  renderMainMenu,
  renderResultsScreen,
  renderSettingsScreen,
  renderStageSelect,
  renderTitleScreen,
  renderTournamentBracket,
  renderTournamentSetup,
  renderVsScreen,
} from './screens';

export class MultiverseClashApp {
  private root: HTMLElement;
  private onLock?: () => void;
  private settings: GameSettings;
  private progression: PlayerProgression;
  private activeMatch: MatchController | null = null;
  private selectedStageId = 'grove-street';
  private galleryFighterId = 'greko';
  private tournament: TournamentState | null = null;
  private activeTournamentMatch: TournamentMatch | null = null;
  private arcade: ArcadeState | null = null;

  private selectState: CharacterSelectState = {
    mode: 'versus_ai',
    p1Id: 'jean-grey',
    p2Id: 'goku',
    p1Team: ['greko', 'jean-grey', 'goku'],
    p2Team: ['vance', 'doctor-doom', 'tulio-trivino'],
    activeSlot: 0,
    universeFilter: 'all',
    rules: {
      roundsToWin: 2,
      roundTimeSeconds: 99,
      difficulty: 'normal',
      aiPersonality: 'auto',
      stageHazards: true,
    },
  };

  constructor(root: HTMLElement, onLock?: () => void) {
    this.root = root;
    this.onLock = onLock;
    this.settings = loadSettings();
    this.progression = loadProgression();
    audioEngine.setVolumes(
      this.settings.masterVolume,
      this.settings.sfxVolume,
      this.settings.musicVolume
    );
    this.showTitle();
  }

  private clearActiveMatch(): void {
    if (this.activeMatch) {
      this.activeMatch.destroy();
      this.activeMatch = null;
    }
  }

  public showTitle(): void {
    this.clearActiveMatch();
    renderTitleScreen(this.root, () => this.showMainMenu());
  }

  public showMainMenu(): void {
    this.clearActiveMatch();
    this.progression = loadProgression();
    renderMainMenu(this.root, this.progression, {
      onPlayVersus: (mode: GameMode) => {
        this.selectState.mode = mode;
        this.selectState.activeSlot = 0;
        this.showCharacterSelect();
      },
      onTournament: () => {
        if (this.tournament && !this.tournament.championId) {
          this.showTournamentBracket();
        } else {
          this.showTournamentSetup();
        }
      },
      onArcade: () => {
        this.selectState.mode = 'arcade';
        this.selectState.activeSlot = 0;
        this.showCharacterSelect();
      },
      onTraining: () => {
        this.selectState.mode = 'training';
        this.selectState.activeSlot = 0;
        this.showCharacterSelect();
      },
      onGallery: () => this.showGallery(),
      onSettings: () => this.showSettings(),
      onLock: () => {
        this.clearActiveMatch();
        this.onLock?.();
      },
    });
  }

  private showCharacterSelect(): void {
    renderCharacterSelect(
      this.root,
      this.selectState,
      () => this.showCharacterSelect(),
      () => {
        if (this.selectState.mode === 'arcade') {
          this.arcade = createArcadeRun(
            this.selectState.p1Id,
            this.selectState.rules.difficulty
          );
          this.showArcade();
        } else {
          this.showStageSelect();
        }
      },
      () => this.showMainMenu()
    );
  }

  private showStageSelect(): void {
    renderStageSelect(
      this.root,
      this.selectedStageId,
      (id) => {
        this.selectedStageId = id;
        this.showStageSelect();
      },
      () => this.launchStandardMatch(),
      () => this.showCharacterSelect()
    );
  }

  private launchStandardMatch(): void {
    const mode = this.selectState.mode;
    const p1Id = mode === 'team_battle' ? this.selectState.p1Team[0] : this.selectState.p1Id;
    const p2Id = mode === 'team_battle' ? this.selectState.p2Team[0] : this.selectState.p2Id;
    const subtitle =
      mode === 'training'
        ? 'MODO ENTRENAMIENTO'
        : mode === 'team_battle'
          ? 'COMBATE POR EQUIPOS 3v3'
          : mode === 'versus_p2'
            ? 'VERSUS LOCAL 1P vs 2P'
            : 'COMBATE MULTIVERSAL';

    const startFight = () => {
      this.activeMatch = new MatchController(this.root, {
        mode,
        p1FighterId: p1Id,
        p2FighterId: p2Id,
        stageId: this.selectedStageId,
        rules: {
          ...this.selectState.rules,
          teamMode: mode === 'team_battle',
        },
        settings: this.settings,
        teamRoster:
          mode === 'team_battle'
            ? {
                p1Team: this.selectState.p1Team,
                p2Team: this.selectState.p2Team,
                p1Index: 0,
                p2Index: 0,
              }
            : undefined,
        onMatchFinish: (summary) => this.handleStandardMatchResult(summary),
        onExit: () => this.showMainMenu(),
      });
    };

    if (mode === 'training') {
      startFight();
    } else {
      renderVsScreen(this.root, p1Id, p2Id, this.selectedStageId, subtitle, startFight);
    }
  }

  private handleStandardMatchResult(summary: MatchResultSummary): void {
    this.progression = recordMatchProgression(
      summary.p1FighterId,
      summary.winnerSlot === 0,
      summary.p1Stats.maxCombo,
      summary.p1Stats.parries
    );
    renderResultsScreen(
      this.root,
      summary,
      this.selectState.mode === 'team_battle' ? 'COMBATE POR EQUIPOS' : 'MODO PELEA',
      'CAMBIAR LUCHADORES',
      () => this.showCharacterSelect(),
      () => this.launchStandardMatch(),
      () => this.showMainMenu()
    );
  }

  private showTournamentSetup(): void {
    renderTournamentSetup(
      this.root,
      (size, fighterId, diff, rivalFinalId) => {
        const t = createTournament(size, fighterId, diff);
        // If user requested a specific seeded rival on opposite side of the bracket (e.g. Tulio Triviño!)
        if (rivalFinalId !== 'random' && rivalFinalId !== fighterId) {
          const lastMatch = t.rounds[0][t.rounds[0].length - 1];
          lastMatch.p2Id = rivalFinalId;
        }
        this.tournament = t;
        this.showTournamentBracket();
      },
      () => this.showMainMenu()
    );
  }

  private showTournamentBracket(): void {
    if (!this.tournament) {
      this.showTournamentSetup();
      return;
    }
    const t = this.tournament;
    renderTournamentBracket(this.root, t, {
      onPlayMatch: (match, aiVsAi) => {
        this.activeTournamentMatch = match;
        const isFinal = match.roundIndex === t.rounds.length - 1;
        const label = getRoundLabel(match.roundIndex, t.rounds.length);
        const start = () => {
          this.activeMatch = new MatchController(this.root, {
            mode: 'tournament',
            p1FighterId: match.p1Id!,
            p2FighterId: match.p2Id!,
            stageId: match.stageId,
            rules: {
              roundsToWin: 2,
              roundTimeSeconds: 99,
              difficulty: t.difficulty,
              aiPersonality: 'auto',
              stageHazards: true,
              isGrandFinal: isFinal,
            },
            settings: this.settings,
            aiVsAi,
            onMatchFinish: (summary) => this.handleTournamentMatchResult(summary),
            onExit: () => this.showTournamentBracket(),
          });
        };
        renderVsScreen(
          this.root,
          match.p1Id!,
          match.p2Id!,
          match.stageId,
          `TORNEO · ${label}`,
          start
        );
      },
      onSimRound: () => {
        if (t.championId === t.playerFighterId) {
          recordTournamentVictory();
        }
        this.showTournamentBracket();
      },
      onNewTournament: () => this.showTournamentSetup(),
      onBack: () => this.showMainMenu(),
    });
  }

  private handleTournamentMatchResult(summary: MatchResultSummary): void {
    if (!this.tournament || !this.activeTournamentMatch) {
      this.showMainMenu();
      return;
    }
    const t = this.tournament;
    const match = this.activeTournamentMatch;
    const winnerId = summary.winnerSlot === 0 ? match.p1Id! : match.p2Id!;
    const scoreText = `${summary.p1Rounds} - ${summary.p2Rounds}`;
    recordTournamentMatchResult(t, match.id, winnerId, scoreText, summary);

    if (match.isPlayerMatch) {
      recordMatchProgression(
        t.playerFighterId,
        winnerId === t.playerFighterId,
        summary.p1Stats.maxCombo,
        summary.p1Stats.parries
      );
    }
    if (t.championId === t.playerFighterId) {
      recordTournamentVictory();
    }

    renderResultsScreen(
      this.root,
      summary,
      `TORNEO · ${getRoundLabel(match.roundIndex, t.rounds.length)}`,
      'VOLVER AL CUADRO DEL TORNEO →',
      () => this.showTournamentBracket(),
      null,
      () => this.showMainMenu()
    );
  }

  private showArcade(): void {
    if (!this.arcade) {
      this.showMainMenu();
      return;
    }
    const arc = this.arcade;
    renderArcadeScreen(
      this.root,
      arc,
      () => {
        const stg = arc.stages[arc.currentStageIndex];
        const start = () => {
          this.activeMatch = new MatchController(this.root, {
            mode: 'arcade',
            p1FighterId: arc.playerFighterId,
            p2FighterId: stg.opponentId,
            stageId: stg.stageId,
            rules: {
              roundsToWin: 2,
              roundTimeSeconds: 99,
              difficulty: stg.isBoss ? 'dificil' : arc.difficulty,
              aiPersonality: 'auto',
              stageHazards: true,
              isGrandFinal: Boolean(stg.isBoss),
            },
            settings: this.settings,
            onMatchFinish: (summary) => this.handleArcadeMatchResult(summary),
            onExit: () => this.showMainMenu(),
          });
        };
        renderVsScreen(
          this.root,
          arc.playerFighterId,
          stg.opponentId,
          stg.stageId,
          `ARCADE · ${stg.label}`,
          start
        );
      },
      () => this.showMainMenu()
    );
  }

  private handleArcadeMatchResult(summary: MatchResultSummary): void {
    if (!this.arcade) {
      this.showMainMenu();
      return;
    }
    const arc = this.arcade;
    const won = summary.winnerSlot === 0;
    recordMatchProgression(
      arc.playerFighterId,
      won,
      summary.p1Stats.maxCombo,
      summary.p1Stats.parries
    );

    if (won) {
      arc.totalScore +=
        15000 +
        summary.p1Stats.maxCombo * 800 +
        summary.p1Stats.parries * 1200 +
        summary.p1Stats.damageDealt * 2;
      arc.currentStageIndex++;
      if (arc.currentStageIndex >= arc.stages.length) {
        arc.completed = true;
        recordArcadeClear(arc.playerFighterId);
      }
    }

    renderResultsScreen(
      this.root,
      summary,
      'MODO ARCADE',
      won
        ? arc.completed
          ? 'VER FINAL DE HISTORIA ★'
          : 'SIGUIENTE RIVAL →'
        : 'REINTENTAR COMBATE',
      () => this.showArcade(),
      null,
      () => this.showMainMenu()
    );
  }

  private showGallery(): void {
    this.progression = loadProgression();
    renderGalleryScreen(
      this.root,
      this.progression,
      this.galleryFighterId,
      (id) => {
        this.galleryFighterId = id;
        this.showGallery();
      },
      () => this.showMainMenu()
    );
  }

  private showSettings(): void {
    renderSettingsScreen(
      this.root,
      this.settings,
      (next) => {
        this.settings = next;
        saveSettings(next);
      },
      () => this.showMainMenu()
    );
  }
}
