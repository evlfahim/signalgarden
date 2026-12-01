import { describe, it, expect } from 'vitest';
import {
  createInitialState, createPlot, plotStatus,
  SAVE_VERSION, MAX_PLOTS, MAX_HEALTH, MAX_GROWTH,
} from '../src/core';

describe('createInitialState', () => {
  it('creates a valid initial state', () => {
    const s = createInitialState(42);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.time).toBe(0);
    expect(s.seed).toBe(42);
    expect(s.interference).toBe(0);
    expect(s.plots).toHaveLength(MAX_PLOTS);
    expect(s.activeEvent).toBeNull();
    expect(s.eventHistory).toEqual([]);
    expect(s.stats.survivalTime).toBe(0);
    expect(s.stats.interferenceSurvived).toBe(0);
  });

  it('initializes all upgrades to level 0', () => {
    const s = createInitialState();
    for (const lvl of Object.values(s.upgrades)) expect(lvl).toBe(0);
  });

  it('gives each plot a unique name and full health', () => {
    const s = createInitialState();
    const names = new Set(s.plots.map(p => p.name));
    expect(names.size).toBe(MAX_PLOTS);
    for (const p of s.plots) {
      expect(p.health).toBe(MAX_HEALTH);
      expect(p.growth).toBe(0);
      expect(p.status).toBe('thriving');
    }
  });
});

describe('createPlot', () => {
  it('creates a plot with id and name', () => {
    const p = createPlot(2);
    expect(p.id).toBe(2);
    expect(p.name).toBeTruthy();
    expect(p.health).toBe(MAX_HEALTH);
  });
});

describe('plotStatus', () => {
  it('is collapsed at 0 health', () => expect(plotStatus(0)).toBe('collapsed'));
  it('is withering below 40', () => expect(plotStatus(39)).toBe('withering'));
  it('is thriving at 40+', () => expect(plotStatus(40)).toBe('thriving'));
});

describe('constants', () => {
  it('has sane bounds', () => {
    expect(MAX_PLOTS).toBeGreaterThan(0);
    expect(MAX_HEALTH).toBe(100);
    expect(MAX_GROWTH).toBe(100);
  });
});
