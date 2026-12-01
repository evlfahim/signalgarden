// SignalGarden core types — framework-agnostic.

export type PlotStatus = 'thriving' | 'withering' | 'collapsed';

export interface Plot {
  id: number;
  name: string;
  health: number;   // 0..100
  growth: number;   // 0..100
  status: PlotStatus;
  lastTendAt: number; // game-time seconds
}

export type UpgradeId = 'antenna' | 'compost' | 'ward' | 'relay' | 'almanac';

export type Upgrades = Record<UpgradeId, number>; // level, 0 = not owned

export type EventType = 'static-storm' | 'dead-zone' | 'signal-echo' | 'overgrowth';

export interface ActiveEvent {
  type: EventType;
  startedAt: number; // game-time seconds
  duration: number;  // seconds
  intensity: number; // extra interference per second
}

export interface Stats {
  harvests: number;
  repairs: number;
  tendings: number;
  survivalTime: number; // seconds
  interferenceSurvived: number; // peak interference reached
}

export interface Resources {
  signal: number;   // main currency
  compost: number;  // tending resource
  ward: number;     // shield resource
}

export interface GameState {
  version: number;
  time: number;          // seconds since start
  seed: number;          // deterministic randomness
  interference: number;  // current 0..100+
  plots: Plot[];
  resources: Resources;
  upgrades: Upgrades;
  activeEvent: ActiveEvent | null;
  eventHistory: { type: EventType; at: number }[];
  stats: Stats;
}

export const SAVE_VERSION = 1;
export const MAX_PLOTS = 6;
export const MAX_HEALTH = 100;
export const MAX_GROWTH = 100;
