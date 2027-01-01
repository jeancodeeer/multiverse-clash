import './ui/styles.css';
import { MultiverseClashApp } from './ui/app';
import {
  isSessionUnlocked,
  renderPinGate,
  setSessionUnlocked,
} from './ui/pinGate';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Root #app element not found');
}

function mountLocked(): void {
  setSessionUnlocked(false);
  renderPinGate(root!, () => {
    new MultiverseClashApp(root!, mountLocked);
  });
}

if (isSessionUnlocked()) {
  new MultiverseClashApp(root, mountLocked);
} else {
  mountLocked();
}

// Non-blocking portrait-only hint guiding iPhone users to horizontal console mode
const rotateHint = document.createElement('div');
rotateHint.className = 'rotate-landscape-hint';
rotateHint.innerHTML = `
  <span>🔄 Gira tu iPhone en horizontal para modo consola</span>
  <button type="button" aria-label="Cerrar aviso">✕</button>
`;
rotateHint.querySelector('button')?.addEventListener('click', () => {
  rotateHint.remove();
});
document.body.appendChild(rotateHint);
