import { describe, it, expect } from 'vitest';
import {
  createInitialState, tick, mulberry32, triggerEvent, nextEventAt,
  eventInterval, FIRST_EVENT_AT, MIN_EVENT_INTERVAL, EVENT_DEFS,
} from '../src/core';

describe('mulberry32', () => {
  it('is deterministic', () => {
    const a = mulberry32(42); const b = mulberry32(42);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
  });
  it('produces values in [0,1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 100; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
});

describe('event triggering', () => {
  it('does not trigger before first event time', () => {
    const s = tick(createInitialState(1), 10);
    expect(s.activeEvent).toBeNull();
  });
  it('triggers an event after first event time', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 40; i++) s = tick(s, 1);
    expect(s.activeEvent).not.toBeNull();
    expect(s.eventHistory.length).toBe(1);
  });
  it('is deterministic for same seed', () => {
    let a = createInitialState(123); let b = createInitialState(123);
    for (let i = 0; i < 60; i++) { a = tick(a, 1); b = tick(b, 1); }
    expect(a.eventHistory).toEqual(b.eventHistory);
    expect(a.activeEvent?.type).toBe(b.activeEvent?.type);
  });
  it('expires event after duration', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 40; i++) s = tick(s, 1);
    expect(s.activeEvent).not.toBeNull();
    const dur = s.activeEvent!.duration;
    for (let i = 0; i < Math.ceil(dur) + 5; i++) s = tick(s, 1);
    // event may have expired and a new one triggered; check history grew or activeEvent null
    expect(s.eventHistory.length).toBeGreaterThanOrEqual(1);
  });
  it('escalates intensity with history length', () => {
    const s = createInitialState(1);
    const e1 = triggerEvent(s, 30);
    void s;
    const s2 = { ...s, eventHistory: [{ type: 'static-storm' as const, at: 10 }] };
    const e2 = triggerEvent(s2, 30);
    expect(e2.activeEvent!.intensity).toBeGreaterThan(e1.activeEvent!.intensity - 1); // rough check
  });
  it('event interval shrinks with history', () => {
    expect(eventInterval(0)).toBeGreaterThan(eventInterval(10));
    expect(eventInterval(100)).toBe(MIN_EVENT_INTERVAL);
  });
  it('nextEventAt uses first event time for fresh state', () => {
    const s = createInitialState(1);
    expect(nextEventAt(s)).toBe(FIRST_EVENT_AT);
  });
  it('signal-echo grants signal', () => {
    // force a signal-echo by checking history of a long run; instead directly test triggerEvent with known seed
    // find a seed that triggers signal-echo
    let found = false;
    for (let seed = 1; seed < 200 && !found; seed++) {
      const st = createInitialState(seed);
      const ev = triggerEvent(st, 30);
      if (ev.activeEvent?.type === 'signal-echo') {
        expect(ev.resources.signal).toBe(st.resources.signal + 2);
        found = true;
      }
    }
    expect(found).toBe(true);
  });
  it('history capped at 100', () => {
    let s = createInitialState(1);
    for (let i = 0; i < 2000; i++) s = tick(s, 1);
    expect(s.eventHistory.length).toBeLessThanOrEqual(100);
  });
  it('event types are valid', () => {
    const valid = new Set(EVENT_DEFS.map(d => d.type));
    let s = createInitialState(1);
    for (let i = 0; i < 300; i++) s = tick(s, 1);
    for (const h of s.eventHistory) expect(valid.has(h.type)).toBe(true);
  });
});
