// SignalGarden — browser UI entry point.
import './ui/styles.css';
import type { GameState } from './core/types';
import { createInitialState } from './core/state';
import { tick, applyOffline } from './core/engine';
import { parseSave, serializeSave } from './core/save';
import { createGardenUI } from './ui/app';

const SAVE_KEY = 'signalgarden-save-v1';
const TICK_MS = 100;

function loadState(): { state: GameState; offlineElapsed: number } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = parseSave(raw);
      if (parsed.ok && parsed.state) {
        const savedAt = Number(localStorage.getItem(SAVE_KEY + '-ts') ?? '0');
        const elapsed = savedAt ? Math.max(0, (Date.now() - savedAt) / 1000) : 0;
        return { state: parsed.state, offlineElapsed: elapsed };
      }
    }
  } catch { /* ignore */ }
  return { state: createInitialState(Date.now() & 0xffffffff), offlineElapsed: 0 };
}

function saveState(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, serializeSave(state));
    localStorage.setItem(SAVE_KEY + '-ts', String(Date.now()));
  } catch { /* ignore */ }
}

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('#app missing');

const { state: loaded, offlineElapsed } = loadState();
let state = offlineElapsed > 0 ? applyOffline(loaded, offlineElapsed) : loaded;

const ui = createGardenUI(root, (fn) => {
  state = fn(state);
  render();
  saveState(state);
});

function render(): void {
  ui.render(state);
}

render();

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const dt = (now - last) / 1000;
  last = now;
  state = tick(state, dt);
  render();
}, TICK_MS);

setInterval(() => saveState(state), 5000);
window.addEventListener('beforeunload', () => saveState(state));
