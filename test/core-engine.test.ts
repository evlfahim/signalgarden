import { describe, it, expect } from 'vitest';
import {
  createInitialState, tick, tendPlot, harvestPlot, tuneAntenna, applyOffline,
  MAX_OFFLINE_SECONDS, MAX_INTERFERENCE, MAX_HEALTH,
} from '../src/core';
import { plotStatus } from '../src/core/state';

describe('tick', () => {
  it('advances time and grows interference', () => {
    const s0 = createInitialState(1);
    const s = tick(s0, 10);
    expect(s.time).toBe(10);
    expect(s.interference).toBeGreaterThan(0);
    expect(s.stats.survivalTime).toBe(10);
  });

  it('decays plot health under interference', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 100; i++) s = tick(s, 1);
    expect(s.plots[0].health).toBeLessThan(MAX_HEALTH);
  });

  it('grows growth when healthy', () => {
    const s = tick(createInitialState(1), 5);
    expect(s.plots[0].growth).toBeGreaterThan(0);
  });

  it('does not grow when withering', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, health: 30 })) };
    const before = s.plots[0].growth;
    const after = tick(s, 5).plots[0].growth;
    expect(after).toBe(before);
  });

  it('clamps interference at max', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 10000; i++) s = tick(s, 1);
    expect(s.interference).toBeLessThanOrEqual(MAX_INTERFERENCE);
  });

  it('records peak interference survived', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 50; i++) s = tick(s, 1);
    expect(s.stats.interferenceSurvived).toBeGreaterThan(0);
  });

  it('returns state unchanged for dt <= 0', () => {
    const s = createInitialState(1);
    expect(tick(s, 0)).toBe(s);
    expect(tick(s, -5)).toBe(s);
  });
});

describe('tendPlot', () => {
  it('water restores health and consumes compost', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, health: 20 })) };
    const before = s.resources.compost;
    const r = tendPlot(s, 0, 'water');
    expect(r.ok).toBe(true);
    expect(r.state.plots[0].health).toBeGreaterThan(20);
    expect(r.state.resources.compost).toBe(before - 1);
    expect(r.state.stats.tendings).toBe(1);
  });

  it('fails water when no compost', () => {
    let s = createInitialState(1);
    s = { ...s, resources: { ...s.resources, compost: 0 } };
    const r = tendPlot(s, 0, 'water');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('no-compost');
  });

  it('prune boosts growth', () => {
    let s = createInitialState(1);
    const r = tendPlot(s, 0, 'prune');
    expect(r.ok).toBe(true);
    expect(r.state.plots[0].growth).toBeGreaterThan(0);
  });

  it('shield consumes ward', () => {
    let s = createInitialState(1);
    const r = tendPlot(s, 0, 'shield');
    expect(r.ok).toBe(true);
    expect(r.state.resources.ward).toBe(s.resources.ward - 1);
  });

  it('fails on unknown plot', () => {
    const r = tendPlot(createInitialState(1), 99, 'water');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('no-plot');
  });

  it('counts repairs when watering a collapsed plot', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, health: 0 })) };
    const r = tendPlot(s, 0, 'water');
    expect(r.state.stats.repairs).toBe(1);
  });
});

describe('harvestPlot', () => {
  it('fails when growth below 50', () => {
    const r = harvestPlot(createInitialState(1), 0);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('not-ready');
  });

  it('harvests and resets growth', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, growth: 80 })) };
    const r = harvestPlot(s, 0);
    expect(r.ok).toBe(true);
    expect(r.state.plots[0].growth).toBe(0);
    expect(r.state.resources.signal).toBeGreaterThan(0);
    expect(r.state.stats.harvests).toBe(1);
  });
});

describe('tuneAntenna', () => {
  it('reduces interference and consumes signal', () => {
    let s = createInitialState(1);
    s = { ...s, interference: 50, resources: { ...s.resources, signal: 5 } };
    const r = tuneAntenna(s);
    expect(r.ok).toBe(true);
    expect(r.state.interference).toBe(47);
    expect(r.state.resources.signal).toBe(4);
  });

  it('fails with no signal', () => {
    const r = tuneAntenna(createInitialState(1));
    expect(r.ok).toBe(false);
  });
});

describe('applyOffline', () => {
  it('caps elapsed at MAX_OFFLINE_SECONDS', () => {
    const s = applyOffline(createInitialState(1), MAX_OFFLINE_SECONDS * 3);
    expect(s.time).toBe(MAX_OFFLINE_SECONDS);
  });

  it('returns state unchanged for zero elapsed', () => {
    const s = createInitialState(1);
    expect(applyOffline(s, 0)).toBe(s);
  });

  it('advances survival time', () => {
    const s = applyOffline(createInitialState(1), 120);
    expect(s.stats.survivalTime).toBe(120);
  });
});

describe('prune consistency', () => {
  it('prune heals health, updates status and lastTendAt', () => {
    let s = createInitialState(1);
    s = { ...s, time: 42, plots: s.plots.map((p, i) => i === 0 ? { ...p, health: 20 } : p) };
    const r = tendPlot(s, 0, 'prune');
    expect(r.ok).toBe(true);
    expect(r.state.plots[0].health).toBeGreaterThan(20);
    expect(r.state.plots[0].lastTendAt).toBe(42);
    expect(r.state.plots[0].status).toBe(plotStatus(r.state.plots[0].health));
  });
});
