import { describe, it, expect } from 'vitest';
import { createInitialState, serializeSave, parseSave, validateSave } from '../src/core';

describe('save/load', () => {
  it('round-trips a valid save', () => {
    const s = createInitialState(42);
    const r = parseSave(serializeSave(s));
    expect(r.ok).toBe(true);
    expect(r.state!.seed).toBe(42);
    expect(r.state!.plots).toHaveLength(6);
    expect(r.state!.version).toBe(1);
  });

  it('rejects invalid JSON', () => {
    expect(parseSave('not json').ok).toBe(false);
    expect(parseSave('not json').reason).toBe('invalid-json');
  });

  it('rejects non-object saves', () => {
    expect(validateSave(null).ok).toBe(false);
    expect(validateSave([1,2,3]).ok).toBe(false);
    expect(validateSave('x').ok).toBe(false);
  });

  it('rejects missing plots', () => {
    expect(validateSave({ version: 1, plots: [] }).ok).toBe(false);
    expect(validateSave({ version: 1 }).ok).toBe(false);
  });

  it('rejects future versions', () => {
    expect(validateSave({ version: 99, plots: [{}] }).reason).toBe('unsupported-version');
  });

  it('migrates v0 saves (missing stats/eventHistory)', () => {
    const raw = {
      version: 0,
      time: 10, seed: 7, interference: 5,
      plots: [{ id: 0, name: 'Aster', health: 80, growth: 20, lastTendAt: 0 }],
      resources: { signal: 3, compost: 2, ward: 1 },
      upgrades: { antenna: 2 },
    };
    const r = validateSave(raw);
    expect(r.ok).toBe(true);
    expect(r.state!.version).toBe(1);
    expect(r.state!.stats.harvests).toBe(0);
    expect(r.state!.eventHistory).toEqual([]);
    expect(r.state!.upgrades.antenna).toBe(2);
    expect(r.state!.upgrades.relay).toBe(0);
  });

  it('clamps out-of-range values', () => {
    const raw = {
      version: 1, time: -5, seed: 1, interference: 999,
      plots: [{ id: 0, name: 'X', health: 500, growth: -10, lastTendAt: 0 }],
      resources: { signal: -1, compost: 3, ward: 2 },
      upgrades: { antenna: 99 },
      activeEvent: { type: 'static-storm', startedAt: 1, duration: 5, intensity: 10 },
      eventHistory: [{ type: 'bogus', at: 1 }, { type: 'dead-zone', at: 2 }],
      stats: { harvests: 2 },
    };
    const r = validateSave(raw);
    expect(r.ok).toBe(true);
    expect(r.state!.time).toBe(0);
    expect(r.state!.interference).toBe(150);
    expect(r.state!.plots[0].health).toBe(100);
    expect(r.state!.plots[0].growth).toBe(0);
    expect(r.state!.resources.signal).toBe(0);
    expect(r.state!.upgrades.antenna).toBe(5);
    expect(r.state!.eventHistory).toEqual([{ type: 'dead-zone', at: 2 }]);
    expect(r.state!.stats.harvests).toBe(2);
  });

  it('drops invalid active events', () => {
    const raw = {
      version: 1, time: 0, seed: 1, interference: 0,
      plots: [{ id: 0, name: 'X', health: 50, growth: 0, lastTendAt: 0 }],
      resources: { signal: 0, compost: 0, ward: 0 },
      upgrades: {},
      activeEvent: { type: 'not-an-event', startedAt: 0, duration: 5, intensity: 5 },
    };
    const r = validateSave(raw);
    expect(r.ok).toBe(true);
    expect(r.state!.activeEvent).toBeNull();
  });
});
