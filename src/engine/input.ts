import type { InputHistoryEntry, InputSnapshot } from '../types/combat';
import type { KeyBindings } from '../types/modes';
import { DEFAULT_P1_KEYS, DEFAULT_P2_KEYS } from './constants';

export function createEmptyInput(): InputSnapshot {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    medium: false,
    heavy: false,
    special: false,
    guard: false,
    dodge: false,
    throwBtn: false,
    ultimate: false,
    stageInteract: false,
    lightPressed: false,
    mediumPressed: false,
    heavyPressed: false,
    specialPressed: false,
    guardPressed: false,
    dodgePressed: false,
    throwPressed: false,
    ultimatePressed: false,
    upPressed: false,
    stageInteractPressed: false,
    dashForwardPressed: false,
    dashBackPressed: false,
  };
}

interface TapTracker {
  lastLeftFrame: number;
  lastRightFrame: number;
  prevLeft: boolean;
  prevRight: boolean;
}

export class InputManager {
  private keysDown = new Set<string>();
  private virtualDown: [Set<keyof KeyBindings>, Set<keyof KeyBindings>] = [
    new Set<keyof KeyBindings>(),
    new Set<keyof KeyBindings>(),
  ];
  private bindings: [KeyBindings, KeyBindings] = [
    { ...DEFAULT_P1_KEYS },
    { ...DEFAULT_P2_KEYS },
  ];
  private prevState: [InputSnapshot, InputSnapshot] = [
    createEmptyInput(),
    createEmptyInput(),
  ];
  private tapTrackers: [TapTracker, TapTracker] = [
    { lastLeftFrame: -99, lastRightFrame: -99, prevLeft: false, prevRight: false },
    { lastLeftFrame: -99, lastRightFrame: -99, prevLeft: false, prevRight: false },
  ];
  public history: [InputHistoryEntry[], InputHistoryEntry[]] = [[], []];
  private frameCounter = 0;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor() {
    this.boundKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          e.preventDefault();
        }
      }
      this.keysDown.add(e.code);
    };
    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keysDown.delete(e.code);
    };
    this.boundBlur = () => {
      this.keysDown.clear();
      this.virtualDown[0].clear();
      this.virtualDown[1].clear();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeyDown);
      window.addEventListener('keyup', this.boundKeyUp);
      window.addEventListener('blur', this.boundBlur);
    }
  }

  public setBindings(p1: KeyBindings, p2: KeyBindings): void {
    this.bindings = [{ ...p1 }, { ...p2 }];
  }

  public setVirtualButton(
    slot: 0 | 1,
    action: keyof KeyBindings,
    pressed: boolean
  ): void {
    if (pressed) {
      this.virtualDown[slot].add(action);
    } else {
      this.virtualDown[slot].delete(action);
    }
  }

  public clearVirtual(slot: 0 | 1): void {
    this.virtualDown[slot].clear();
  }

  public clearState(): void {
    this.keysDown.clear();
    this.virtualDown[0].clear();
    this.virtualDown[1].clear();
    this.prevState = [createEmptyInput(), createEmptyInput()];
    this.history = [[], []];
  }

  public destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeyDown);
      window.removeEventListener('keyup', this.boundKeyUp);
      window.removeEventListener('blur', this.boundBlur);
    }
  }

  public sample(slot: 0 | 1, facing: 1 | -1): InputSnapshot {
    this.frameCounter++;
    const b = this.bindings[slot];
    const v = this.virtualDown[slot];
    const prev = this.prevState[slot];
    const gp = this.sampleGamepad(slot);

    const left = this.keysDown.has(b.left) || v.has('left') || gp.left;
    const right = this.keysDown.has(b.right) || v.has('right') || gp.right;
    const up = this.keysDown.has(b.up) || v.has('up') || gp.up;
    const down = this.keysDown.has(b.down) || v.has('down') || gp.down;
    const light = this.keysDown.has(b.light) || v.has('light') || gp.light;
    const medium = this.keysDown.has(b.medium) || v.has('medium') || gp.medium;
    const heavy = this.keysDown.has(b.heavy) || v.has('heavy') || gp.heavy;
    const special = this.keysDown.has(b.special) || v.has('special') || gp.special;
    const guard = this.keysDown.has(b.guard) || v.has('guard') || gp.guard;
    const dodge = this.keysDown.has(b.dodge) || v.has('dodge') || gp.dodge;
    const throwBtn = this.keysDown.has(b.throwBtn) || v.has('throwBtn') || gp.throwBtn;
    const ultimate = this.keysDown.has(b.ultimate) || v.has('ultimate') || gp.ultimate;
    const stageInteract =
      this.keysDown.has(b.stageInteract) || v.has('stageInteract') || gp.stageInteract;

    const tap = this.tapTrackers[slot];
    let doubleLeft = false;
    let doubleRight = false;

    if (left && !tap.prevLeft) {
      if (this.frameCounter - tap.lastLeftFrame <= 14) {
        doubleLeft = true;
        tap.lastLeftFrame = -99;
      } else {
        tap.lastLeftFrame = this.frameCounter;
      }
    }
    if (right && !tap.prevRight) {
      if (this.frameCounter - tap.lastRightFrame <= 14) {
        doubleRight = true;
        tap.lastRightFrame = -99;
      } else {
        tap.lastRightFrame = this.frameCounter;
      }
    }
    tap.prevLeft = left;
    tap.prevRight = right;

    const dashForwardPressed = facing === 1 ? doubleRight : doubleLeft;
    const dashBackPressed = facing === 1 ? doubleLeft : doubleRight;

    const snap: InputSnapshot = {
      left,
      right,
      up,
      down,
      light,
      medium,
      heavy,
      special,
      guard,
      dodge,
      throwBtn,
      ultimate,
      stageInteract,
      lightPressed: light && !prev.light,
      mediumPressed: medium && !prev.medium,
      heavyPressed: heavy && !prev.heavy,
      specialPressed: special && !prev.special,
      guardPressed: guard && !prev.guard,
      dodgePressed: dodge && !prev.dodge,
      throwPressed: throwBtn && !prev.throwBtn,
      ultimatePressed: ultimate && !prev.ultimate,
      upPressed: up && !prev.up,
      stageInteractPressed: stageInteract && !prev.stageInteract,
      dashForwardPressed,
      dashBackPressed,
    };

    this.recordHistory(slot, snap);
    this.prevState[slot] = snap;
    return snap;
  }

  private sampleGamepad(slot: 0 | 1): {
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
    light: boolean;
    medium: boolean;
    heavy: boolean;
    special: boolean;
    guard: boolean;
    dodge: boolean;
    throwBtn: boolean;
    ultimate: boolean;
    stageInteract: boolean;
  } {
    const empty = {
      left: false,
      right: false,
      up: false,
      down: false,
      light: false,
      medium: false,
      heavy: false,
      special: false,
      guard: false,
      dodge: false,
      throwBtn: false,
      ultimate: false,
      stageInteract: false,
    };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return empty;
    const pads = navigator.getGamepads();
    const gp = pads[slot];
    if (!gp) return empty;
    const axX = gp.axes[0] ?? 0;
    const axY = gp.axes[1] ?? 0;
    return {
      left: axX < -0.45 || Boolean(gp.buttons[14]?.pressed),
      right: axX > 0.45 || Boolean(gp.buttons[15]?.pressed),
      up: axY < -0.55 || Boolean(gp.buttons[12]?.pressed),
      down: axY > 0.45 || Boolean(gp.buttons[13]?.pressed),
      light: Boolean(gp.buttons[2]?.pressed),
      medium: Boolean(gp.buttons[3]?.pressed),
      heavy: Boolean(gp.buttons[1]?.pressed),
      special: Boolean(gp.buttons[0]?.pressed),
      guard: Boolean(gp.buttons[4]?.pressed),
      dodge: Boolean(gp.buttons[6]?.pressed),
      throwBtn: Boolean(gp.buttons[5]?.pressed),
      ultimate: Boolean(gp.buttons[7]?.pressed),
      stageInteract: Boolean(gp.buttons[8]?.pressed),
    };
  }

  private recordHistory(slot: 0 | 1, snap: InputSnapshot): void {
    const buttons: string[] = [];
    if (snap.lightPressed) buttons.push('L');
    if (snap.mediumPressed) buttons.push('M');
    if (snap.heavyPressed) buttons.push('H');
    if (snap.specialPressed) buttons.push('S');
    if (snap.guardPressed) buttons.push('G');
    if (snap.dodgePressed) buttons.push('E');
    if (snap.throwPressed) buttons.push('AG');
    if (snap.ultimatePressed) buttons.push('ULT');
    if (snap.stageInteractPressed) buttons.push('ESC');

    let dir = '•';
    if (snap.up && snap.left) dir = '↖';
    else if (snap.up && snap.right) dir = '↗';
    else if (snap.down && snap.left) dir = '↙';
    else if (snap.down && snap.right) dir = '↘';
    else if (snap.up) dir = '↑';
    else if (snap.down) dir = '↓';
    else if (snap.left) dir = '←';
    else if (snap.right) dir = '→';

    const list = this.history[slot];
    const last = list[0];
    if (buttons.length > 0 || (dir !== '•' && (!last || last.dir !== dir))) {
      list.unshift({ dir, buttons, frame: this.frameCounter });
      if (list.length > 14) list.pop();
    }
  }
}
