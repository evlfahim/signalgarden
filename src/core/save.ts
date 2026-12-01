// SignalGarden save/load — schema validation and versioned migration.
import type { GameState, Plot, Resources, Stats, Upgrades, ActiveEvent, EventType } from './types';
import { SAVE_VERSION, MAX_PLOTS, MAX_HEALTH, MAX_GROWTH } from './types';
import { createInitialState, plotStatus } from './state';
import { migrateUpgrades } from './upgrades';

export interface SaveResult {
  ok: boolean;
  state?: GameState;
  reason?: string;
}

const EVENT_TYPES: EventType[] = ['static-storm', 'dead-zone', 'signal-echo', 'overgrowth'];

function num(v: unknown, fallback: number, lo = -Infinity, hi = Infinity): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(hi, Math.max(lo, v));
}

function clampPlot(raw: unknown, id: number): Plot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const health = num(r.health, MAX_HEALTH, 0, MAX_HEALTH);
  const growth = num(r.growth, 0, 0, MAX_GROWTH);
  const lastTendAt = num(r.lastTendAt, 0, 0);
  const name = typeof r.name === 'string' && r.name.length > 0 ? r.name.slice(0, 40) : `Plot ${id}`;
  return { id: typeof r.id === 'number' && Number.isFinite(r.id) ? Math.floor(r.id) : id, name, health, growth, status: plotStatus(health), lastTendAt };
}

function clampEvent(raw: unknown): ActiveEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.type !== 'string' || !EVENT_TYPES.includes(r.type as EventType)) return null;
  const duration = num(r.duration, 0, 0);
  if (duration <= 0) return null;
  return {
    type: r.type as EventType,
    startedAt: num(r.startedAt, 0, 0),
    duration,
    intensity: num(r.intensity, 0, 0),
  };
}

function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw.version === 'number' && Number.isFinite(raw.version) ? Math.floor(raw.version) : 0;
  let s = { ...raw };
  // v0 -> v1: ensure stats/eventHistory exist (pre-versioned saves may lack them)
  if (version < 1) {
    const stats = (s.stats ?? {}) as Record<string, unknown>;
    s.stats = {
      harvests: num(stats.harvests, 0, 0),
      repairs: num(stats.repairs, 0, 0),
      tendings: num(stats.tendings, 0, 0),
      survivalTime: num(stats.survivalTime, 0, 0),
      interferenceSurvived: num(stats.interferenceSurvived, 0, 0),
    };
    if (!Array.isArray(s.eventHistory)) s.eventHistory = [];
    s.version = 1;
  }
  return s;
}

export function validateSave(raw: unknown): SaveResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'not-an-object' };
  }
  const migrated = migrate(raw as Record<string, unknown>);
  const version = num(migrated.version, 0, 0);
  if (version > SAVE_VERSION) return { ok: false, reason: 'unsupported-version' };

  const fresh = createInitialState(1);
  const time = num(migrated.time, 0, 0);
  const seed = num(migrated.seed, 1, 0);
  const interference = num(migrated.interference, 0, 0, 150);

  if (!Array.isArray(migrated.plots) || migrated.plots.length === 0) {
    return { ok: false, reason: 'bad-plots' };
  }
  const plots: Plot[] = [];
  for (let i = 0; i < Math.min(migrated.plots.length, MAX_PLOTS); i++) {
    const p = clampPlot(migrated.plots[i], i);
    if (!p) return { ok: false, reason: 'bad-plot' };
    plots.push(p);
  }

  const res = (migrated.resources ?? {}) as Record<string, unknown>;
  const resources: Resources = {
    signal: num(res.signal, 0, 0),
    compost: num(res.compost, 0, 0),
    ward: num(res.ward, 0, 0),
  };

  const upgrades: Upgrades = migrateUpgrades(migrated.upgrades);

  const activeEvent = clampEvent(migrated.activeEvent);

  const historyRaw = Array.isArray(migrated.eventHistory) ? migrated.eventHistory : [];
  const eventHistory = historyRaw
    .filter((e): e is { type: EventType; at: number } => {
      if (!e || typeof e !== 'object') return false;
      const r = e as Record<string, unknown>;
      return typeof r.type === 'string' && EVENT_TYPES.includes(r.type as EventType) && typeof r.at === 'number' && Number.isFinite(r.at);
    })
    .slice(-100)
    .map(e => ({ type: e.type, at: e.at }));

  const st = (migrated.stats ?? {}) as Record<string, unknown>;
  const stats: Stats = {
    harvests: num(st.harvests, 0, 0),
    repairs: num(st.repairs, 0, 0),
    tendings: num(st.tendings, 0, 0),
    survivalTime: num(st.survivalTime, 0, 0),
    interferenceSurvived: num(st.interferenceSurvived, 0, 0),
  };

  const state: GameState = {
    version: SAVE_VERSION,
    time,
    seed: Math.floor(seed) || 1,
    interference,
    plots,
    resources,
    upgrades,
    activeEvent,
    eventHistory,
    stats,
  };
  // keep fresh import used (tree-shaking guard)
  void fresh;
  return { ok: true, state };
}

export function serializeSave(state: GameState): string {
  return JSON.stringify(state);
}

export function parseSave(json: string): SaveResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  return validateSave(raw);
}
