import type {
  CinematicState,
  CombatCallout,
  FighterDefinition,
  FighterMatchStats,
  FighterRuntime,
  FrameDataSnapshot,
  InputSnapshot,
  MoveData,
  MoveId,
  ProjectileRuntime,
  StageDefinition,
  StageHazardRuntime,
} from '../types/combat';
import type { MatchRules, TrainingConfig } from '../types/modes';
import { audioEngine } from './audio';
import { FightingCamera } from './camera';
import {
  COMBO_DECAY_FRAMES,
  DODGE_COOLDOWN_FRAMES,
  DODGE_DURATION_FRAMES,
  DODGE_INVULN_FRAMES,
  FIGHTER_CROUCH_HEIGHT,
  FIGHTER_HURT_WIDTH,
  FIGHTER_PUSH_WIDTH,
  FIGHTER_STAND_HEIGHT,
  FPS,
  GROUND_Y,
  MIN_COMBO_SCALING,
  PARRY_WINDOW_FRAMES,
  STAGE_LEFT,
  STAGE_RIGHT,
  STUN_DURATION_FRAMES,
  WAKEUP_INVULN_FRAMES,
} from './constants';
import { ParticleSystem } from './particles';

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MatchResultSummary {
  winnerSlot: 0 | 1;
  p1Rounds: number;
  p2Rounds: number;
  p1Stats: FighterMatchStats;
  p2Stats: FighterMatchStats;
  p1FighterId: string;
  p2FighterId: string;
  stageId: string;
  totalFrames: number;
}

function emptyStats(): FighterMatchStats {
  return {
    damageDealt: 0,
    maxCombo: 0,
    parries: 0,
    counterHits: 0,
    throwsLanded: 0,
    specialsUsed: 0,
    ultimatesUsed: 0,
    wallBounces: 0,
  };
}

export function createFighterRuntime(
  slot: 0 | 1,
  def: FighterDefinition
): FighterRuntime {
  return {
    slot,
    def,
    x: slot === 0 ? -240 : 240,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    grounded: true,
    health: def.stats.maxHealth,
    recoverableHealth: def.stats.maxHealth,
    meter: 25,
    stun: 0,
    guardGauge: 100,
    state: 'intro',
    stateFrame: 0,
    currentMove: null,
    moveHitIds: new Set<number>(),
    moveHitsLanded: 0,
    hitstunFrames: 0,
    blockstunFrames: 0,
    invulnFrames: 0,
    dodgeCooldown: 0,
    parryWindow: 0,
    buffTimer: 0,
    buffType: 'none',
    comboCount: 0,
    comboDamage: 0,
    comboTimer: 0,
    wallBounceUsed: false,
    flashFrames: 0,
    flashColor: '#ffffff',
    airJumpsLeft: 1,
    lastMoveAdvantage: 0,
    roundsWon: 0,
    matchStats: emptyStats(),
  };
}

function boxesOverlap(a: RectBox, b: RectBox): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export class CombatEngine {
  public fighters: [FighterRuntime, FighterRuntime];
  public stage: StageDefinition;
  public rules: MatchRules;
  public training: TrainingConfig | null;
  public projectiles: ProjectileRuntime[] = [];
  public hazard: StageHazardRuntime;
  public callouts: CombatCallout[] = [];
  public particles = new ParticleSystem();
  public camera = new FightingCamera();
  public cinematic: CinematicState = {
    active: false,
    type: 'none',
    actorSlot: 0,
    title: '',
    subtitle: '',
    timer: 0,
    duration: 0,
  };

  public frame = 0;
  public roundNumber = 1;
  public roundTimerFrames = 99 * FPS;
  public hitstopFrames = 0;
  public slowMoFrames = 0;
  public slowMoDivider = 1;
  public phase: 'intro' | 'fighting' | 'roundOver' | 'matchOver' = 'intro';
  public phaseTimer = 0;
  public matchWinner: 0 | 1 | null = null;
  public lastFrameData: FrameDataSnapshot | null = null;
  public silentAudio = false;

  private nextProjId = 1;
  private nextCalloutId = 1;

  constructor(
    p1Def: FighterDefinition,
    p2Def: FighterDefinition,
    stage: StageDefinition,
    rules: MatchRules,
    training: TrainingConfig | null = null
  ) {
    this.stage = stage;
    this.rules = { ...rules };
    this.training = training;
    this.fighters = [
      createFighterRuntime(0, p1Def),
      createFighterRuntime(1, p2Def),
    ];
    this.hazard = {
      active: rules.stageHazards,
      x: 0,
      y: 0,
      cooldown: 0,
      triggeredBy: null,
      triggerTimer: 0,
      label: stage.hazardName,
    };
    this.startRound(1);
  }

  public swapFighter(slot: 0 | 1, def: FighterDefinition): void {
    const prevRounds = this.fighters[slot].roundsWon;
    const prevStats = this.fighters[slot].matchStats;
    const fresh = createFighterRuntime(slot, def);
    fresh.roundsWon = prevRounds;
    fresh.matchStats = prevStats;
    fresh.state = 'idle';
    fresh.x = slot === 0 ? -240 : 240;
    fresh.facing = slot === 0 ? 1 : -1;
    fresh.invulnFrames = 30;
    this.fighters[slot] = fresh;
    this.particles.spawnAuraBurst(fresh.x, fresh.y, def.visual.auraColor, 'star');
    this.addCallout(slot, `¡ENTRA ${def.shortName.toUpperCase()}!`, def.visual.accentColor);
  }

  public startRound(roundNum: number): void {
    this.roundNumber = roundNum;
    this.projectiles = [];
    this.callouts = [];
    this.particles.reset();
    this.camera.reset();
    this.hitstopFrames = 0;
    this.slowMoFrames = 0;
    this.roundTimerFrames =
      this.rules.roundTimeSeconds > 0 ? this.rules.roundTimeSeconds * FPS : -1;

    for (const f of this.fighters) {
      f.x = f.slot === 0 ? -240 : 240;
      f.y = GROUND_Y;
      f.vx = 0;
      f.vy = 0;
      f.facing = f.slot === 0 ? 1 : -1;
      f.grounded = true;
      f.health = f.def.stats.maxHealth;
      f.recoverableHealth = f.def.stats.maxHealth;
      f.stun = 0;
      f.guardGauge = 100;
      f.meter = this.training?.infiniteMeter ? 100 : Math.max(25, f.meter);
      f.currentMove = null;
      f.moveHitIds.clear();
      f.moveHitsLanded = 0;
      f.hitstunFrames = 0;
      f.blockstunFrames = 0;
      f.invulnFrames = 0;
      f.dodgeCooldown = 0;
      f.parryWindow = 0;
      f.buffTimer = 0;
      f.buffType = 'none';
      f.comboCount = 0;
      f.comboDamage = 0;
      f.comboTimer = 0;
      f.wallBounceUsed = false;
      f.airJumpsLeft = 1;
      f.state = this.training ? 'idle' : 'intro';
      f.stateFrame = 0;
    }

    this.hazard.cooldown = 0;
    this.hazard.triggerTimer = 0;
    this.hazard.triggeredBy = null;

    if (this.training) {
      this.phase = 'fighting';
      this.cinematic.active = false;
    } else {
      this.phase = 'intro';
      this.phaseTimer = 78;
      this.cinematic = {
        active: true,
        type: this.rules.isGrandFinal && roundNum === 1 ? 'finalBanner' : 'roundBanner',
        actorSlot: 0,
        title:
          this.rules.isGrandFinal && roundNum === 1
            ? 'GRAN FINAL'
            : `ROUND ${roundNum}`,
        subtitle: `${this.fighters[0].def.shortName} VS ${this.fighters[1].def.shortName}`,
        timer: 78,
        duration: 78,
      };
      this.sfx('roundStart');
    }
  }

  public resetTrainingPositions(preset: 'center' | 'leftCorner' | 'rightCorner'): void {
    this.projectiles = [];
    const [p1, p2] = this.fighters;
    if (preset === 'center') {
      p1.x = -190;
      p2.x = 190;
    } else if (preset === 'leftCorner') {
      p1.x = STAGE_LEFT + 170;
      p2.x = STAGE_LEFT + 60;
    } else {
      p1.x = STAGE_RIGHT - 170;
      p2.x = STAGE_RIGHT - 60;
    }
    for (const f of this.fighters) {
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.grounded = true;
      f.state = 'idle';
      f.stateFrame = 0;
      f.currentMove = null;
      f.hitstunFrames = 0;
      f.blockstunFrames = 0;
      f.health = f.def.stats.maxHealth;
      f.recoverableHealth = f.def.stats.maxHealth;
      f.stun = 0;
      f.comboCount = 0;
      f.comboDamage = 0;
    }
    this.updateFacing();
  }

  public step(inputs: [InputSnapshot, InputSnapshot]): void {
    this.frame++;

    // Slow motion divider for dramatic KO / Parry
    if (this.slowMoFrames > 0) {
      this.slowMoFrames--;
      if (this.frame % this.slowMoDivider !== 0) {
        this.particles.update();
        this.camera.update(
          this.fighters[0].x,
          this.fighters[0].y,
          this.fighters[1].x,
          this.fighters[1].y,
          this.cinematic.active
        );
        return;
      }
    }

    // Update callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life--;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }

    // Ultimate cinematic freeze
    if (this.cinematic.active && this.cinematic.type === 'ultimate') {
      this.cinematic.timer--;
      const actor = this.fighters[this.cinematic.actorSlot];
      this.camera.focusCinematic(actor.x, actor.y + 92, 1.48);
      this.particles.update();
      this.camera.update(
        this.fighters[0].x,
        this.fighters[0].y,
        this.fighters[1].x,
        this.fighters[1].y,
        true
      );
      if (this.cinematic.timer <= 0) {
        this.cinematic.active = false;
      }
      return;
    }

    // Hitstop freeze
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      this.particles.update();
      this.camera.update(
        this.fighters[0].x,
        this.fighters[0].y,
        this.fighters[1].x,
        this.fighters[1].y,
        this.cinematic.active
      );
      return;
    }

    // Intro / Round banner countdown
    if (this.phase === 'intro') {
      this.phaseTimer--;
      this.cinematic.timer = this.phaseTimer;
      for (const f of this.fighters) {
        f.stateFrame++;
      }
      if (this.phaseTimer === 24) {
        this.cinematic.title = '¡PELEA!';
        this.cinematic.subtitle = 'MULTIVERSE CLASH';
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fighting';
        this.cinematic.active = false;
        for (const f of this.fighters) {
          f.state = 'idle';
          f.stateFrame = 0;
        }
      }
      this.particles.update();
      this.camera.update(
        this.fighters[0].x,
        this.fighters[0].y,
        this.fighters[1].x,
        this.fighters[1].y,
        false
      );
      return;
    }

    if (this.phase === 'roundOver') {
      this.phaseTimer--;
      for (const f of this.fighters) {
        this.applyPhysicsOnly(f);
        f.stateFrame++;
      }
      this.particles.update();
      this.camera.update(
        this.fighters[0].x,
        this.fighters[0].y,
        this.fighters[1].x,
        this.fighters[1].y,
        this.cinematic.active
      );
      if (this.phaseTimer <= 0) {
        this.cinematic.active = false;
        const p1WonMatch = this.fighters[0].roundsWon >= this.rules.roundsToWin;
        const p2WonMatch = this.fighters[1].roundsWon >= this.rules.roundsToWin;
        if (p1WonMatch || p2WonMatch) {
          this.phase = 'matchOver';
          this.matchWinner = p1WonMatch ? 0 : 1;
        } else {
          this.startRound(this.roundNumber + 1);
        }
      }
      return;
    }

    if (this.phase === 'matchOver') {
      this.particles.update();
      return;
    }

    // Main fighting simulation
    this.updateFacing();

    // Update timer
    if (!this.training && this.roundTimerFrames > 0) {
      this.roundTimerFrames--;
      if (this.roundTimerFrames === 0) {
        this.resolveTimeOver();
        return;
      }
    }

    // Training auto-refill & infinite meter
    if (this.training) {
      for (const f of this.fighters) {
        if (this.training.infiniteMeter) {
          f.meter = 100;
        }
        if (
          this.training.autoRefillHealth &&
          f.state !== 'hitstun' &&
          f.state !== 'knockdown' &&
          f.state !== 'thrown' &&
          f.comboTimer <= 0
        ) {
          f.health = Math.min(f.def.stats.maxHealth, f.health + 22);
          f.recoverableHealth = Math.max(f.health, f.recoverableHealth);
        }
      }
    }

    // Stage hazard cooldown
    if (this.hazard.cooldown > 0) this.hazard.cooldown--;
    if (this.hazard.triggerTimer > 0) this.hazard.triggerTimer--;

    // Check simultaneous throw tech
    this.checkThrowTech(inputs);

    // Update each fighter
    this.updateFighter(this.fighters[0], this.fighters[1], inputs[0]);
    this.updateFighter(this.fighters[1], this.fighters[0], inputs[1]);

    // Pushbox separation
    this.resolvePushboxes();

    // Active attack hitboxes
    this.resolveMeleeHits(this.fighters[0], this.fighters[1]);
    this.resolveMeleeHits(this.fighters[1], this.fighters[0]);

    // Projectiles
    this.updateProjectiles();

    // Recoverable health decay & stun decay
    for (const f of this.fighters) {
      if (f.recoverableHealth > f.health) {
        f.recoverableHealth = Math.max(f.health, f.recoverableHealth - 1.6);
      }
      if (f.state !== 'hitstun' && f.state !== 'stunned' && f.stun > 0) {
        f.stun = Math.max(0, f.stun - 0.25);
      }
      if (f.state !== 'block' && f.guardGauge < 100) {
        f.guardGauge = Math.min(100, f.guardGauge + 0.3);
      }
      if (f.comboTimer > 0) {
        f.comboTimer--;
        if (f.comboTimer <= 0) {
          f.comboCount = 0;
          f.comboDamage = 0;
        }
      }
      if (f.flashFrames > 0) f.flashFrames--;
    }

    // Check KO
    if (!this.training) {
      if (this.fighters[0].health <= 0 || this.fighters[1].health <= 0) {
        this.resolveKO();
      }
    } else {
      for (const f of this.fighters) {
        if (f.health <= 0) {
          f.health = f.def.stats.maxHealth;
          f.recoverableHealth = f.def.stats.maxHealth;
        }
      }
    }

    this.particles.update();
    this.camera.update(
      this.fighters[0].x,
      this.fighters[0].y,
      this.fighters[1].x,
      this.fighters[1].y,
      this.cinematic.active
    );
  }

  private updateFacing(): void {
    const [p1, p2] = this.fighters;
    if (Math.abs(p1.x - p2.x) < 4) return;
    const p1ShouldFace: 1 | -1 = p1.x <= p2.x ? 1 : -1;
    const p2ShouldFace: 1 | -1 = p1ShouldFace === 1 ? -1 : 1;
    if (p1.grounded && p1.state !== 'attack' && p1.state !== 'dash' && p1.state !== 'backdash') {
      p1.facing = p1ShouldFace;
    }
    if (p2.grounded && p2.state !== 'attack' && p2.state !== 'dash' && p2.state !== 'backdash') {
      p2.facing = p2ShouldFace;
    }
  }

  private checkThrowTech(inputs: [InputSnapshot, InputSnapshot]): void {
    const [p1, p2] = this.fighters;
    const p1Throw =
      inputs[0].throwPressed || (inputs[0].lightPressed && inputs[0].mediumPressed);
    const p2Throw =
      inputs[1].throwPressed || (inputs[1].lightPressed && inputs[1].mediumPressed);
    if (
      p1Throw &&
      p2Throw &&
      Math.abs(p1.x - p2.x) < 120 &&
      p1.grounded &&
      p2.grounded
    ) {
      p1.vx = -p1.facing * 12;
      p2.vx = -p2.facing * 12;
      p1.state = 'idle';
      p2.state = 'idle';
      this.particles.spawnParryBurst((p1.x + p2.x) * 0.5, 90);
      this.addCallout(0, '¡ESCAPE DE AGARRE!', '#5ce1e6');
      this.addCallout(1, '¡ESCAPE DE AGARRE!', '#5ce1e6');
      this.sfx('parry');
      inputs[0].throwPressed = false;
      inputs[1].throwPressed = false;
    }
  }

  private updateFighter(
    f: FighterRuntime,
    opp: FighterRuntime,
    input: InputSnapshot
  ): void {
    f.stateFrame++;
    if (f.invulnFrames > 0) f.invulnFrames--;
    if (f.dodgeCooldown > 0) f.dodgeCooldown--;
    if (f.parryWindow > 0) f.parryWindow--;
    if (f.buffTimer > 0) {
      f.buffTimer--;
      if (f.buffTimer <= 0) f.buffType = 'none';
      if (f.buffTimer % 6 === 0) {
        this.particles.spawnAfterimage(f.x, f.y, f.facing, f.def.visual.auraColor, f.def.visual.bodyScale);
      }
    }

    // Just Parry activation on guard press
    if (
      input.guardPressed &&
      (f.state === 'idle' ||
        f.state === 'walkForward' ||
        f.state === 'walkBackward' ||
        f.state === 'crouch' ||
        f.state === 'block')
    ) {
      f.parryWindow = PARRY_WINDOW_FRAMES;
    }

    // Interactive Stage Hazard trigger
    if (
      this.rules.stageHazards &&
      input.stageInteractPressed &&
      this.hazard.cooldown <= 0 &&
      Math.abs(f.x - this.hazard.x) < 170 &&
      (f.state === 'idle' || f.state === 'walkForward' || f.state === 'walkBackward')
    ) {
      this.triggerStageHazard(f, opp);
    }

    // Handle locked states
    if (f.state === 'hitstun') {
      f.hitstunFrames--;
      this.applyPhysicsOnly(f);
      // Wall bounce check
      if (
        !f.grounded &&
        !f.wallBounceUsed &&
        Math.abs(f.vx) > 9 &&
        (f.x <= STAGE_LEFT + 34 || f.x >= STAGE_RIGHT - 34)
      ) {
        f.wallBounceUsed = true;
        f.vx = f.x <= STAGE_LEFT + 34 ? 10.5 : -10.5;
        f.vy = Math.max(f.vy, 11.5);
        f.hitstunFrames = Math.max(f.hitstunFrames, 26);
        this.hitstopFrames = 7;
        this.camera.addShake(14);
        this.particles.spawnWallBounce(f.x, f.y + 80);
        this.addCallout(opp.slot, '¡REBOTE DE MURO!', '#ff9f1c');
        opp.matchStats.wallBounces++;
        this.sfx('wallBounce');
      }
      if (f.hitstunFrames <= 0) {
        if (!f.grounded) {
          // Air recovery tech if holding any attack or jump
          if (input.up || input.light || input.dodge) {
            f.state = 'jump';
            f.vy = 8;
            f.vx = -f.facing * 6;
            f.invulnFrames = 14;
            this.addCallout(f.slot, 'RECUPERACIÓN', '#70e000');
          }
        } else {
          f.state = 'idle';
          f.stateFrame = 0;
          f.wallBounceUsed = false;
        }
      }
      return;
    }

    if (f.state === 'knockdown') {
      this.applyPhysicsOnly(f);
      if (f.grounded && f.stateFrame > 34) {
        f.state = 'wakeup';
        f.stateFrame = 0;
        f.invulnFrames = WAKEUP_INVULN_FRAMES;
        f.wallBounceUsed = false;
        // Wakeup roll if holding left/right
        if (input.left) f.vx = -9;
        else if (input.right) f.vx = 9;
      }
      return;
    }

    if (f.state === 'wakeup') {
      this.applyPhysicsOnly(f);
      if (f.stateFrame >= 14) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'stunned') {
      f.vx *= 0.85;
      this.applyPhysicsOnly(f);
      if (f.stateFrame >= STUN_DURATION_FRAMES) {
        f.stun = 0;
        f.state = 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'block') {
      f.blockstunFrames--;
      f.vx *= 0.82;
      this.applyPhysicsOnly(f);
      if (f.blockstunFrames <= 0) {
        f.state = input.down ? 'crouch' : 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'parrySuccess') {
      f.vx *= 0.8;
      this.applyPhysicsOnly(f);
      if (f.stateFrame >= 8) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'dash' || f.state === 'backdash') {
      if (f.stateFrame % 3 === 0) {
        this.particles.spawnAfterimage(
          f.x,
          f.y,
          f.facing,
          f.def.visual.accentColor,
          f.def.visual.bodyScale
        );
      }
      this.applyPhysicsOnly(f);
      if (f.stateFrame >= DODGE_DURATION_FRAMES) {
        f.vx *= 0.4;
        f.state = 'idle';
        f.stateFrame = 0;
      }
      return;
    }

    // Attacking state & cancel routes
    if (f.state === 'attack' && f.currentMove) {
      const m = f.currentMove;
      const total = m.startup + m.active + m.recovery;

      // Apply move velocity during startup/active
      if (m.moveVelocity && f.stateFrame === m.startup) {
        const speedMult = f.buffType === 'speed' ? 1.25 : 1;
        f.vx = f.facing * m.moveVelocity.x * speedMult;
        if (m.moveVelocity.y !== 0) {
          f.vy = m.moveVelocity.y;
          f.grounded = false;
        }
      }

      // Trigger special non-melee behaviors at startup frame
      if (f.stateFrame === m.startup) {
        this.executeMoveStartupEffect(f, opp, m);
      }

      // Invulnerability window
      if (
        m.invulnFrames &&
        f.stateFrame >= m.invulnFrames[0] &&
        f.stateFrame <= m.invulnFrames[1]
      ) {
        f.invulnFrames = Math.max(f.invulnFrames, 2);
      }

      // Check combo cancels after hit/block
      if (f.moveHitsLanded > 0 && f.stateFrame >= m.startup) {
        // Jump cancel off launcher!
        if (m.id === 'launcher' && input.upPressed) {
          f.state = 'jump';
          f.currentMove = null;
          f.stateFrame = 0;
          f.grounded = false;
          f.vy = f.def.stats.jumpForce * 1.06;
          f.vx = f.facing * 5.2;
          this.sfx('jump');
          return;
        }
        const cancelMove = this.pickRequestedMove(f, input, m.cancelInto);
        if (cancelMove) {
          this.startMove(f, cancelMove);
          return;
        }
      }

      this.applyPhysicsOnly(f);
      if (f.stateFrame >= total) {
        f.currentMove = null;
        f.state = f.grounded ? 'idle' : 'jump';
        f.stateFrame = 0;
      }
      return;
    }

    // Actionable neutral / jump states!
    // 1. Check attacks first
    const requested = this.pickRequestedMove(f, input);
    if (requested) {
      this.startMove(f, requested);
      return;
    }

    // 2. Dodge / Dash
    if (
      (input.dodgePressed || input.dashForwardPressed || input.dashBackPressed) &&
      f.dodgeCooldown <= 0 &&
      f.grounded
    ) {
      const forward =
        input.dashForwardPressed ||
        (input.dodgePressed &&
          ((f.facing === 1 && !input.left) || (f.facing === -1 && !input.right)));
      f.state = forward ? 'dash' : 'backdash';
      f.stateFrame = 0;
      f.invulnFrames = DODGE_INVULN_FRAMES;
      f.dodgeCooldown = DODGE_COOLDOWN_FRAMES;
      const spd = f.def.stats.dashSpeed * (f.buffType === 'speed' ? 1.2 : 1);
      f.vx = (forward ? f.facing : -f.facing) * spd;
      this.particles.spawnDust(f.x, 0, 7);
      this.sfx('dash');
      return;
    }

    // 3. Jump / Double Jump
    if (input.upPressed) {
      if (f.grounded) {
        f.grounded = false;
        f.vy = f.def.stats.jumpForce;
        f.state = 'jump';
        f.stateFrame = 0;
        const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        f.vx = moveX * f.def.stats.walkSpeed * 1.1;
        this.particles.spawnDust(f.x, 0, 6);
        this.sfx('jump');
        return;
      } else if (f.airJumpsLeft > 0) {
        f.airJumpsLeft--;
        f.vy = f.def.stats.jumpForce * 0.88;
        const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        f.vx = moveX * f.def.stats.walkSpeed * 1.15;
        this.particles.spawnAuraBurst(f.x, f.y, f.def.visual.accentColor, 'spark');
        this.sfx('jump');
      }
    }

    // 4. Horizontal walk / crouch
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedMult = f.buffType === 'speed' ? 1.22 : 1;

    if (f.grounded) {
      if (input.down) {
        f.state = 'crouch';
        f.vx *= 0.7;
      } else if (moveDir !== 0) {
        const isForward = moveDir === f.facing;
        f.state = isForward ? 'walkForward' : 'walkBackward';
        f.vx = moveDir * f.def.stats.walkSpeed * speedMult * (isForward ? 1 : 0.82);
      } else {
        f.state = 'idle';
        f.vx *= 0.72;
      }
    } else {
      // Air drift control
      if (moveDir !== 0) {
        f.vx += moveDir * 0.42;
        const maxAir = f.def.stats.walkSpeed * 1.3;
        f.vx = Math.max(-maxAir, Math.min(maxAir, f.vx));
      }
    }

    this.applyPhysicsOnly(f);
  }

  private pickRequestedMove(
    f: FighterRuntime,
    input: InputSnapshot,
    allowedCancels?: MoveId[]
  ): MoveId | null {
    const canPick = (id: MoveId): boolean => {
      if (allowedCancels && !allowedCancels.includes(id)) return false;
      const move = f.def.moves[id];
      if (!move) return false;
      return f.meter >= move.meterCost;
    };

    // Ultimate (100 meter)
    if (
      (input.ultimatePressed || (input.specialPressed && input.heavyPressed)) &&
      canPick('ultimate')
    ) {
      return 'ultimate';
    }

    // Throw (grounded)
    if (
      f.grounded &&
      (input.throwPressed || (input.lightPressed && input.mediumPressed)) &&
      canPick('throw')
    ) {
      return 'throw';
    }

    // Directional Specials
    if (input.specialPressed) {
      if (!f.grounded && canPick('specialAir')) return 'specialAir';
      if (input.down && canPick('specialDown')) return 'specialDown';
      const holdingForward =
        (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
      if (holdingForward && canPick('specialForward')) return 'specialForward';
      if (canPick('specialNeutral')) return 'specialNeutral';
    }

    // Aerial Normals
    if (!f.grounded) {
      if (input.heavyPressed && canPick('airHeavy')) return 'airHeavy';
      if (input.mediumPressed && canPick('airMedium')) return 'airMedium';
      if (input.lightPressed && canPick('airLight')) return 'airLight';
      return null;
    }

    // Grounded Normals (Down+H = Launcher!)
    if (input.heavyPressed) {
      if (input.down && canPick('launcher')) return 'launcher';
      if (canPick('heavy')) return 'heavy';
    }
    if (input.mediumPressed) {
      if (input.down && canPick('crouchMedium')) return 'crouchMedium';
      if (canPick('medium')) return 'medium';
    }
    if (input.lightPressed) {
      if (input.down && canPick('crouchLight')) return 'crouchLight';
      if (canPick('light')) return 'light';
    }
    return null;
  }

  private startMove(f: FighterRuntime, moveId: MoveId): void {
    const move = f.def.moves[moveId];
    if (!move) return;

    f.meter = Math.max(0, f.meter - move.meterCost);
    f.state = 'attack';
    f.stateFrame = 0;
    f.currentMove = move;
    f.moveHitIds.clear();
    f.moveHitsLanded = 0;
    if (f.grounded && !move.moveVelocity) {
      f.vx *= 0.35;
    }

    if (moveId.startsWith('special')) {
      f.matchStats.specialsUsed++;
      this.sfx('special');
    }

    if (moveId === 'ultimate') {
      f.matchStats.ultimatesUsed++;
      this.cinematic = {
        active: true,
        type: 'ultimate',
        actorSlot: f.slot,
        title: move.cinematicBanner || move.name.toUpperCase(),
        subtitle: `${f.def.name} · ULTIMATE`,
        timer: 42,
        duration: 42,
      };
      this.particles.flash(f.def.visual.auraColor, 0.6);
      this.particles.spawnAuraBurst(f.x, f.y, f.def.visual.auraColor, 'star');
      this.sfx('ultimate');
    }
  }

  private executeMoveStartupEffect(
    f: FighterRuntime,
    opp: FighterRuntime,
    move: MoveData
  ): void {
    if (move.kind === 'projectile' && move.projectile) {
      const p = move.projectile;
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        x: f.x + f.facing * 52,
        y: f.y + 84,
        vx: f.facing * p.speed,
        vy: p.gravity ? 4.5 : 0,
        radius: p.radius,
        damage: move.damage,
        chipDamage: move.chipDamage,
        stunDamage: move.stunDamage,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        knockbackX: move.knockbackX,
        launchY: move.launchY,
        spec: p,
        life: p.duration ?? 95,
        maxLife: p.duration ?? 95,
        hitCount: 0,
        maxHits: p.multiHit ?? 1,
      });
      this.particles.spawnAuraBurst(
        f.x + f.facing * 45,
        f.y + 20,
        p.color,
        p.shape === 'triangle' ? 'triangle' : 'spark'
      );
    } else if (move.kind === 'beam' && move.projectile) {
      const p = move.projectile;
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        x: f.x + f.facing * 44,
        y: f.y + 86,
        vx: f.facing * 0.01,
        vy: 0,
        radius: p.radius,
        damage: move.damage,
        chipDamage: move.chipDamage,
        stunDamage: move.stunDamage,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        knockbackX: move.knockbackX,
        launchY: move.launchY,
        spec: p,
        life: move.active + 6,
        maxLife: move.active + 6,
        hitCount: 0,
        maxHits: p.multiHit ?? 4,
        isBeam: true,
        beamWidth: 520,
      });
      this.camera.addShake(11);
      this.particles.flash(p.color, 0.25);
    } else if (move.kind === 'teleport') {
      this.particles.spawnAuraBurst(f.x, f.y, f.def.visual.auraColor, 'spark');
      const targetX = opp.x - opp.facing * 92;
      f.x = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, targetX));
      f.y = opp.y;
      f.facing = f.x <= opp.x ? 1 : -1;
      this.particles.spawnAuraBurst(f.x, f.y, f.def.visual.accentColor, 'star');
      this.addCallout(f.slot, '¡TELETRANSPORTE!', f.def.visual.accentColor);
    } else if (move.kind === 'buff') {
      f.buffTimer = 280;
      f.buffType =
        f.def.id === 'jean-grey'
          ? 'phoenix'
          : f.def.id === 'goku' || f.def.id === 'sonic'
            ? 'super'
            : f.def.id === 'bowser' || f.def.id === 'doctor-doom'
              ? 'armor'
              : 'power';
      f.meter = Math.min(100, f.meter + 15);
      this.particles.spawnAuraBurst(f.x, f.y, f.def.visual.auraColor, 'star');
      this.addCallout(f.slot, `¡${move.name.toUpperCase()}!`, f.def.visual.auraColor);
    } else if (move.kind === 'reflector') {
      // Reflect any opposing projectiles in front of the fighter!
      for (const proj of this.projectiles) {
        if (proj.ownerSlot !== f.slot && !proj.isBeam && Math.abs(proj.x - f.x) < 130) {
          proj.ownerSlot = f.slot;
          proj.vx = -proj.vx * 1.35;
          proj.damage = Math.round(proj.damage * 1.25);
          this.particles.spawnParryBurst(proj.x, proj.y);
          this.addCallout(f.slot, '¡REFLEJO!', '#ffd166');
          this.sfx('parry');
        }
      }
    } else if (move.kind === 'ultimate' && move.projectile) {
      // Ultimates with projectiles/beams spawn massive energy
      const p = move.projectile;
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        x: f.x + f.facing * 50,
        y: f.y + 88,
        vx: p.shape === 'beam' ? f.facing * 0.01 : f.facing * p.speed,
        vy: 0,
        radius: p.radius,
        damage: Math.round(move.damage * 0.32),
        chipDamage: Math.round(move.chipDamage * 0.35),
        stunDamage: 18,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        knockbackX: move.knockbackX,
        launchY: move.launchY,
        spec: p,
        life: p.shape === 'beam' ? 28 : 85,
        maxLife: p.shape === 'beam' ? 28 : 85,
        hitCount: 0,
        maxHits: p.multiHit ?? 5,
        isBeam: p.shape === 'beam',
        beamWidth: 700,
      });
    }
  }

  private triggerStageHazard(actor: FighterRuntime, opp: FighterRuntime): void {
    this.hazard.cooldown = 360;
    this.hazard.triggeredBy = actor.slot;
    this.hazard.triggerTimer = 40;
    this.camera.addShake(13);
    this.particles.spawnAuraBurst(this.hazard.x, 40, this.stage.accentColor, 'star');
    this.addCallout(actor.slot, `¡${this.stage.hazardName.toUpperCase()}!`, this.stage.accentColor);
    this.sfx('special');

    if (this.stage.hazardEffect === 'boost') {
      actor.meter = Math.min(100, actor.meter + 25);
      actor.buffTimer = 200;
      actor.buffType = 'speed';
      return;
    }

    if (Math.abs(opp.x - this.hazard.x) < 280 && opp.invulnFrames <= 0) {
      const dmg = 75;
      opp.health = Math.max(0, opp.health - dmg);
      opp.state = 'hitstun';
      opp.stateFrame = 0;
      opp.hitstunFrames = 26;
      opp.vx = (opp.x >= this.hazard.x ? 1 : -1) * 11;
      opp.vy = this.stage.hazardEffect === 'bounce' ? 14 : 9;
      opp.grounded = false;
      this.particles.spawnHitSpark(opp.x, opp.y + 85, this.stage.accentColor, true);
      this.particles.spawnDamageNumber(opp.x, opp.y, `-${dmg}`, this.stage.accentColor);
      this.sfx('heavyHit');
    }
  }

  private applyPhysicsOnly(f: FighterRuntime): void {
    f.x += f.vx;
    if (!f.grounded || f.vy > 0) {
      f.y += f.vy;
      f.vy -= f.def.stats.gravity;
      if (f.y <= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.grounded = true;
        f.airJumpsLeft = 1;
        this.particles.spawnDust(f.x, 0, 5);
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateFrame = 0;
        } else if (f.state === 'attack' && f.currentMove?.id.startsWith('air')) {
          f.currentMove = null;
          f.state = 'idle';
          f.stateFrame = 0;
        }
      }
    } else {
      f.vx *= 0.88;
    }

    // Stage wall clamps
    if (f.x < STAGE_LEFT + 30) {
      f.x = STAGE_LEFT + 30;
    } else if (f.x > STAGE_RIGHT - 30) {
      f.x = STAGE_RIGHT - 30;
    }
  }

  private resolvePushboxes(): void {
    const [p1, p2] = this.fighters;
    if (Math.abs(p1.y - p2.y) > 105) return;
    const minDist = FIGHTER_PUSH_WIDTH * ((p1.def.visual.widthScale + p2.def.visual.widthScale) * 0.5);
    const dx = p2.x - p1.x;
    const absDx = Math.abs(dx);
    if (absDx < minDist) {
      const push = (minDist - absDx) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      p1.x = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, p1.x - dir * push));
      p2.x = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, p2.x + dir * push));
    }
  }

  public getHurtbox(f: FighterRuntime): RectBox {
    const w = FIGHTER_HURT_WIDTH * f.def.visual.widthScale;
    const h =
      (f.state === 'crouch' ? FIGHTER_CROUCH_HEIGHT : FIGHTER_STAND_HEIGHT) *
      f.def.visual.bodyScale;
    return {
      x: f.x - w * 0.5,
      y: f.y,
      w,
      h,
    };
  }

  public getActiveHitbox(f: FighterRuntime): RectBox | null {
    if (f.state !== 'attack' || !f.currentMove) return null;
    const m = f.currentMove;
    if (m.kind === 'projectile' || m.kind === 'beam' || m.kind === 'buff' || m.kind === 'teleport') {
      return null;
    }
    if (f.stateFrame < m.startup || f.stateFrame >= m.startup + m.active) {
      return null;
    }
    const hb = m.hitbox;
    const centerX = f.x + f.facing * hb.offsetX;
    return {
      x: centerX - hb.width * 0.5,
      y: f.y + hb.offsetY,
      w: hb.width,
      h: hb.height,
    };
  }

  private resolveMeleeHits(attacker: FighterRuntime, defender: FighterRuntime): void {
    const move = attacker.currentMove;
    if (!move) return;
    const hitbox = this.getActiveHitbox(attacker);
    if (!hitbox) return;

    // Multi-hit cadence
    const maxHits = move.multiHits ?? 1;
    const hitSlice = Math.max(1, Math.floor(move.active / maxHits));
    const currentHitToken = Math.floor((attacker.stateFrame - move.startup) / hitSlice);
    if (attacker.moveHitIds.has(currentHitToken)) return;

    if (defender.invulnFrames > 0) return;

    const hurtbox = this.getHurtbox(defender);
    if (!boxesOverlap(hitbox, hurtbox)) return;

    attacker.moveHitIds.add(currentHitToken);
    attacker.moveHitsLanded++;

    this.applyHit(attacker, defender, move, (hitbox.x + hitbox.w * 0.5 + defender.x) * 0.5, hitbox.y + hitbox.h * 0.5, maxHits);
  }

  private applyHit(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    move: MoveData,
    hitX: number,
    hitY: number,
    hitDivider = 1
  ): void {
    // Check defender counter stance
    if (
      defender.state === 'attack' &&
      defender.currentMove?.kind === 'counter' &&
      defender.stateFrame >= defender.currentMove.startup &&
      defender.stateFrame <= defender.currentMove.startup + defender.currentMove.active
    ) {
      defender.invulnFrames = 20;
      this.particles.spawnParryBurst(hitX, hitY);
      this.addCallout(defender.slot, `¡CONTRAATAQUE!`, '#ffd166');
      this.sfx('parry');
      const counterDmg = Math.round(defender.currentMove.damage);
      attacker.health = Math.max(0, attacker.health - counterDmg);
      attacker.state = 'hitstun';
      attacker.stateFrame = 0;
      attacker.hitstunFrames = 28;
      attacker.currentMove = null;
      attacker.vx = -attacker.facing * 12;
      attacker.vy = 8;
      attacker.grounded = false;
      this.particles.spawnDamageNumber(attacker.x, attacker.y, `-${counterDmg}`, '#ffd166');
      return;
    }

    // Check Just Parry!
    if (defender.parryWindow > 0 && !move.unblockable && move.kind !== 'commandGrab') {
      defender.parryWindow = 0;
      defender.state = 'parrySuccess';
      defender.stateFrame = 0;
      defender.invulnFrames = 14;
      defender.meter = Math.min(100, defender.meter + 18);
      defender.matchStats.parries++;
      this.hitstopFrames = 10;
      this.slowMoFrames = 10;
      this.slowMoDivider = 2;
      this.particles.spawnParryBurst(hitX, hitY);
      this.addCallout(defender.slot, '¡PARRY PERFECTO!', '#00f5ff');
      this.sfx('parry');
      return;
    }

    // Check Guard (block)
    const isGuarding = this.isDefenderBlocking(defender, move);
    if (isGuarding) {
      const chip = Math.max(0, Math.round(move.chipDamage / hitDivider));
      defender.health = Math.max(1, defender.health - chip); // chip never KOs
      defender.state = 'block';
      defender.stateFrame = 0;
      defender.blockstunFrames = move.blockstun;
      defender.vx = attacker.facing * Math.max(4, move.knockbackX * 0.55);
      defender.guardGauge = Math.max(0, defender.guardGauge - move.stunDamage * 0.45);
      attacker.meter = Math.min(100, attacker.meter + move.meterGain * 0.5);
      defender.meter = Math.min(100, defender.meter + 5);
      this.hitstopFrames = Math.max(3, Math.floor(move.hitstop * 0.65));
      this.particles.spawnHitSpark(hitX, hitY, '#70c4ff', false, true);
      this.sfx('block');

      const remainingAttacker = Math.max(
        0,
        move.startup + move.active + move.recovery - attacker.stateFrame
      );
      this.recordFrameData(move, chip, attacker.comboDamage, 100, move.blockstun - remainingAttacker);

      // Guard Break!
      if (defender.guardGauge <= 0) {
        defender.guardGauge = 100;
        defender.state = 'stunned';
        defender.stateFrame = 0;
        this.addCallout(attacker.slot, '¡GUARDIA ROTA!', '#ff4d6d');
        this.camera.addShake(14);
      }
      return;
    }

    // Check Armor frames on defender (e.g., Bowser / Doom / buff armor)
    const hasArmor =
      (defender.buffType === 'armor' ||
        (defender.state === 'attack' &&
          defender.currentMove?.armorFrames &&
          defender.stateFrame >= defender.currentMove.armorFrames[0] &&
          defender.stateFrame <= defender.currentMove.armorFrames[1])) &&
      move.kind !== 'commandGrab' &&
      move.id !== 'ultimate';

    // Counter hit detection
    const isCounterHit =
      defender.state === 'attack' &&
      defender.currentMove !== null &&
      defender.stateFrame < defender.currentMove.startup;

    if (isCounterHit) {
      attacker.matchStats.counterHits++;
      this.addCallout(attacker.slot, '¡COUNTER!', '#ff3355');
    }

    // Combo tracking & scaling
    const isContinuingCombo =
      defender.state === 'hitstun' ||
      defender.state === 'stunned' ||
      attacker.comboTimer > 0;
    attacker.comboCount = isContinuingCombo ? attacker.comboCount + 1 : 1;
    attacker.comboTimer = COMBO_DECAY_FRAMES;

    const scaling = Math.max(
      MIN_COMBO_SCALING,
      1 - (attacker.comboCount - 1) * 0.085
    );
    const powerMult =
      attacker.buffType === 'power' ||
      attacker.buffType === 'phoenix' ||
      attacker.buffType === 'super'
        ? 1.22
        : 1;
    const counterMult = isCounterHit ? 1.2 : 1;

    const rawDamage = (move.damage / hitDivider) * scaling * powerMult * counterMult;
    const finalDamage = Math.max(4, Math.round(rawDamage));

    defender.health = Math.max(0, defender.health - finalDamage);
    attacker.comboDamage = isContinuingCombo
      ? attacker.comboDamage + finalDamage
      : finalDamage;
    attacker.matchStats.damageDealt += finalDamage;
    if (attacker.comboCount > attacker.matchStats.maxCombo) {
      attacker.matchStats.maxCombo = attacker.comboCount;
    }
    if (move.id === 'throw' || move.kind === 'commandGrab') {
      attacker.matchStats.throwsLanded++;
      this.addCallout(attacker.slot, '¡AGARRE!', '#ffd166');
      this.sfx('throw');
    }

    attacker.meter = Math.min(100, attacker.meter + move.meterGain / hitDivider);
    defender.meter = Math.min(100, defender.meter + Math.round(finalDamage * 0.09));

    // Visual feedback
    const isHeavy =
      finalDamage >= 70 ||
      move.id === 'heavy' ||
      move.id === 'launcher' ||
      move.id === 'ultimate';
    defender.flashFrames = isHeavy ? 8 : 4;
    defender.flashColor = isCounterHit ? '#ff2a54' : '#ffffff';
    this.particles.spawnHitSpark(hitX, hitY, attacker.def.visual.accentColor, isHeavy, false);
    this.particles.spawnDamageNumber(
      defender.x,
      defender.y,
      `-${finalDamage}`,
      isCounterHit ? '#ff4d6d' : isHeavy ? '#ffd166' : '#ffffff'
    );

    if (hasArmor) {
      this.addCallout(defender.slot, '¡ARMADURA!', '#a0c4ff');
      this.hitstopFrames = 4;
      this.sfx('block');
      return;
    }

    // Apply hitstun / launch / knockdown / stun
    defender.currentMove = null;
    defender.stun = Math.min(100, defender.stun + move.stunDamage / hitDivider);
    const weightMod = 100 / defender.def.stats.weight;

    if (defender.stun >= 100 && defender.health > 0) {
      defender.state = 'stunned';
      defender.stateFrame = 0;
      defender.vx = attacker.facing * 5;
      this.addCallout(attacker.slot, '¡ATURDIDO!', '#ffe66d');
    } else if (move.knockdown) {
      defender.state = 'knockdown';
      defender.stateFrame = 0;
      defender.vx = attacker.facing * move.knockbackX * weightMod;
      defender.vy = Math.max(7, move.launchY * weightMod);
      defender.grounded = false;
    } else {
      defender.state = 'hitstun';
      defender.stateFrame = 0;
      defender.hitstunFrames = move.hitstun + (isCounterHit ? 6 : 0);
      defender.vx = attacker.facing * move.knockbackX * weightMod;
      if (move.launchY > 0 || !defender.grounded) {
        defender.vy = Math.max(move.launchY * weightMod, !defender.grounded ? 6.5 : 0);
        defender.grounded = false;
      }
      if (move.wallBounce) {
        defender.vx = attacker.facing * Math.max(13, move.knockbackX);
        defender.vy = Math.max(defender.vy, 7);
        defender.grounded = false;
      }
    }

    this.hitstopFrames = move.hitstop + (isCounterHit ? 4 : 0);
    this.camera.addShake(isHeavy ? 13 : 5);
    this.sfx(isHeavy ? 'heavyHit' : 'lightHit');

    const remainingAttacker = Math.max(
      0,
      move.startup + move.active + move.recovery - attacker.stateFrame
    );
    const adv = move.hitstun - remainingAttacker;
    attacker.lastMoveAdvantage = adv;
    this.recordFrameData(
      move,
      finalDamage,
      attacker.comboDamage,
      Math.round(scaling * 100),
      adv
    );
  }

  private isDefenderBlocking(defender: FighterRuntime, move: MoveData): boolean {
    if (move.unblockable || move.kind === 'commandGrab' || move.id === 'throw') {
      return false;
    }
    if (
      defender.state !== 'walkBackward' &&
      defender.state !== 'block' &&
      defender.state !== 'crouch' &&
      !(defender.parryWindow > 0)
    ) {
      return false;
    }
    // Check training dummy guard behavior
    if (this.training && defender.slot === 1) {
      if (this.training.dummyBehavior === 'guard_all') return true;
      if (
        this.training.dummyBehavior === 'guard_after_first' &&
        this.fighters[0].comboCount >= 1
      ) {
        return true;
      }
    }
    if (defender.state === 'crouch' && move.isOverhead) return false;
    if (defender.state === 'walkBackward' && move.isLow) return false;
    return defender.state === 'walkBackward' || defender.state === 'block';
  }

  private updateProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life--;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const attacker = this.fighters[p.ownerSlot];
      const defender = this.fighters[p.ownerSlot === 0 ? 1 : 0];

      if (!p.isBeam) {
        // Optional homing steer
        if (p.spec.homing) {
          const dy = defender.y + 80 - p.y;
          p.vy += Math.sign(dy) * 0.25;
          p.vy = Math.max(-5, Math.min(5, p.vy));
        }
        if (p.spec.gravity) {
          p.vy -= p.spec.gravity;
          if (p.y < 14) {
            p.y = 14;
            p.vy = Math.abs(p.vy) * 0.72;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < STAGE_LEFT - 120 || p.x > STAGE_RIGHT + 120) {
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Beam stays anchored to caster
        p.x = attacker.x + attacker.facing * 44;
        p.y = attacker.y + 86;
      }

      // Check collision with defender
      if (defender.invulnFrames > 0) continue;

      const projBox: RectBox = p.isBeam
        ? {
            x: attacker.facing === 1 ? p.x : p.x - (p.beamWidth ?? 520),
            y: p.y - p.radius,
            w: p.beamWidth ?? 520,
            h: p.radius * 2,
          }
        : {
            x: p.x - p.radius,
            y: p.y - p.radius,
            w: p.radius * 2,
            h: p.radius * 2,
          };

      const hurt = this.getHurtbox(defender);
      if (boxesOverlap(projBox, hurt)) {
        if (p.isBeam && p.life % 5 !== 0) continue;
        p.hitCount++;

        const syntheticMove: MoveData = {
          id: 'specialNeutral',
          name: 'Proyectil',
          description: '',
          kind: p.isBeam ? 'beam' : 'projectile',
          startup: 1,
          active: 1,
          recovery: 1,
          damage: p.damage,
          chipDamage: p.chipDamage,
          stunDamage: p.stunDamage,
          meterGain: 6,
          meterCost: 0,
          hitstun: p.hitstun,
          blockstun: p.blockstun,
          hitstop: p.isBeam ? 3 : 5,
          knockbackX: p.knockbackX,
          launchY: p.launchY,
          hitbox: { offsetX: 0, offsetY: 0, width: 0, height: 0 },
          visualStyle: 'ki',
        };

        this.applyHit(attacker, defender, syntheticMove, defender.x, defender.y + 82, 1);

        if (!p.isBeam && !p.spec.pierce && p.hitCount >= p.maxHits) {
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private resolveKO(): void {
    const [p1, p2] = this.fighters;
    let winner: 0 | 1;
    if (p1.health > p2.health) {
      winner = 0;
    } else if (p2.health > p1.health) {
      winner = 1;
    } else {
      winner = 0; // Double KO tiebreaker favors P1
    }
    const loser = winner === 0 ? p2 : p1;
    const champ = this.fighters[winner];
    champ.roundsWon++;
    champ.state = 'victory';
    champ.stateFrame = 0;
    loser.state = 'defeat';
    loser.stateFrame = 0;
    loser.vx = -loser.facing * 12;
    loser.vy = 11;
    loser.grounded = false;

    this.phase = 'roundOver';
    this.phaseTimer = 115;
    this.slowMoFrames = 38;
    this.slowMoDivider = 3;
    this.camera.addShake(22);
    this.particles.flash('#ffffff', 0.72);
    this.particles.spawnAuraBurst(loser.x, loser.y + 60, '#ff3b30', 'star');
    this.cinematic = {
      active: true,
      type: 'ko',
      actorSlot: winner,
      title: '¡K.O.!',
      subtitle: `${champ.def.name} GANA EL ROUND`,
      timer: 115,
      duration: 115,
    };
    this.sfx('ko');
  }

  private resolveTimeOver(): void {
    const [p1, p2] = this.fighters;
    const p1Pct = p1.health / p1.def.stats.maxHealth;
    const p2Pct = p2.health / p2.def.stats.maxHealth;
    const winner: 0 | 1 = p1Pct >= p2Pct ? 0 : 1;
    const champ = this.fighters[winner];
    const loser = this.fighters[winner === 0 ? 1 : 0];
    champ.roundsWon++;
    champ.state = 'victory';
    loser.state = 'defeat';

    this.phase = 'roundOver';
    this.phaseTimer = 100;
    this.cinematic = {
      active: true,
      type: 'ko',
      actorSlot: winner,
      title: '¡TIEMPO!',
      subtitle: `${champ.def.name} GANA POR VIDA`,
      timer: 100,
      duration: 100,
    };
    this.sfx('ko');
  }

  public addCallout(slot: 0 | 1, text: string, color: string): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      slot,
      text,
      color,
      life: 52,
      maxLife: 52,
    });
  }

  private recordFrameData(
    move: MoveData,
    damage: number,
    comboDamage: number,
    scalingPercent: number,
    advantage: number
  ): void {
    this.lastFrameData = {
      moveName: move.name,
      startup: move.startup,
      active: move.active,
      recovery: move.recovery,
      damage,
      comboDamage,
      scalingPercent,
      advantage,
    };
  }

  private sfx(
    kind: Parameters<typeof audioEngine.playSfx>[0]
  ): void {
    if (!this.silentAudio) {
      audioEngine.playSfx(kind);
    }
  }

  public getMatchResult(): MatchResultSummary | null {
    if (this.phase !== 'matchOver' || this.matchWinner === null) return null;
    return {
      winnerSlot: this.matchWinner,
      p1Rounds: this.fighters[0].roundsWon,
      p2Rounds: this.fighters[1].roundsWon,
      p1Stats: { ...this.fighters[0].matchStats },
      p2Stats: { ...this.fighters[1].matchStats },
      p1FighterId: this.fighters[0].def.id,
      p2FighterId: this.fighters[1].def.id,
      stageId: this.stage.id,
      totalFrames: this.frame,
    };
  }
}
