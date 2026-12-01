// SignalGarden pure tick/reducer engine.
import type { GameState, Plot } from './types';
import { MAX_HEALTH, MAX_GROWTH } from './types';
import { plotStatus } from './state';
import { triggerEvent, nextEventAt, eventGrowthModifier, eventDecayModifier } from './events';
import { derivedRates } from './upgrades';

export const BASE_INTERFERENCE_RATE = 0.02; // per second
export const INTERFERENCE_TIME_RATE = 0.0002; // extra per second per second elapsed
export const MAX_INTERFERENCE = 150;
export const PLOT_DECAY_RATE = 0.35; // health per second at 100 interference
export const GROWTH_RATE = 1.2; // growth per second when healthy
export const MAX_OFFLINE_SECONDS = 4 * 3600; // 4h cap
export const OFFLINE_CHUNK = 60; // seconds per tick during offline catch-up

export type TendKind = 'water' | 'prune' | 'shield';

export interface TendResult {
  state: GameState;
  ok: boolean;
  reason?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function interferenceRate(time: number): number {
  return BASE_INTERFERENCE_RATE + time * INTERFERENCE_TIME_RATE;
}

function eventIntensity(state: GameState): number {
  if (!state.activeEvent) return 0;
  return state.activeEvent.intensity * derivedRates(state.upgrades).eventIntensityMult;
}

function updatePlot(plot: Plot, interference: number, dt: number, state: GameState): Plot {
  const rates = derivedRates(state.upgrades);
  const decay = (interference / 100) * PLOT_DECAY_RATE * eventDecayModifier(state.activeEvent) * dt;
  let health = clamp(plot.health - decay, 0, MAX_HEALTH);
  let growth = plot.growth;
  if (health > 40) {
    growth = clamp(growth + GROWTH_RATE * rates.growthRateMult * eventGrowthModifier(state.activeEvent) * dt, 0, MAX_GROWTH);
  }
  return { ...plot, health, growth, status: plotStatus(health) };
}

export function tick(state: GameState, dt: number): GameState {
  if (dt <= 0) return state;
  let s = state;
  const time = s.time + dt;
  // expire current event
  if (s.activeEvent && time - s.activeEvent.startedAt >= s.activeEvent.duration) {
    s = { ...s, activeEvent: null };
  }
  // trigger new event
  if (!s.activeEvent && time >= nextEventAt(s)) {
    s = triggerEvent(s, time);
  }
  const rate = interferenceRate(time) * derivedRates(s.upgrades).interferenceRateMult + eventIntensity(s);
  const interference = clamp(s.interference + rate * dt, 0, MAX_INTERFERENCE);
  const plots = s.plots.map(p => updatePlot(p, interference, dt, s));
  const stats = {
    ...s.stats,
    survivalTime: s.stats.survivalTime + dt,
    interferenceSurvived: Math.max(s.stats.interferenceSurvived, interference),
  };
  return { ...s, time, interference, plots, stats };
}

export function tendPlot(state: GameState, plotId: number, kind: TendKind): TendResult {
  const plot = state.plots.find(p => p.id === plotId);
  if (!plot) return { state, ok: false, reason: 'no-plot' };
  const resources = { ...state.resources };
  let plots: Plot[];
  let stats = { ...state.stats, tendings: state.stats.tendings + 1 };
  let repairs = 0;

  if (kind === 'water') {
    if (resources.compost < 1) return { state, ok: false, reason: 'no-compost' };
    resources.compost -= 1;
    const wasCollapsed = plot.health <= 0;
    const heal = derivedRates(state.upgrades).waterHeal;
    plots = state.plots.map(p => p.id === plotId
      ? { ...p, health: clamp(p.health + heal, 0, MAX_HEALTH), lastTendAt: state.time, status: plotStatus(clamp(p.health + heal, 0, MAX_HEALTH)) }
      : p);
    if (wasCollapsed) repairs = 1;
  } else if (kind === 'prune') {
    if (resources.compost < 1) return { state, ok: false, reason: 'no-compost' };
    resources.compost -= 1;
    const heal = derivedRates(state.upgrades).pruneHeal;
    plots = state.plots.map(p => {
      if (p.id !== plotId) return p;
      const health = clamp(p.health + heal, 0, MAX_HEALTH);
      return { ...p, health, growth: clamp(p.growth + 25, 0, MAX_GROWTH), lastTendAt: state.time, status: plotStatus(health) };
    });
  } else {
    // shield
    if (resources.ward < 1) return { state, ok: false, reason: 'no-ward' };
    resources.ward -= 1;
    const heal = derivedRates(state.upgrades).shieldHeal;
    plots = state.plots.map(p => p.id === plotId
      ? { ...p, health: clamp(p.health + heal, 0, MAX_HEALTH), lastTendAt: state.time, status: plotStatus(clamp(p.health + heal, 0, MAX_HEALTH)) }
      : p);
  }

  stats = { ...stats, repairs: stats.repairs + repairs };
  return { state: { ...state, plots, resources, stats }, ok: true };
}

export function harvestPlot(state: GameState, plotId: number): TendResult {
  const plot = state.plots.find(p => p.id === plotId);
  if (!plot) return { state, ok: false, reason: 'no-plot' };
  if (plot.growth < 50) return { state, ok: false, reason: 'not-ready' };
  const rates = derivedRates(state.upgrades);
  const gain = Math.floor(plot.growth / 10) + 1 + rates.harvestSignalBonus;
  const plots = state.plots.map(p => p.id === plotId ? { ...p, growth: 0 } : p);
  const resources = { ...state.resources, signal: state.resources.signal + gain, compost: state.resources.compost + rates.harvestCompostBonus };
  const stats = { ...state.stats, harvests: state.stats.harvests + 1 };
  return { state: { ...state, plots, resources, stats }, ok: true };
}

export function tuneAntenna(state: GameState): TendResult {
  if (state.resources.signal < 1) return { state, ok: false, reason: 'no-signal' };
  const resources = { ...state.resources, signal: state.resources.signal - 1 };
  const interference = Math.max(0, state.interference - 3);
  return { state: { ...state, resources, interference }, ok: true };
}

export function applyOffline(state: GameState, elapsed: number): GameState {
  if (elapsed <= 0) return state;
  const capped = Math.min(elapsed, MAX_OFFLINE_SECONDS);
  let s = state;
  let remaining = capped;
  while (remaining > 0) {
    const dt = Math.min(OFFLINE_CHUNK, remaining);
    s = tick(s, dt);
    remaining -= dt;
  }
  return s;
}
