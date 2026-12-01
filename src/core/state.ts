import type { GameState, Plot, Upgrades } from './types';
import { SAVE_VERSION, MAX_PLOTS, MAX_HEALTH } from './types';

export const PLOT_NAMES = ['Aster', 'Bramble', 'Clover', 'Dandelion', 'Ember', 'Fern'];

export function createPlot(id: number): Plot {
  return {
    id,
    name: PLOT_NAMES[id % PLOT_NAMES.length],
    health: MAX_HEALTH,
    growth: 0,
    status: 'thriving',
    lastTendAt: 0,
  };
}

export function createInitialState(seed = 1): GameState {
  const plots: Plot[] = [];
  for (let i = 0; i < MAX_PLOTS; i++) plots.push(createPlot(i));
  const upgrades: Upgrades = { antenna: 0, compost: 0, ward: 0, relay: 0, almanac: 0 };
  return {
    version: SAVE_VERSION,
    time: 0,
    seed,
    interference: 0,
    plots,
    resources: { signal: 0, compost: 10, ward: 5 },
    upgrades,
    activeEvent: null,
    eventHistory: [],
    stats: { harvests: 0, repairs: 0, tendings: 0, survivalTime: 0, interferenceSurvived: 0 },
  };
}

export function plotStatus(health: number): Plot['status'] {
  if (health <= 0) return 'collapsed';
  if (health < 40) return 'withering';
  return 'thriving';
}
