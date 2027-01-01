import { APP_ICON_DATA_URL } from '../assets/appIcon';
import { audioEngine } from '../engine/audio';

const SESSION_KEY = 'multiverse_clash_unlocked_v1';

// Deterministic salted hash so the PIN is not stored verbatim in plain text
function hashPin(pin: string): string {
  const salted = `mc-salt-v1::${pin}::multiverse`;
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

// Precomputed salted digest for access PIN
const EXPECTED_PIN_HASH = '75aace8b2ff1fa33';

export function verifyAccessPin(input: string): boolean {
  return hashPin(input.trim()) === EXPECTED_PIN_HASH;
}

export function isSessionUnlocked(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) === EXPECTED_PIN_HASH;
  } catch {
    return false;
  }
}

export function setSessionUnlocked(unlocked: boolean): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (unlocked) {
      sessionStorage.setItem(SESSION_KEY, EXPECTED_PIN_HASH);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore private browsing storage errors
  }
}

export function renderPinGate(root: HTMLElement, onUnlock: () => void): void {
  let code = '';
  let errorMsg = '';
  let shaking = false;

  const submit = () => {
    if (verifyAccessPin(code)) {
      audioEngine.unlock();
      audioEngine.playSfx('uiConfirm');
      setSessionUnlocked(true);
      window.removeEventListener('keydown', onKeyDown);
      onUnlock();
    } else {
      audioEngine.unlock();
      audioEngine.playSfx('block');
      errorMsg = 'Contraseña incorrecta. Intenta de nuevo.';
      code = '';
      shaking = true;
      render();
      window.setTimeout(() => {
        shaking = false;
      }, 360);
    }
  };

  const pushDigit = (d: string) => {
    if (code.length >= 4) return;
    audioEngine.unlock();
    audioEngine.playSfx('uiClick');
    errorMsg = '';
    code += d;
    render();
    if (code.length === 4) {
      window.setTimeout(submit, 120);
    }
  };

  const popDigit = () => {
    if (code.length === 0) return;
    audioEngine.playSfx('uiClick');
    code = code.slice(0, -1);
    errorMsg = '';
    render();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      pushDigit(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      popDigit();
    } else if (e.key === 'Enter' && code.length > 0) {
      e.preventDefault();
      submit();
    }
  };

  const render = () => {
    root.innerHTML = `
      <div class="screen pin-screen">
        <div class="pin-card ${shaking ? 'pin-shake' : ''}">
          <div class="pin-header-col">
            <div class="pin-icon-wrap">
              <img class="app-icon-badge app-icon-sm" src="${APP_ICON_DATA_URL}" alt="Multiverse Clash" />
            </div>
            <div class="title-kicker" style="margin-bottom:4px">🔒 ACCESO PRIVADO</div>
            <h1 class="pin-title">MULTIVERSE <span>CLASH</span></h1>
            <p class="pin-sub">Ingresa el código de 4 dígitos para entrar</p>

            <div class="pin-dots" aria-label="Código ingresado">
              ${[0, 1, 2, 3]
                .map(
                  (i) =>
                    `<div class="pin-dot ${i < code.length ? 'filled' : ''}">${i < code.length ? '●' : ''}</div>`
                )
                .join('')}
            </div>

            <div class="pin-error">${errorMsg || '&nbsp;'}</div>
          </div>

          <div class="pin-keypad">
            ${['1', '2', '3', '4', '5', '6', '7', '8', '9']
              .map((n) => `<button class="pin-key" data-digit="${n}" type="button">${n}</button>`)
              .join('')}
            <button class="pin-key pin-key-util" id="pin-back" type="button" aria-label="Borrar">⌫</button>
            <button class="pin-key" data-digit="0" type="button">0</button>
            <button class="pin-key pin-key-ok" id="pin-ok" type="button" aria-label="Entrar">✓</button>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('[data-digit]').forEach((btn) => {
      btn.addEventListener('click', () => pushDigit(btn.dataset.digit!));
    });
    root.querySelector('#pin-back')?.addEventListener('click', popDigit);
    root.querySelector('#pin-ok')?.addEventListener('click', submit);
  };

  window.addEventListener('keydown', onKeyDown);
  render();
}
