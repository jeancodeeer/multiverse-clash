import type { AIPersonality, InputSnapshot } from '../types/combat';
import type { DifficultyLevel, DummyBehavior } from '../types/modes';
import type { CombatEngine } from './combat';
import { createEmptyInput } from './input';

interface DifficultyTuning {
  reactionDelay: number;
  guardAccuracy: number;
  parryChance: number;
  comboExtendChance: number;
  antiAirChance: number;
  ultimatePunishChance: number;
  idlePauseRate: number;
}

const DIFFICULTY_TUNING: Record<DifficultyLevel, DifficultyTuning> = {
  facil: {
    reactionDelay: 22,
    guardAccuracy: 0.25,
    parryChance: 0.02,
    comboExtendChance: 0.25,
    antiAirChance: 0.15,
    ultimatePunishChance: 0.35,
    idlePauseRate: 0.38,
  },
  normal: {
    reactionDelay: 12,
    guardAccuracy: 0.55,
    parryChance: 0.12,
    comboExtendChance: 0.58,
    antiAirChance: 0.45,
    ultimatePunishChance: 0.65,
    idlePauseRate: 0.16,
  },
  dificil: {
    reactionDelay: 6,
    guardAccuracy: 0.78,
    parryChance: 0.24,
    comboExtendChance: 0.82,
    antiAirChance: 0.72,
    ultimatePunishChance: 0.85,
    idlePauseRate: 0.06,
  },
  competitivo: {
    reactionDelay: 3,
    guardAccuracy: 0.9,
    parryChance: 0.38,
    comboExtendChance: 0.94,
    antiAirChance: 0.88,
    ultimatePunishChance: 0.96,
    idlePauseRate: 0.01,
  },
};

export class FighterAIController {
  private cooldown = 0;
  private holdBlockFrames = 0;
  private strafeDir: -1 | 0 | 1 = 0;
  private strafeTimer = 0;
  private comboStep = 0;

  public computeInput(
    engine: CombatEngine,
    slot: 0 | 1,
    difficulty: DifficultyLevel,
    personalityOverride: AIPersonality | 'auto' = 'auto'
  ): InputSnapshot {
    const input = createEmptyInput();
    const self = engine.fighters[slot];
    const opp = engine.fighters[slot === 0 ? 1 : 0];
    const tuning = DIFFICULTY_TUNING[difficulty];
    const profile = self.def.aiProfile;
    const personality =
      personalityOverride === 'auto' ? profile.personality : personalityOverride;

    const dx = opp.x - self.x;
    const dist = Math.abs(dx);
    const dirToOpp: -1 | 1 = dx >= 0 ? 1 : -1;
    const towardRight = dirToOpp === 1;

    const setForward = () => {
      if (towardRight) input.right = true;
      else input.left = true;
    };
    const setBackward = () => {
      if (towardRight) input.left = true;
      else input.right = true;
    };

    if (this.cooldown > 0) this.cooldown--;
    if (this.holdBlockFrames > 0) {
      this.holdBlockFrames--;
      setBackward();
      input.guard = true;
      return input;
    }

    // 1. Contextual Defense: react to incoming projectiles or nearby attacks
    const incomingProj = engine.projectiles.find(
      (p) =>
        p.ownerSlot !== slot &&
        Math.abs(p.x - self.x) < 175 &&
        Math.sign(p.vx || dirToOpp) !== dirToOpp
    );

    const oppAttackingClose =
      opp.state === 'attack' &&
      opp.currentMove !== null &&
      dist < (opp.currentMove.hitbox.width + 115);

    if (incomingProj || oppAttackingClose) {
      const defBoost = personality === 'defensiva' ? 0.16 : personality === 'agresiva' ? -0.14 : 0;
      const roll = Math.random();
      if (roll < tuning.parryChance + (personality === 'competitiva' ? 0.1 : 0)) {
        input.guard = true;
        input.guardPressed = true;
        this.cooldown = tuning.reactionDelay;
        return input;
      }
      if (roll < tuning.guardAccuracy + defBoost) {
        setBackward();
        input.guard = true;
        if (opp.currentMove?.isLow) input.down = true;
        this.holdBlockFrames = 10 + Math.floor(Math.random() * 10);
        return input;
      }
      if (incomingProj && self.grounded && Math.random() < 0.4) {
        input.up = true;
        input.upPressed = true;
        setForward();
        return input;
      }
    }

    // 2. Active Combo Continuation (cancel L -> M -> H -> Special -> Ultimate!)
    if (self.state === 'attack' && self.moveHitsLanded > 0 && self.currentMove) {
      if (Math.random() < tuning.comboExtendChance) {
        const cur = self.currentMove.id;
        if (cur === 'light') {
          input.medium = true;
          input.mediumPressed = true;
          return input;
        }
        if (cur === 'medium' || cur === 'crouchMedium') {
          if (Math.random() < 0.45 && self.grounded) {
            input.down = true;
            input.heavy = true;
            input.heavyPressed = true;
          } else {
            input.heavy = true;
            input.heavyPressed = true;
          }
          return input;
        }
        if (cur === 'launcher' && self.grounded) {
          input.up = true;
          input.upPressed = true;
          setForward();
          return input;
        }
        if (cur === 'heavy') {
          if (self.meter >= 100 && Math.random() < tuning.ultimatePunishChance) {
            input.ultimate = true;
            input.ultimatePressed = true;
          } else {
            setForward();
            input.special = true;
            input.specialPressed = true;
          }
          return input;
        }
        if (cur === 'airLight') {
          input.medium = true;
          input.mediumPressed = true;
          return input;
        }
        if (cur === 'airMedium') {
          input.heavy = true;
          input.heavyPressed = true;
          return input;
        }
      }
      return input;
    }

    // 3. Airborne attack follow-up
    if (!self.grounded && dist < 135 && opp.y > 20 && this.cooldown <= 0) {
      if (this.comboStep % 2 === 0) {
        input.light = true;
        input.lightPressed = true;
      } else {
        input.heavy = true;
        input.heavyPressed = true;
      }
      this.comboStep++;
      this.cooldown = 7;
      return input;
    }

    // 4. Anti-air awareness when opponent jumps in
    if (
      !opp.grounded &&
      opp.y > 55 &&
      dist < 160 &&
      self.grounded &&
      this.cooldown <= 0 &&
      Math.random() < tuning.antiAirChance
    ) {
      input.down = true;
      input.heavy = true;
      input.heavyPressed = true;
      this.cooldown = tuning.reactionDelay + 6;
      return input;
    }

    // 5. Ultimate punish when opponent is stunned, recovering, or mid-range
    if (
      self.meter >= 100 &&
      dist < 360 &&
      this.cooldown <= 0 &&
      (opp.state === 'stunned' ||
        opp.state === 'hitstun' ||
        Math.random() < tuning.ultimatePunishChance * 0.12)
    ) {
      input.ultimate = true;
      input.ultimatePressed = true;
      this.cooldown = 24;
      return input;
    }

    // 6. Stage hazard interaction if near center and opponent in range
    if (
      engine.rules.stageHazards &&
      engine.hazard.cooldown <= 0 &&
      Math.abs(self.x - engine.hazard.x) < 130 &&
      Math.abs(opp.x - engine.hazard.x) < 250 &&
      Math.random() < 0.04
    ) {
      input.stageInteract = true;
      input.stageInteractPressed = true;
      this.cooldown = 18;
      return input;
    }

    // 7. Decision making based on distance & fighter personality
    if (this.cooldown <= 0 && Math.random() > tuning.idlePauseRate) {
      const preferred =
        personality === 'agresiva'
          ? Math.min(profile.preferredRange, 115)
          : personality === 'defensiva'
            ? Math.max(profile.preferredRange, 280)
            : profile.preferredRange;

      // Close range: throw vs block, fast light confirm, or mixup
      if (dist < 98) {
        const roll = Math.random();
        if (opp.state === 'block' && roll < profile.throwRate + 0.3) {
          input.throwBtn = true;
          input.throwPressed = true;
        } else if (roll < 0.48) {
          input.light = true;
          input.lightPressed = true;
        } else if (roll < 0.72) {
          input.down = true;
          input.medium = true;
          input.mediumPressed = true;
        } else if (roll < 0.88) {
          input.down = true;
          input.special = true;
          input.specialPressed = true;
        } else {
          input.dodge = true;
          input.dodgePressed = true;
          setBackward();
        }
        this.cooldown = tuning.reactionDelay + 4;
        return input;
      }

      // Mid range: pokes, forward specials, dash-ins
      if (dist < 220) {
        const roll = Math.random();
        if (roll < 0.34) {
          input.medium = true;
          input.mediumPressed = true;
        } else if (roll < 0.58) {
          setForward();
          input.special = true;
          input.specialPressed = true;
        } else if (roll < 0.75) {
          input.heavy = true;
          input.heavyPressed = true;
        } else if (roll < 0.88 && personality !== 'defensiva') {
          input.dodge = true;
          input.dodgePressed = true;
          setForward();
        } else {
          input.special = true;
          input.specialPressed = true;
        }
        this.cooldown = tuning.reactionDelay + 8;
        return input;
      }

      // Long range: projectiles, buffs, or approach
      if (dist >= 220) {
        const roll = Math.random();
        if (roll < profile.projectileRate) {
          input.special = true;
          input.specialPressed = true;
          this.cooldown = tuning.reactionDelay + 16;
          return input;
        }
        if (roll < profile.projectileRate + 0.16 && self.buffTimer <= 0) {
          input.down = true;
          input.special = true;
          input.specialPressed = true;
          this.cooldown = tuning.reactionDelay + 18;
          return input;
        }
        if (dist > preferred + 60 && roll < 0.78) {
          input.dodge = true;
          input.dodgePressed = true;
          setForward();
          this.cooldown = tuning.reactionDelay + 10;
          return input;
        }
      }
    }

    // 8. Footsies / spacing movement
    this.strafeTimer--;
    if (this.strafeTimer <= 0) {
      const targetRange =
        personality === 'agresiva'
          ? 85
          : personality === 'defensiva'
            ? 290
            : profile.preferredRange;
      if (dist > targetRange + 45) {
        this.strafeDir = dirToOpp;
      } else if (dist < targetRange - 55 && personality === 'defensiva') {
        this.strafeDir = (dirToOpp * -1) as -1 | 1;
      } else {
        this.strafeDir = Math.random() < 0.65 ? dirToOpp : 0;
      }
      this.strafeTimer = 14 + Math.floor(Math.random() * 18);
    }

    if (this.strafeDir === 1) input.right = true;
    else if (this.strafeDir === -1) input.left = true;

    return input;
  }

  public computeDummyInput(
    engine: CombatEngine,
    behavior: DummyBehavior
  ): InputSnapshot {
    if (behavior === 'ai_active') {
      return this.computeInput(engine, 1, 'normal', 'equilibrada');
    }
    const input = createEmptyInput();
    const self = engine.fighters[1];
    const opp = engine.fighters[0];

    switch (behavior) {
      case 'stand':
        break;
      case 'crouch':
        input.down = true;
        break;
      case 'guard_all':
        if (self.facing === 1) input.left = true;
        else input.right = true;
        input.guard = true;
        break;
      case 'guard_after_first':
        if (opp.comboCount >= 1) {
          if (self.facing === 1) input.left = true;
          else input.right = true;
          input.guard = true;
        }
        break;
      case 'jump':
        if (self.grounded && engine.frame % 48 === 0) {
          input.up = true;
          input.upPressed = true;
        }
        break;
      case 'counter_attack':
        if (self.state === 'block' || (self.state === 'idle' && Math.abs(self.x - opp.x) < 120 && engine.frame % 36 === 0)) {
          input.light = true;
          input.lightPressed = true;
        }
        break;
    }
    return input;
  }
}
