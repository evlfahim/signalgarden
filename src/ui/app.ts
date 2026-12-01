// SignalGarden browser UI — thin DOM adapter over the core engine.
// Rendering is incremental: nodes are created once and only changed values
// (text, widths, aria attributes, disabled state) are updated per tick,
// so keyboard focus on buttons is preserved across re-renders.
import type { GameState, Plot } from '../core/types';
import { tendPlot, harvestPlot, tuneAntenna, MAX_INTERFERENCE } from '../core/engine';
import { buyUpgrade, UPGRADE_DEFS, upgradeCost, MAX_UPGRADE_LEVEL } from '../core/upgrades';
import { EVENT_DEFS } from '../core/events';

const EVENT_LABELS: Record<string, string> = Object.fromEntries(EVENT_DEFS.map(d => [d.type, d.label]));

function fmtTime(sec: number): string {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export interface GardenUI {
  render(state: GameState): void;
  showToast(message: string): void;
}

interface PlotNodes {
  card: HTMLElement;
  status: HTMLElement;
  healthFill: HTMLElement;
  healthBar: HTMLElement;
  healthLabel: HTMLElement;
  growthFill: HTMLElement;
  growthBar: HTMLElement;
  growthLabel: HTMLElement;
  water: HTMLButtonElement;
  prune: HTMLButtonElement;
  shield: HTMLButtonElement;
  harvest: HTMLButtonElement;
  lastStatus: string;
}

interface UpgradeNodes {
  row: HTMLElement;
  level: HTMLElement;
  btn: HTMLButtonElement;
  lastLevel: number;
  lastCost: number | null;
}

interface StatNodes {
  value: HTMLElement;
  last: string;
}

export function createGardenUI(root: HTMLElement, onAction: (fn: (s: GameState) => GameState) => void): GardenUI {
  // Static skeleton
  root.innerHTML = '';
  const header = el('header', 'app-header');
  const h1 = el('h1', undefined, 'SignalGarden');
  const tagline = el('span', 'tagline', 'Tend the garden. Outlast the static.');
  header.append(h1, tagline);

  const eventBanner = el('div', 'event-banner');
  eventBanner.hidden = true;
  eventBanner.setAttribute('role', 'status');
  eventBanner.setAttribute('aria-live', 'polite');
  eventBanner.setAttribute('aria-atomic', 'true');
  const eventPulse = el('span', 'pulse');
  const eventLabel = el('span');
  eventBanner.append(eventPulse, eventLabel);
  let lastEventKey = '';

  const meterPanel = el('section', 'panel');
  meterPanel.setAttribute('aria-label', 'Interference meter');
  const meterLabel = el('div', 'meter-label');
  const meterTitle = el('span', undefined, 'Interference');
  const meterTime = el('span', undefined, '0s');
  meterLabel.append(meterTitle, meterTime);
  const meterWrap = el('div', 'meter-wrap');
  const meterTrack = el('div', 'meter-track');
  meterTrack.setAttribute('role', 'progressbar');
  meterTrack.setAttribute('aria-label', 'Interference level');
  meterTrack.setAttribute('aria-valuemin', '0');
  meterTrack.setAttribute('aria-valuemax', String(MAX_INTERFERENCE));
  meterTrack.setAttribute('aria-valuenow', '0');
  const meterFill = el('div', 'meter-fill');
  meterTrack.append(meterFill);
  const meterValue = el('div', 'meter-value', '0.0');
  meterWrap.append(meterTrack, meterValue);
  meterPanel.append(meterLabel, meterWrap);

  const resourcesPanel = el('section', 'panel');
  resourcesPanel.setAttribute('aria-label', 'Resources');
  const resTitle = el('h2', undefined, 'Resources');
  const resources = el('div', 'resources');
  const resSignal = el('div', 'resource');
  const resCompost = el('div', 'resource');
  const resWard = el('div', 'resource');
  const resSignalText = el('span');
  const resCompostText = el('span');
  const resWardText = el('span');
  resSignal.append(el('span', 'dot dot-signal'), resSignalText);
  resCompost.append(el('span', 'dot dot-compost'), resCompostText);
  resWard.append(el('span', 'dot dot-ward'), resWardText);
  const tuneBtn = el('button', 'upgrade-btn', 'Tune antenna (1 signal)');
  tuneBtn.type = 'button';
  tuneBtn.setAttribute('aria-label', 'Tune antenna: reduce interference by 3, costs 1 signal');
  resources.append(resSignal, resCompost, resWard, tuneBtn);
  resourcesPanel.append(resTitle, resources);

  const gardenPanel = el('section', 'panel');
  gardenPanel.setAttribute('aria-label', 'Garden plots');
  const gardenTitle = el('h2', undefined, 'Garden');
  const gardenGrid = el('div', 'garden-grid');
  gardenPanel.append(gardenTitle, gardenGrid);

  const upgradesPanel = el('section', 'panel');
  upgradesPanel.setAttribute('aria-label', 'Upgrades');
  const upgradesTitle = el('h2', undefined, 'Upgrades');
  const upgradesList = el('div');
  upgradesPanel.append(upgradesTitle, upgradesList);

  const statsPanel = el('section', 'panel');
  statsPanel.setAttribute('aria-label', 'Statistics');
  const statsTitle = el('h2', undefined, 'Stats');
  const statsGrid = el('div', 'stats-grid');
  statsPanel.append(statsTitle, statsGrid);

  const main = el('main', 'app-main');
  main.id = 'main';
  main.append(eventBanner, meterPanel, resourcesPanel, gardenPanel, upgradesPanel, statsPanel);
  root.append(header, main);

  const toast = el('div', 'toast');
  toast.hidden = true;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.setAttribute('aria-atomic', 'true');
  document.body.append(toast);
  let toastTimer: number | undefined;

  function showToast(message: string): void {
    toast.textContent = message;
    toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 1800);
  }

  // ---- Plot nodes (built once, updated in place) ----
  const plotNodes = new Map<number, PlotNodes>();

  function buildPlot(plot: Plot): PlotNodes {
    const card = el('div', `plot-card ${plot.status}`);
    const head = el('div', 'plot-head');
    head.append(el('span', 'plot-name', plot.name));
    const status = el('span', `plot-status status-${plot.status}`, plot.status);
    head.append(status);

    const healthLabel = el('div', 'bar-label');
    const healthLabelText = el('span', undefined, 'Health');
    const healthLabelValue = el('span', undefined, '0%');
    healthLabel.append(healthLabelText, healthLabelValue);
    const healthBar = el('div', 'bar bar-health');
    healthBar.setAttribute('role', 'progressbar');
    healthBar.setAttribute('aria-label', `${plot.name} health`);
    healthBar.setAttribute('aria-valuemin', '0');
    healthBar.setAttribute('aria-valuemax', '100');
    healthBar.setAttribute('aria-valuenow', '0');
    const healthFill = el('div');
    healthFill.style.width = '0%';
    healthBar.append(healthFill);

    const growthLabel = el('div', 'bar-label');
    const growthLabelText = el('span', undefined, 'Growth');
    const growthLabelValue = el('span', undefined, '0%');
    growthLabel.append(growthLabelText, growthLabelValue);
    const growthBar = el('div', 'bar bar-growth');
    growthBar.setAttribute('role', 'progressbar');
    growthBar.setAttribute('aria-label', `${plot.name} growth`);
    growthBar.setAttribute('aria-valuemin', '0');
    growthBar.setAttribute('aria-valuemax', '100');
    growthBar.setAttribute('aria-valuenow', '0');
    const growthFill = el('div');
    growthFill.style.width = '0%';
    growthBar.append(growthFill);

    const actions = el('div', 'plot-actions');
    const water = el('button', undefined, 'Water');
    water.type = 'button';
    water.setAttribute('aria-label', `Water plot ${plot.name}, costs 1 compost`);
    water.addEventListener('click', () => onAction(s => {
      const r = tendPlot(s, plot.id, 'water');
      if (!r.ok) showToast('Not enough compost');
      return r.state;
    }));

    const prune = el('button', undefined, 'Prune');
    prune.type = 'button';
    prune.setAttribute('aria-label', `Prune plot ${plot.name}, costs 1 compost`);
    prune.addEventListener('click', () => onAction(s => {
      const r = tendPlot(s, plot.id, 'prune');
      if (!r.ok) showToast(r.reason === 'no-compost' ? 'Not enough compost' : 'Prune failed');
      return r.state;
    }));

    const shield = el('button', undefined, 'Shield');
    shield.type = 'button';
    shield.setAttribute('aria-label', `Shield plot ${plot.name}, costs 1 ward`);
    shield.addEventListener('click', () => onAction(s => {
      const r = tendPlot(s, plot.id, 'shield');
      if (!r.ok) showToast('Not enough ward');
      return r.state;
    }));

    const harvest = el('button', undefined, 'Harvest');
    harvest.type = 'button';
    harvest.setAttribute('aria-label', `Harvest plot ${plot.name}`);
    harvest.addEventListener('click', () => onAction(s => {
      const r = harvestPlot(s, plot.id);
      if (!r.ok) showToast('Plot not ready to harvest');
      return r.state;
    }));

    actions.append(water, prune, shield, harvest);
    card.append(head, healthLabel, healthBar, growthLabel, growthBar, actions);
    const nodes: PlotNodes = {
      card, status, healthFill, healthBar, healthLabel: healthLabelValue,
      growthFill, growthBar, growthLabel: growthLabelValue,
      water, prune, shield, harvest, lastStatus: plot.status,
    };
    return nodes;
  }

  function updatePlot(nodes: PlotNodes, plot: Plot, state: GameState): void {
    if (nodes.lastStatus !== plot.status) {
      nodes.card.className = `plot-card ${plot.status}`;
      nodes.status.className = `plot-status status-${plot.status}`;
      setText(nodes.status, plot.status);
      nodes.lastStatus = plot.status;
    }
    nodes.card.setAttribute('aria-label', `Plot ${plot.name}, ${plot.status}, health ${Math.round(plot.health)}, growth ${Math.round(plot.growth)}`);

    const hp = Math.round(plot.health);
    const gp = Math.round(plot.growth);
    nodes.healthFill.style.width = `${plot.health}%`;
    nodes.healthBar.setAttribute('aria-valuenow', String(hp));
    setText(nodes.healthLabel, `${hp}%`);
    nodes.growthFill.style.width = `${plot.growth}%`;
    nodes.growthBar.setAttribute('aria-valuenow', String(gp));
    setText(nodes.growthLabel, `${gp}%`);

    nodes.water.disabled = state.resources.compost < 1;
    nodes.prune.disabled = state.resources.compost < 1;
    nodes.shield.disabled = state.resources.ward < 1;
    nodes.harvest.disabled = plot.growth < 50;
    nodes.harvest.setAttribute('aria-label', `Harvest plot ${plot.name}, growth ${gp}`);
  }

  // ---- Upgrade nodes ----
  const upgradeNodes: UpgradeNodes[] = [];
  for (const def of UPGRADE_DEFS) {
    const row = el('div', 'upgrade-row');
    const info = el('div', 'upgrade-info');
    info.append(el('span', 'upgrade-name', def.label));
    info.append(el('span', 'upgrade-desc', def.description));
    const level = el('span', 'upgrade-level', 'Level 0/5');
    info.append(level);
    const btn = el('button', 'upgrade-btn', 'Buy');
    btn.type = 'button';
    btn.addEventListener('click', () => onAction(s => {
      const r = buyUpgrade(s, def.id);
      if (!r.ok) showToast(r.reason === 'no-signal' ? 'Not enough signal' : 'Upgrade unavailable');
      return r.state;
    }));
    row.append(info, btn);
    upgradesList.append(row);
    upgradeNodes.push({ row, level, btn, lastLevel: -1, lastCost: -1 });
  }

  // ---- Stats nodes ----
  const statDefs: [string, (s: GameState) => string][] = [
    ['Harvests', s => String(s.stats.harvests)],
    ['Repairs', s => String(s.stats.repairs)],
    ['Tendings', s => String(s.stats.tendings)],
    ['Survival', s => fmtTime(s.stats.survivalTime)],
    ['Peak interference', s => s.stats.interferenceSurvived.toFixed(1)],
  ];
  const statNodes: StatNodes[] = statDefs.map(([label]) => {
    const cell = el('div', 'stat');
    const value = el('div', 'value', '0');
    cell.append(value, el('div', 'label', label));
    statsGrid.append(cell);
    return { value, last: '' };
  });

  function render(state: GameState): void {
    // Event banner
    if (state.activeEvent) {
      const ev = state.activeEvent;
      const remaining = Math.max(0, ev.duration - (state.time - ev.startedAt));
      const key = `${ev.type}-${Math.ceil(remaining)}`;
      if (key !== lastEventKey) {
        lastEventKey = key;
        eventBanner.hidden = false;
        setText(eventLabel, `${EVENT_LABELS[ev.type] ?? ev.type} — ${remaining.toFixed(0)}s left`);
      }
    } else {
      if (lastEventKey !== '') {
        lastEventKey = '';
        eventBanner.hidden = true;
      }
    }

    // Meter
    const pct = Math.min(100, (state.interference / MAX_INTERFERENCE) * 100);
    meterFill.style.width = `${pct}%`;
    meterTrack.setAttribute('aria-valuenow', String(Math.round(state.interference)));
    setText(meterValue, state.interference.toFixed(1));
    setText(meterTime, fmtTime(state.time));

    // Resources
    setText(resSignalText, `Signal: ${Math.floor(state.resources.signal)}`);
    setText(resCompostText, `Compost: ${Math.floor(state.resources.compost)}`);
    setText(resWardText, `Ward: ${Math.floor(state.resources.ward)}`);
    tuneBtn.disabled = state.resources.signal < 1;

    // Garden
    for (const plot of state.plots) {
      let nodes = plotNodes.get(plot.id);
      if (!nodes) {
        nodes = buildPlot(plot);
        plotNodes.set(plot.id, nodes);
        gardenGrid.append(nodes.card);
      }
      updatePlot(nodes, plot, state);
    }

    // Upgrades
    for (let i = 0; i < UPGRADE_DEFS.length; i++) {
      const def = UPGRADE_DEFS[i];
      const nodes = upgradeNodes[i];
      const level = state.upgrades[def.id] ?? 0;
      const maxed = level >= MAX_UPGRADE_LEVEL;
      const cost = maxed ? null : upgradeCost(def.id, level);
      if (nodes.lastLevel !== level || nodes.lastCost !== cost) {
        nodes.lastLevel = level;
        nodes.lastCost = cost;
        setText(nodes.level, `Level ${level}/${MAX_UPGRADE_LEVEL}`);
        setText(nodes.btn, maxed ? 'Maxed' : `Buy (${cost} signal)`);
        nodes.btn.setAttribute('aria-label', `Buy ${def.label} upgrade, level ${level}, cost ${cost ?? 'none'} signal`);
      }
      nodes.btn.disabled = maxed || state.resources.signal < (cost ?? Infinity);
    }

    // Stats
    for (let i = 0; i < statDefs.length; i++) {
      const value = statDefs[i][1](state);
      const nodes = statNodes[i];
      if (nodes.last !== value) {
        nodes.last = value;
        setText(nodes.value, value);
      }
    }
  }

  tuneBtn.addEventListener('click', () => onAction(s => {
    const r = tuneAntenna(s);
    if (!r.ok) showToast('Not enough signal');
    return r.state;
  }));

  return { render, showToast };
}
