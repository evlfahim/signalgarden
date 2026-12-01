// SignalGarden upgrades — derived rates and purchase logic.
import type { GameState, UpgradeId, Upgrades } from './types';

export const MAX_UPGRADE_LEVEL = 5;

export interface UpgradeDef {
  id: UpgradeId;
  label: string;
  description: string;
  baseCost: number;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  { id: 'antenna', label: 'Antenna', description: '-8% interference rate per level', baseCost: 10 },
  { id: 'compost', label: 'Compost', description: '+1 compost per harvest per level', baseCost: 12 },
  { id: 'ward', label: 'Ward', description: '+4 shield heal per level', baseCost: 10 },
  { id: 'relay', label: 'Relay', description: '+1 signal per harvest per level', baseCost: 14 },
  { id: 'almanac', label: 'Almanac', description: '-8% event intensity per level', baseCost: 16 },
];

export function upgradeCost(id: UpgradeId, level: number): number {
  const def = UPGRADE_DEFS.find(d => d.id === id);
  if (!def) return Infinity;
  return Math.round(def.baseCost * Math.pow(1.6, level));
}

export function maxLevel(_id: UpgradeId): number {
  return MAX_UPGRADE_LEVEL;
}

export interface DerivedRates {
  interferenceRateMult: number;   // multiplier on interference growth
  growthRateMult: number;         // multiplier on plot growth
  waterHeal: number;              // health restored by water
  pruneHeal: number;               // health restored by prune
  shieldHeal: number;             // health restored by shield
  harvestSignalBonus: number;     // extra signal per harvest
  harvestCompostBonus: number;    // extra compost per harvest
  eventIntensityMult: number;     // multiplier on event intensity
}

export function derivedRates(upgrades: Upgrades): DerivedRates {
  return {
    interferenceRateMult: Math.max(0.2, 1 - 0.08 * upgrades.antenna),
    growthRateMult: 1 + 0.1 * upgrades.compost,
    waterHeal: 30,
    pruneHeal: 10,
    shieldHeal: 12 + 4 * upgrades.ward,
    harvestSignalBonus: upgrades.relay,
    harvestCompostBonus: upgrades.compost,
    eventIntensityMult: Math.max(0.2, 1 - 0.08 * upgrades.almanac),
  };
}

export interface BuyResult {
  state: GameState;
  ok: boolean;
  reason?: string;
}

export function buyUpgrade(state: GameState, id: UpgradeId): BuyResult {
  const level = state.upgrades[id] ?? 0;
  if (level >= MAX_UPGRADE_LEVEL) return { state, ok: false, reason: 'max-level' };
  const cost = upgradeCost(id, level);
  if (state.resources.signal < cost) return { state, ok: false, reason: 'no-signal' };
  const resources = { ...state.resources, signal: state.resources.signal - cost };
  const upgrades = { ...state.upgrades, [id]: level + 1 };
  return { state: { ...state, resources, upgrades }, ok: true };
}

// Migration: fill missing upgrade levels for saves from older versions.
export function migrateUpgrades(raw: unknown): Upgrades {
  const base: Upgrades = { antenna: 0, compost: 0, ward: 0, relay: 0, almanac: 0 };
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  for (const key of Object.keys(base) as UpgradeId[]) {
    const v = r[key];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      base[key] = Math.min(MAX_UPGRADE_LEVEL, Math.floor(v));
    }
  }
  return base;
}
