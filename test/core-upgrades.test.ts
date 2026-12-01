import { describe, it, expect } from 'vitest';
import {
  createInitialState, buyUpgrade, upgradeCost, derivedRates, migrateUpgrades,
  tick, harvestPlot, tendPlot, MAX_UPGRADE_LEVEL,
} from '../src/core';

describe('upgradeCost', () => {
  it('grows with level', () => {
    expect(upgradeCost('antenna', 1)).toBeGreaterThan(upgradeCost('antenna', 0));
  });
});

describe('buyUpgrade', () => {
  it('buys and deducts signal', () => {
    let s = createInitialState(1);
    s = { ...s, resources: { ...s.resources, signal: 50 } };
    const r = buyUpgrade(s, 'antenna');
    expect(r.ok).toBe(true);
    expect(r.state.upgrades.antenna).toBe(1);
    expect(r.state.resources.signal).toBe(50 - upgradeCost('antenna', 0));
  });

  it('fails with insufficient signal', () => {
    const r = buyUpgrade(createInitialState(1), 'antenna');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('no-signal');
  });

  it('fails at max level', () => {
    let s = createInitialState(1);
    s = { ...s, resources: { ...s.resources, signal: 10000 }, upgrades: { ...s.upgrades, antenna: MAX_UPGRADE_LEVEL } };
    const r = buyUpgrade(s, 'antenna');
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('max-level');
  });
});

describe('derivedRates', () => {
  it('reflects upgrade levels', () => {
    const r = derivedRates({ antenna: 2, compost: 1, ward: 3, relay: 1, almanac: 2 });
    expect(r.interferenceRateMult).toBeCloseTo(1 - 0.16);
    expect(r.growthRateMult).toBeCloseTo(1.1);
    expect(r.shieldHeal).toBe(12 + 12);
    expect(r.harvestSignalBonus).toBe(1);
    expect(r.harvestCompostBonus).toBe(1);
    expect(r.eventIntensityMult).toBeCloseTo(1 - 0.16);
  });
});

describe('engine integration', () => {
  it('antenna reduces interference growth', () => {
    const base = tick(createInitialState(1), 10);
    let s = createInitialState(1);
    s = { ...s, upgrades: { ...s.upgrades, antenna: 5 } };
    const upgraded = tick(s, 10);
    expect(upgraded.interference).toBeLessThan(base.interference);
  });

  it('relay adds signal to harvest', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, growth: 80 })), upgrades: { ...s.upgrades, relay: 2 } };
    const r = harvestPlot(s, 0);
    const base = harvestPlot({ ...s, upgrades: { ...s.upgrades, relay: 0 } }, 0);
    expect(r.state.resources.signal - base.state.resources.signal).toBe(2);
  });

  it('compost adds compost to harvest', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, growth: 80 })), upgrades: { ...s.upgrades, compost: 3 } };
    const r = harvestPlot(s, 0);
    expect(r.state.resources.compost).toBe(s.resources.compost + 3);
  });

  it('ward increases shield heal', () => {
    let s = createInitialState(1);
    s = { ...s, plots: s.plots.map(p => ({ ...p, health: 50 })), upgrades: { ...s.upgrades, ward: 2 } };
    const r = tendPlot(s, 0, 'shield');
    expect(r.state.plots[0].health).toBe(50 + 12 + 8);
  });
});

describe('migrateUpgrades', () => {
  it('fills missing levels with zero', () => {
    const m = migrateUpgrades({ antenna: 2 });
    expect(m).toEqual({ antenna: 2, compost: 0, ward: 0, relay: 0, almanac: 0 });
  });

  it('clamps and floors invalid values', () => {
    const m = migrateUpgrades({ antenna: 99, compost: -1, ward: 2.7, relay: 'x' });
    expect(m.antenna).toBe(MAX_UPGRADE_LEVEL);
    expect(m.compost).toBe(0);
    expect(m.ward).toBe(2);
    expect(m.relay).toBe(0);
  });

  it('handles null/garbage', () => {
    expect(migrateUpgrades(null)).toEqual({ antenna: 0, compost: 0, ward: 0, relay: 0, almanac: 0 });
    expect(migrateUpgrades('nope')).toEqual({ antenna: 0, compost: 0, ward: 0, relay: 0, almanac: 0 });
  });
});
