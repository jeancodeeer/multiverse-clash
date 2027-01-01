import { getFighterById } from '../data/fighters';
import { getStageById } from '../data/stages';
import { FighterAIController } from '../engine/ai';
import { audioEngine } from '../engine/audio';
import { CombatEngine, type MatchResultSummary } from '../engine/combat';
import { FIXED_DT } from '../engine/constants';
import { InputManager } from '../engine/input';
import { renderCombatFrame } from '../renderer/canvasRenderer';
import type {
  DummyBehavior,
  GameMode,
  GameSettings,
  MatchRules,
  TeamRoster,
  TrainingConfig,
} from '../types/modes';
import {
  createTouchControlsOverlay,
  isTouchCapableDevice,
} from './touchControls';

export interface ActiveMatchOptions {
  mode: GameMode;
  p1FighterId: string;
  p2FighterId: string;
  stageId: string;
  rules: MatchRules;
  settings: GameSettings;
  aiVsAi?: boolean;
  teamRoster?: TeamRoster;
  onMatchFinish: (summary: MatchResultSummary) => void;
  onExit: () => void;
}

export class MatchController {
  private container: HTMLElement;
  private opts: ActiveMatchOptions;
  private engine: CombatEngine;
  private input = new InputManager();
  private ai1 = new FighterAIController();
  private ai2 = new FighterAIController();
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId = 0;
  private lastTime = 0;
  private accumulator = 0;
  private paused = false;
  private finished = false;
  private showHitboxes = false;
  private showTouchControls = false;
  private touchOverlay: HTMLElement | null = null;
  private hintEl: HTMLElement | null = null;
  private trainingConfig: TrainingConfig | null = null;
  private teamRoster: TeamRoster | null = null;
  private pauseModal: HTMLElement | null = null;
  private keyListener: (e: KeyboardEvent) => void;
  private resizeListener: () => void;

  constructor(container: HTMLElement, opts: ActiveMatchOptions) {
    this.container = container;
    this.opts = opts;
    this.showHitboxes = opts.settings.showHitboxesDefault;
    this.showTouchControls = !opts.aiVsAi && isTouchCapableDevice();

    this.input.setBindings(opts.settings.p1Keys, opts.settings.p2Keys);
    audioEngine.setVolumes(
      opts.settings.masterVolume,
      opts.settings.sfxVolume,
      opts.settings.musicVolume
    );

    if (opts.mode === 'training') {
      this.trainingConfig = {
        dummyBehavior: 'stand',
        showHitboxes: true,
        showFrameData: true,
        showInputHistory: true,
        autoRefillHealth: true,
        infiniteMeter: false,
      };
      this.showHitboxes = true;
    }

    if (opts.teamRoster) {
      this.teamRoster = {
        p1Team: [...opts.teamRoster.p1Team],
        p2Team: [...opts.teamRoster.p2Team],
        p1Index: 0,
        p2Index: 0,
      };
    }

    const p1Def = getFighterById(opts.p1FighterId);
    const p2Def = getFighterById(opts.p2FighterId);
    const stageDef = getStageById(opts.stageId);

    this.engine = new CombatEngine(
      p1Def,
      p2Def,
      stageDef,
      opts.rules,
      this.trainingConfig
    );
    this.engine.camera.enabledShake = opts.settings.screenShake;

    this.container.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'fight-shell';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fight-canvas';
    shell.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    // Top quick actions (Touch toggle, Hitboxes, Move List, Pause)
    const actions = document.createElement('div');
    actions.className = 'fight-top-actions';
    actions.innerHTML = `
      ${!opts.aiVsAi ? `<button class="btn btn-sm ${this.showTouchControls ? 'btn-cyan' : ''}" id="btn-toggle-touch">📱 Táctil</button>` : ''}
      <button class="btn btn-sm" id="btn-toggle-hb">Hitboxes</button>
      <button class="btn btn-sm" id="btn-movelist">Movs</button>
      <button class="btn btn-sm btn-primary" id="btn-pause">Pausa</button>
    `;
    shell.appendChild(actions);

    // Training Panel if Training Mode
    if (this.trainingConfig) {
      shell.appendChild(this.buildTrainingPanel());
    }

    // Multi-touch virtual arcade controller for iPhone / iPad / Touch toggle
    if (!opts.aiVsAi) {
      this.touchOverlay = createTouchControlsOverlay(this.input, 0);
      this.touchOverlay.style.display = this.showTouchControls ? 'flex' : 'none';
      shell.appendChild(this.touchOverlay);
    }

    // Bottom Controls Quick Hint (hidden when virtual touch gamepad is shown)
    const hint = document.createElement('div');
    hint.className = 'controls-footer-hint';
    hint.textContent = opts.aiVsAi
      ? 'COMBATE IA vs IA EN VIVO · Pulsa Pausa para volver al torneo'
      : 'P1: WASD Mover · J Ligero · K Medio · L Pesado (S+L Lanzar) · I Especial · U Bloquear/Parry · Shift Esquiva · O Agarre · H Ultimate · E Escenario';
    hint.style.display = this.showTouchControls ? 'none' : 'block';
    this.hintEl = hint;
    shell.appendChild(hint);

    this.container.appendChild(shell);

    shell.querySelector('#btn-toggle-touch')?.addEventListener('click', (e) => {
      this.showTouchControls = !this.showTouchControls;
      (e.currentTarget as HTMLElement).classList.toggle('btn-cyan', this.showTouchControls);
      if (this.touchOverlay) {
        this.touchOverlay.style.display = this.showTouchControls ? 'flex' : 'none';
      }
      if (this.hintEl) {
        this.hintEl.style.display = this.showTouchControls ? 'none' : 'block';
      }
      if (!this.showTouchControls) {
        this.input.clearVirtual(0);
      }
    });
    shell.querySelector('#btn-toggle-hb')?.addEventListener('click', () => {
      this.showHitboxes = !this.showHitboxes;
      if (this.trainingConfig) this.trainingConfig.showHitboxes = this.showHitboxes;
    });
    shell.querySelector('#btn-movelist')?.addEventListener('click', () => {
      this.openMoveListModal();
    });
    shell.querySelector('#btn-pause')?.addEventListener('click', () => {
      this.togglePause();
    });

    this.keyListener = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        this.togglePause();
      }
    };
    window.addEventListener('keydown', this.keyListener);

    this.resizeListener = () => this.resizeCanvas();
    window.addEventListener('resize', this.resizeListener);
    this.resizeCanvas();

    audioEngine.startMusic(stageDef.musicKey);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private resizeCanvas(): void {
    const rect = this.container.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(260, rect.height || window.innerHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private buildTrainingPanel(): HTMLElement {
    const tc = this.trainingConfig!;
    const panel = document.createElement('div');
    panel.className = 'training-panel';
    panel.innerHTML = `
      <h4>MODO ENTRENAMIENTO</h4>
      <label>Muñeco:
        <select id="tr-dummy">
          <option value="stand">Quieto</option>
          <option value="crouch">Agachado</option>
          <option value="guard_all">Bloquear Todo</option>
          <option value="guard_after_first">Bloquear Tras 1er Golpe</option>
          <option value="jump">Saltar</option>
          <option value="counter_attack">Contraatacar</option>
          <option value="ai_active">IA Activa</option>
        </select>
      </label>
      <label>Hitboxes <input type="checkbox" id="tr-hb" ${tc.showHitboxes ? 'checked' : ''} /></label>
      <label>Frame Data <input type="checkbox" id="tr-fd" ${tc.showFrameData ? 'checked' : ''} /></label>
      <label>Historial Inputs <input type="checkbox" id="tr-ih" ${tc.showInputHistory ? 'checked' : ''} /></label>
      <label>Auto-Regenerar Vida <input type="checkbox" id="tr-hp" ${tc.autoRefillHealth ? 'checked' : ''} /></label>
      <label>Energía Infinita (ULT) <input type="checkbox" id="tr-meter" ${tc.infiniteMeter ? 'checked' : ''} /></label>
      <div style="display:flex;gap:4px;margin-top:4px;">
        <button class="btn btn-sm" id="tr-res-c" style="flex:1">Centro</button>
        <button class="btn btn-sm" id="tr-res-l" style="flex:1">Izq</button>
        <button class="btn btn-sm" id="tr-res-r" style="flex:1">Der</button>
      </div>
    `;

    panel.querySelector('#tr-dummy')?.addEventListener('change', (e) => {
      tc.dummyBehavior = (e.target as HTMLSelectElement).value as DummyBehavior;
    });
    panel.querySelector('#tr-hb')?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      tc.showHitboxes = checked;
      this.showHitboxes = checked;
    });
    panel.querySelector('#tr-fd')?.addEventListener('change', (e) => {
      tc.showFrameData = (e.target as HTMLInputElement).checked;
    });
    panel.querySelector('#tr-ih')?.addEventListener('change', (e) => {
      tc.showInputHistory = (e.target as HTMLInputElement).checked;
    });
    panel.querySelector('#tr-hp')?.addEventListener('change', (e) => {
      tc.autoRefillHealth = (e.target as HTMLInputElement).checked;
    });
    panel.querySelector('#tr-meter')?.addEventListener('change', (e) => {
      tc.infiniteMeter = (e.target as HTMLInputElement).checked;
    });
    panel.querySelector('#tr-res-c')?.addEventListener('click', () => {
      this.engine.resetTrainingPositions('center');
    });
    panel.querySelector('#tr-res-l')?.addEventListener('click', () => {
      this.engine.resetTrainingPositions('leftCorner');
    });
    panel.querySelector('#tr-res-r')?.addEventListener('click', () => {
      this.engine.resetTrainingPositions('rightCorner');
    });
    return panel;
  }

  private togglePause(): void {
    if (this.finished) return;
    if (this.paused) {
      this.closeModal();
      this.paused = false;
      this.lastTime = performance.now();
    } else {
      this.paused = true;
      this.openPauseModal();
    }
  }

  private openPauseModal(): void {
    this.closeModal();
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-box">
        <h2 style="font-style:italic;color:var(--gold)">COMBATE EN PAUSA</h2>
        <p style="font-size:13px;color:var(--muted)">
          ${this.engine.fighters[0].def.name} vs ${this.engine.fighters[1].def.name} · ${this.engine.stage.name}
        </p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="btn btn-primary" id="pm-resume">Reanudar Combate</button>
          <button class="btn" id="pm-moves">Ver Lista de Movimientos</button>
          <button class="btn" id="pm-restart">Reiniciar Combate</button>
          <button class="btn" id="pm-exit">Salir al Menú</button>
        </div>
      </div>
    `;
    modal.querySelector('#pm-resume')?.addEventListener('click', () => this.togglePause());
    modal.querySelector('#pm-moves')?.addEventListener('click', () => this.openMoveListModal());
    modal.querySelector('#pm-restart')?.addEventListener('click', () => {
      this.closeModal();
      this.paused = false;
      this.engine.fighters[0].roundsWon = 0;
      this.engine.fighters[1].roundsWon = 0;
      this.engine.startRound(1);
    });
    modal.querySelector('#pm-exit')?.addEventListener('click', () => {
      this.destroy();
      this.opts.onExit();
    });
    this.pauseModal = modal;
    this.container.appendChild(modal);
  }

  private openMoveListModal(): void {
    this.paused = true;
    this.closeModal();
    const f = this.engine.fighters[0].def;
    const rows = [
      ['J', f.moves.light.name, `${f.moves.light.damage} daño`],
      ['K', f.moves.medium.name, `${f.moves.medium.damage} daño`],
      ['L', f.moves.heavy.name, `${f.moves.heavy.damage} daño · Rebote de Muro`],
      ['S + L', f.moves.launcher.name, `${f.moves.launcher.damage} daño · Lanzador Aéreo`],
      ['O (o J+K)', f.moves.throw.name, `${f.moves.throw.damage} daño · Rompe Guardia`],
      ['I', f.moves.specialNeutral.name, f.moves.specialNeutral.description],
      ['Adelante + I', f.moves.specialForward.name, f.moves.specialForward.description],
      ['S + I', f.moves.specialDown.name, f.moves.specialDown.description],
      ['En el aire + I', f.moves.specialAir.name, f.moves.specialAir.description],
      ['H (100% Energía)', f.moves.ultimate.name, f.moves.ultimate.description],
    ];
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-box" style="max-width:680px;">
        <h2 style="font-style:italic;color:var(--gold)">MOVIMIENTOS DE ${f.name.toUpperCase()}</h2>
        <table class="move-list-table">
          <thead><tr><th>Entrada</th><th>Técnica</th><th>Efecto</th></tr></thead>
          <tbody>
            ${rows.map(([inp, name, desc]) => `<tr><td><code>${inp}</code></td><td><strong>${name}</strong></td><td>${desc}</td></tr>`).join('')}
          </tbody>
        </table>
        <button class="btn btn-primary" id="ml-close">Volver al Combate</button>
      </div>
    `;
    modal.querySelector('#ml-close')?.addEventListener('click', () => {
      this.closeModal();
      this.paused = false;
      this.lastTime = performance.now();
    });
    this.pauseModal = modal;
    this.container.appendChild(modal);
  }

  private closeModal(): void {
    if (this.pauseModal) {
      this.pauseModal.remove();
      this.pauseModal = null;
    }
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.paused && !this.finished) {
      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.stepSimulation();
        this.accumulator -= FIXED_DT;
      }
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    renderCombatFrame(
      this.ctx,
      w,
      h,
      this.engine,
      this.input.history[0],
      this.showHitboxes,
      this.showTouchControls
    );

    if (!this.finished) {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  private stepSimulation(): void {
    const [p1, p2] = this.engine.fighters;
    const in1 = this.opts.aiVsAi
      ? this.ai1.computeInput(this.engine, 0, this.opts.rules.difficulty, this.opts.rules.aiPersonality)
      : this.input.sample(0, p1.facing);

    let in2;
    if (this.opts.mode === 'versus_p2') {
      in2 = this.input.sample(1, p2.facing);
    } else if (this.opts.mode === 'training' && this.trainingConfig) {
      in2 = this.ai2.computeDummyInput(this.engine, this.trainingConfig.dummyBehavior);
    } else {
      in2 = this.ai2.computeInput(
        this.engine,
        1,
        this.opts.rules.difficulty,
        this.opts.rules.aiPersonality
      );
    }

    this.engine.step([in1, in2]);

    // Handle 3v3 Team Battle elimination swap before full match end
    if (this.teamRoster && this.engine.phase === 'roundOver' && this.engine.phaseTimer === 20) {
      if (this.engine.fighters[0].health <= 0 && this.teamRoster.p1Index + 1 < this.teamRoster.p1Team.length) {
        this.teamRoster.p1Index++;
        this.engine.fighters[1].roundsWon = Math.min(this.engine.fighters[1].roundsWon, this.opts.rules.roundsToWin - 1);
        this.engine.swapFighter(0, getFighterById(this.teamRoster.p1Team[this.teamRoster.p1Index]));
      }
      if (this.engine.fighters[1].health <= 0 && this.teamRoster.p2Index + 1 < this.teamRoster.p2Team.length) {
        this.teamRoster.p2Index++;
        this.engine.fighters[0].roundsWon = Math.min(this.engine.fighters[0].roundsWon, this.opts.rules.roundsToWin - 1);
        this.engine.swapFighter(1, getFighterById(this.teamRoster.p2Team[this.teamRoster.p2Index]));
      }
    }

    if (this.engine.phase === 'matchOver') {
      const result = this.engine.getMatchResult();
      if (result) {
        this.finished = true;
        this.destroy();
        this.opts.onMatchFinish(result);
      }
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.keyListener);
    window.removeEventListener('resize', this.resizeListener);
    this.input.destroy();
    this.closeModal();
    audioEngine.stopMusic();
  }
}
