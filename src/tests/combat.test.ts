import { describe, expect, it } from 'vitest';
import { getAllFighters, getFighterById } from '../data/fighters';
import { getStageById, STAGES } from '../data/stages';
import { FighterAIController } from '../engine/ai';
import { CombatEngine } from '../engine/combat';
import { createEmptyInput, InputManager } from '../engine/input';
import { verifyAccessPin } from '../ui/pinGate';

const baseRules = {
  roundsToWin: 2 as const,
  roundTimeSeconds: 99 as const,
  difficulty: 'normal' as const,
  aiPersonality: 'auto' as const,
  stageHazards: true,
};

function skipIntro(engine: CombatEngine): void {
  const empty = createEmptyInput();
  for (let i = 0; i < 85; i++) {
    engine.step([empty, empty]);
  }
}

describe('Multiverse Clash Roster & Stages Integrity', () => {
  it('loads all 52 modular fighters including Backrooms, DC, Valve, Rosalia, FNAF, Toy Story, Squid Game, Clawd, Incredibles, and official Greko/Vance full-body sprites', () => {
    const fighters = getAllFighters();
    expect(fighters.length).toBeGreaterThanOrEqual(52);

    const ids = new Set(fighters.map((f) => f.id));
    expect(ids.size).toBe(fighters.length);

    for (const f of fighters) {
      expect(f.moves.specialNeutral.name.length).toBeGreaterThan(0);
      expect(f.moves.specialForward.name.length).toBeGreaterThan(0);
      expect(f.moves.specialDown.name.length).toBeGreaterThan(0);
      expect(f.moves.specialAir.name.length).toBeGreaterThan(0);
      expect(f.moves.ultimate.meterCost).toBe(100);
    }

    const greko = getFighterById('greko');
    const vance = getFighterById('vance');
    const kanye = getFighterById('kanye-west');
    expect(greko.visual.portraitImageUrl).toMatch(/^data:image\/webp;base64,/);
    expect(vance.visual.portraitImageUrl).toMatch(/^data:image\/webp;base64,/);
    expect(greko.visual.spriteSet?.idle).toMatch(/^data:image\/webp;base64,/);
    expect(vance.visual.spriteSet?.idle).toMatch(/^data:image\/webp;base64,/);
    expect(kanye.visual.portraitImageUrl).toMatch(/^data:image\/webp;base64,/);
    expect(greko.visual.headStyle).toBe('gecko');
    expect(vance.visual.headStyle).toBe('fox');

    for (const reqId of [
      'woody',
      'buzz-lightyear',
      'player-456',
      'squid-guard',
      'tyler-the-creator',
      'clawd',
      'mr-incredible',
      'elastigirl',
      'frozone',
      'freddy-fazbear',
      'bonnie',
      'chica',
      'foxy',
      'golden-freddy',
      'springtrap',
      'bacteria',
      'partygoer',
      'batman',
      'superman',
      'joker',
      'gordon-freeman',
      'chell',
      'heavy-tf2',
      'rosalia',
    ]) {
      expect(ids.has(reqId)).toBe(true);
    }
    expect(getFighterById('clawd').visual.isClawd).toBe(true);
  });

  it('loads all 22 interactive stages across universes', () => {
    expect(STAGES.length).toBe(22);
    expect(getStageById('grove-street').name).toContain('Grove Street');
    expect(getStageById('notakuna-aula').name).toContain('Notakuna');
    expect(getStageById('studio-31-minutos').name).toContain('31 Minutos');
    expect(getStageById('andys-room').name).toContain('Andy');
    expect(getStageById('squid-yard').name).toContain('Luz Roja');
    expect(getStageById('nomanisan').name).toContain('Nomanisan');
    expect(getStageById('claude-terminal').name).toContain('Claude');
    expect(getStageById('fnaf-office').name).toContain('Freddy');
    expect(getStageById('backrooms-level0').name).toContain('Backrooms');
    expect(getStageById('gotham-city').name).toContain('Gotham');
    expect(getStageById('aperture-lab').name).toContain('Aperture');
  });
});

describe('Combat Engine Real Mechanics', () => {
  it('connects melee attacks, deals damage, builds meter, and chains L -> M combos', () => {
    const engine = new CombatEngine(
      getFighterById('jean-grey'),
      getFighterById('goku'),
      getStageById('grove-street'),
      baseRules
    );
    engine.silentAudio = true;
    skipIntro(engine);

    // Put fighters within close melee distance
    engine.fighters[0].x = -40;
    engine.fighters[1].x = 40;
    const initialHp = engine.fighters[1].health;

    // Press Light
    const atk1 = createEmptyInput();
    atk1.light = true;
    atk1.lightPressed = true;
    engine.step([atk1, createEmptyInput()]);

    for (let i = 0; i < 10; i++) {
      engine.step([createEmptyInput(), createEmptyInput()]);
    }
    expect(engine.fighters[1].health).toBeLessThan(initialHp);
    expect(engine.fighters[0].comboCount).toBeGreaterThanOrEqual(1);

    // Cancel into Medium
    const atk2 = createEmptyInput();
    atk2.medium = true;
    atk2.mediumPressed = true;
    engine.step([atk2, createEmptyInput()]);
    for (let i = 0; i < 16; i++) {
      engine.step([createEmptyInput(), createEmptyInput()]);
    }
    expect(engine.fighters[0].comboCount).toBeGreaterThanOrEqual(2);
  });

  it('executes Just Parry with 0 damage and meter gain', () => {
    const engine = new CombatEngine(
      getFighterById('vance'),
      getFighterById('greko'),
      getStageById('notakuna-aula'),
      baseRules
    );
    engine.silentAudio = true;
    skipIntro(engine);

    engine.fighters[0].x = -42;
    engine.fighters[1].x = 42;
    const p2Hp = engine.fighters[1].health;
    const p2Meter = engine.fighters[1].meter;

    const p1Atk = createEmptyInput();
    p1Atk.light = true;
    p1Atk.lightPressed = true;
    const p2Parry = createEmptyInput();
    p2Parry.guard = true;
    p2Parry.guardPressed = true;

    engine.step([p1Atk, p2Parry]);
    for (let i = 0; i < 10; i++) {
      engine.step([createEmptyInput(), createEmptyInput()]);
    }

    expect(engine.fighters[1].health).toBe(p2Hp);
    expect(engine.fighters[1].meter).toBeGreaterThan(p2Meter);
    expect(engine.fighters[1].matchStats.parries).toBeGreaterThanOrEqual(1);
  });

  it('launches projectiles and triggers beams accurately', () => {
    const engine = new CombatEngine(
      getFighterById('goku'),
      getFighterById('doctor-doom'),
      getStageById('budokai'),
      baseRules
    );
    engine.silentAudio = true;
    skipIntro(engine);

    const hpBefore = engine.fighters[1].health;
    const beamIn = createEmptyInput();
    beamIn.special = true;
    beamIn.specialPressed = true;
    engine.step([beamIn, createEmptyInput()]);

    for (let i = 0; i < 40; i++) {
      engine.step([createEmptyInput(), createEmptyInput()]);
    }
    expect(engine.fighters[1].health).toBeLessThan(hpBefore);
  });

  it('completes a full AI vs AI match (Jean Grey vs Goku in Grove Street) cleanly', () => {
    const engine = new CombatEngine(
      getFighterById('jean-grey'),
      getFighterById('goku'),
      getStageById('grove-street'),
      { ...baseRules, roundsToWin: 1 }
    );
    engine.silentAudio = true;
    const ai1 = new FighterAIController();
    const ai2 = new FighterAIController();

    let frames = 0;
    while (engine.phase !== 'matchOver' && frames < 60 * 110) {
      const i1 = ai1.computeInput(engine, 0, 'dificil', 'agresiva');
      const i2 = ai2.computeInput(engine, 1, 'dificil', 'agresiva');
      engine.step([i1, i2]);
      frames++;
    }

    const res = engine.getMatchResult();
    expect(res).not.toBeNull();
    expect(res!.p1Stats.damageDealt + res!.p2Stats.damageDealt).toBeGreaterThan(0);
  });
});

describe('Access PIN Gate & iPhone Touch Controls', () => {
  it('unlocks only with PIN 6767 and rejects invalid codes', () => {
    expect(verifyAccessPin('6767')).toBe(true);
    expect(verifyAccessPin('0000')).toBe(false);
    expect(verifyAccessPin('1234')).toBe(false);
    expect(verifyAccessPin('6768')).toBe(false);
    expect(verifyAccessPin('')).toBe(false);
  });

  it('samples virtual touch buttons with clean edge triggers', () => {
    const im = new InputManager();
    im.setVirtualButton(0, 'light', true);
    im.setVirtualButton(0, 'right', true);
    const snap1 = im.sample(0, 1);
    expect(snap1.light).toBe(true);
    expect(snap1.lightPressed).toBe(true);
    expect(snap1.right).toBe(true);

    const snap2 = im.sample(0, 1);
    expect(snap2.light).toBe(true);
    expect(snap2.lightPressed).toBe(false);

    im.clearVirtual(0);
    const snap3 = im.sample(0, 1);
    expect(snap3.light).toBe(false);
    expect(snap3.right).toBe(false);
    im.destroy();
  });
});
