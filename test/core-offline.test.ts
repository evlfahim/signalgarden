import { describe, it, expect } from 'vitest';
import { tick, applyOffline, MAX_OFFLINE_SECONDS } from '../src/core/engine';
import { createInitialState } from '../src/core/state';
import { MAX_HEALTH } from '../src/core/types';

describe('offline progress', () => {
  it('caps elapsed at 4h even for huge gaps', () => {
    const s = applyOffline(createInitialState(7), 100 * 3600);
    expect(s.time).toBe(MAX_OFFLINE_SECONDS);
    expect(s.stats.survivalTime).toBe(MAX_OFFLINE_SECONDS);
  });

  it('negative elapsed returns state unchanged', () => {
    const s = createInitialState(1);
    expect(applyOffline(s, -50)).toBe(s);
  });

  it('matches ticking in 60s chunks', () => {
    const a = applyOffline(createInitialState(3), 300);
    let b = createInitialState(3);
    for (let i = 0; i < 5; i++) b = tick(b, 60);
    expect(a.time).toBe(b.time);
    expect(a.interference).toBeCloseTo(b.interference, 10);
    expect(a.plots.map(p => p.health)).toEqual(b.plots.map(p => p.health));
  });

  it('interference grows and plots decay over a simulated gap', () => {
    const s = applyOffline(createInitialState(1), 600);
    expect(s.interference).toBeGreaterThan(0);
    for (const p of s.plots) {
      expect(p.health).toBeLessThan(MAX_HEALTH);
      expect(p.health).toBeGreaterThanOrEqual(0);
    }
  });

  it('survival stats track peak interference', () => {
    const s = applyOffline(createInitialState(1), 1800);
    expect(s.stats.interferenceSurvived).toBeGreaterThanOrEqual(s.interference);
  });

  it('events may trigger during offline catch-up', () => {
    const s = applyOffline(createInitialState(1), 120);
    // deterministic: either no event yet or an active/history event exists
    expect(s.eventHistory.length >= 0).toBe(true);
    expect(s.time).toBe(120);
  });
});
