import { audioEngine } from '../engine/audio';
import type { InputManager } from '../engine/input';
import type { KeyBindings } from '../types/modes';

export function isTouchCapableDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches
  );
}

export function createTouchControlsOverlay(
  input: InputManager,
  slot: 0 | 1 = 0
): HTMLElement {
  const overlay = document.createElement('div');
  overlay.className = 'touch-controls-overlay';
  overlay.innerHTML = `
    <div class="touch-left-zone">
      <div class="touch-dpad" id="touch-dpad">
        <div class="dpad-center-dot"></div>
        <button class="dpad-btn dpad-up" data-act="up" type="button" aria-label="Saltar">▲</button>
        <button class="dpad-btn dpad-left" data-act="left" type="button" aria-label="Izquierda">◀</button>
        <button class="dpad-btn dpad-right" data-act="right" type="button" aria-label="Derecha">▶</button>
        <button class="dpad-btn dpad-down" data-act="down" type="button" aria-label="Agachar">▼</button>
      </div>
      <div class="touch-left-sub">
        <button class="t-pill t-guard" data-act="guard" type="button">🛡 PARRY</button>
        <button class="t-pill t-dodge" data-act="dodge" type="button">💨 ESQUIVA</button>
      </div>
    </div>

    <div class="touch-right-zone">
      <div class="touch-top-utils">
        <button class="t-pill t-throw" data-act="throwBtn" type="button">AGARRE</button>
        <button class="t-pill t-stage" data-act="stageInteract" type="button">⚡ ESC</button>
        <button class="t-pill t-ult" data-act="ultimate" type="button">★ ULT</button>
      </div>
      <div class="touch-arcade-grid">
        <button class="t-btn t-light" data-act="light" type="button"><span>L</span><small>Ligero</small></button>
        <button class="t-btn t-medium" data-act="medium" type="button"><span>M</span><small>Medio</small></button>
        <button class="t-btn t-heavy" data-act="heavy" type="button"><span>H</span><small>Pesado</small></button>
        <button class="t-btn t-special" data-act="special" type="button"><span>S</span><small>Especial</small></button>
      </div>
    </div>
  `;

  // Smooth thumb-slide virtual D-Pad supporting diagonal & continuous directional changes
  const dpad = overlay.querySelector<HTMLElement>('#touch-dpad');
  const activeDpadPointers = new Set<number>();

  const updateDpadFromPoint = (clientX: number, clientY: number) => {
    if (!dpad) return;
    const rect = dpad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const deadzone = rect.width * 0.14;

    const left = dx < -deadzone;
    const right = dx > deadzone;
    const up = dy < -deadzone * 1.1;
    const down = dy > deadzone * 1.1;

    input.setVirtualButton(slot, 'left', left);
    input.setVirtualButton(slot, 'right', right);
    input.setVirtualButton(slot, 'up', up);
    input.setVirtualButton(slot, 'down', down);

    dpad.querySelector('.dpad-left')?.classList.toggle('pressed', left);
    dpad.querySelector('.dpad-right')?.classList.toggle('pressed', right);
    dpad.querySelector('.dpad-up')?.classList.toggle('pressed', up);
    dpad.querySelector('.dpad-down')?.classList.toggle('pressed', down);
  };

  const releaseDpad = () => {
    input.setVirtualButton(slot, 'left', false);
    input.setVirtualButton(slot, 'right', false);
    input.setVirtualButton(slot, 'up', false);
    input.setVirtualButton(slot, 'down', false);
    dpad?.querySelectorAll('.dpad-btn').forEach((b) => b.classList.remove('pressed'));
  };

  if (dpad) {
    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audioEngine.unlock();
      activeDpadPointers.add(e.pointerId);
      dpad.setPointerCapture?.(e.pointerId);
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    dpad.addEventListener('pointermove', (e) => {
      if (!activeDpadPointers.has(e.pointerId)) return;
      e.preventDefault();
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    const endDpad = (e: PointerEvent) => {
      if (!activeDpadPointers.has(e.pointerId)) return;
      activeDpadPointers.delete(e.pointerId);
      if (activeDpadPointers.size === 0) releaseDpad();
    };
    dpad.addEventListener('pointerup', endDpad);
    dpad.addEventListener('pointercancel', endDpad);
    dpad.addEventListener('lostpointercapture', () => {
      activeDpadPointers.clear();
      releaseDpad();
    });
  }

  // Independent multi-touch action buttons (L, M, H, S, Guard, Dodge, Throw, Ultimate, Stage)
  overlay
    .querySelectorAll<HTMLButtonElement>('.t-btn, .t-pill')
    .forEach((btn) => {
      const action = btn.dataset.act as keyof KeyBindings;
      const pointers = new Set<number>();

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audioEngine.unlock();
        pointers.add(e.pointerId);
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('pressed');
        input.setVirtualButton(slot, action, true);
      });

      const release = (e: PointerEvent) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.delete(e.pointerId);
        if (pointers.size === 0) {
          btn.classList.remove('pressed');
          input.setVirtualButton(slot, action, false);
        }
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', () => {
        pointers.clear();
        btn.classList.remove('pressed');
        input.setVirtualButton(slot, action, false);
      });
    });

  return overlay;
}
