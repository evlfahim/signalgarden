// SignalGarden event system — deterministic seeded randomness.
import type { ActiveEvent, EventType, GameState } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EventDef {
  type: EventType;
  label: string;
  duration: [number, number]; // seconds range
  intensity: [number, number]; // extra interference per second
}

export const EVENT_DEFS: EventDef[] = [
  { type: 'static-storm', label: 'Static Storm', duration: [12, 20], intensity: [8, 14] },
  { type: 'dead-zone', label: 'Dead Zone', duration: [15, 25], intensity: [4, 8] },
  { type: 'signal-echo', label: 'Signal Echo', duration: [10, 18], intensity: [5, 10] },
  { type: 'overgrowth', label: 'Overgrowth', duration: [14, 22], intensity: [6, 12] },
];

export const FIRST_EVENT_AT = 30;
export const BASE_EVENT_INTERVAL = 45;
export const MIN_EVENT_INTERVAL = 15;
export const EVENT_INTERVAL_DECAY = 3; // seconds shaved per event triggered
export const EVENT_INTENSITY_ESCALATION = 0.6; // extra intensity per event triggered
export const MAX_EVENT_HISTORY = 100;

export function eventInterval(historyLength: number): number {
  return Math.max(MIN_EVENT_INTERVAL, BASE_EVENT_INTERVAL - EVENT_INTERVAL_DECAY * historyLength);
}

export function nextEventAt(state: GameState): number {
  const last = state.eventHistory[state.eventHistory.length - 1];
  const base = last ? last.at : 0;
  const interval = state.eventHistory.length === 0 ? FIRST_EVENT_AT : eventInterval(state.eventHistory.length);
  return base + interval;
}

export function triggerEvent(state: GameState, time?: number): GameState {
  const idx = state.eventHistory.length;
  const rng = mulberry32((state.seed ^ (idx * 0x9e3779b9)) >>> 0);
  const def = EVENT_DEFS[Math.floor(rng() * EVENT_DEFS.length)];
  const duration = def.duration[0] + rng() * (def.duration[1] - def.duration[0]);
  const intensity = def.intensity[0] + rng() * (def.intensity[1] - def.intensity[0])
    + idx * EVENT_INTENSITY_ESCALATION;
  const event: ActiveEvent = { type: def.type, startedAt: time ?? state.time, duration, intensity };
  const history = [...state.eventHistory, { type: def.type, at: time ?? state.time }].slice(-MAX_EVENT_HISTORY);
  let resources = state.resources;
  if (def.type === 'signal-echo') {
    resources = { ...resources, signal: resources.signal + 2 };
  }
  return { ...state, activeEvent: event, eventHistory: history, resources };
}

export function expireEvent(state: GameState): GameState {
  if (!state.activeEvent) return state;
  return { ...state, activeEvent: null };
}

export function eventGrowthModifier(event: ActiveEvent | null): number {
  if (!event) return 1;
  if (event.type === 'dead-zone') return 0;
  return 1;
}

export function eventDecayModifier(event: ActiveEvent | null): number {
  if (!event) return 1;
  if (event.type === 'overgrowth') return 1.5;
  return 1;
}
