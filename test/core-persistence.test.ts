import { describe, it, expect, beforeEach } from 'vitest';
import { createInitialState } from '../src/core/state';
import { tick, applyOffline } from '../src/core/engine';
import { parseSave, serializeSave } from '../src/core/save';

// Minimal localStorage stub mimicking the browser environment used by main.ts
function makeLocalStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
  };
}

describe('localStorage persistence roundtrip', () => {
  let store: ReturnType<typeof makeLocalStorage>;
  beforeEach(() => { store = makeLocalStorage(); });

  it('saves and reloads a state with offline catch-up', () => {
    const SAVE_KEY = 'signalgarden-save-v1';
    let state = createInitialState(12345);
    state = tick(state, 30);
    store.setItem(SAVE_KEY, serializeSave(state));
    store.setItem(SAVE_KEY + '-ts', String(Date.now() - 120_000)); // 2 min ago

    const raw = store.getItem(SAVE_KEY);
    const parsed = parseSave(raw!);
    expect(parsed.ok).toBe(true);
    const savedAt = Number(store.getItem(SAVE_KEY + '-ts'));
    const elapsed = Math.max(0, (Date.now() - savedAt) / 1000);
    const restored = applyOffline(parsed.state!, elapsed);
    expect(restored.time).toBeGreaterThan(state.time);
    expect(restored.interference).toBeGreaterThanOrEqual(state.interference);
  });

  it('rejects corrupt save and falls back to initial state', () => {
    store.setItem('signalgarden-save-v1', '{not json');
    const parsed = parseSave(store.getItem('signalgarden-save-v1')!);
    expect(parsed.ok).toBe(false);
    const fresh = createInitialState(1);
    expect(fresh.plots.length).toBeGreaterThan(0);
  });
});
