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
