# SignalGarden

A browser idle/survival garden where rising signal interference constantly threatens your plots. Tend, upgrade, and sacrifice — interference pressure, not passive growth, drives the game.

## Quick start

```bash
npm install
npm run dev        # dev server (Vite)
npm test           # run the Vitest suite
npm run typecheck  # tsc --noEmit
npm run build      # production build (tsc + vite build)
npm run preview    # serve the production build locally
```

## How it plays

- **Interference** rises over time and spikes during events (static storm, dead zone, signal echo, overgrowth).
- **Plots** wither as interference climbs; tend them (water, prune, shield) or harvest signal.
- **Upgrades** (antenna, compost, ward, relay, almanac) recalculate derived rates.
- **Offline progress** is capped at 4 hours of catch-up.
- **Save/load** via localStorage with schema validation and versioned migration.

## Project layout

```
src/core/    framework-agnostic engine (pure functions, no DOM)
  types.ts      state/plot/event/upgrade types
  state.ts      initial state, plot factory
  engine.ts     tick, tend, harvest, tune antenna, offline catch-up
  events.ts     seeded event system with escalating spikes
  upgrades.ts   upgrade defs, costs, derived rates
  save.ts       validateSave / parseSave / serializeSave, v0→v1 migration
src/ui/       thin DOM adapter (app.ts, styles.css)
src/main.ts   entry point: load save, offline catch-up, tick loop, autosave
test/         Vitest suite (engine, events, upgrades, save, offline, a11y)
```

## Core API (SignalGardenCore)

The engine is framework-agnostic — pure state/reducer/tick functions with no DOM dependencies:

```ts
import {
  createInitialState, tick, tendPlot, harvestPlot, tuneAntenna,
  buyUpgrade, applyOffline, validateSave, parseSave, serializeSave,
  type GameState, type TendKind, type UpgradeId,
} from './src/core';

let state = createInitialState(seed);
state = tick(state, 0.1);                    // advance game time
const { state: next, ok } = tendPlot(state, plotId, 'water');
state = harvestPlot(state, plotId).state;
state = applyOffline(state, elapsedSeconds); // capped catch-up
const json = serializeSave(state);
const { state: loaded, ok: valid } = parseSave(json);
```

## Plugin integration

SignalGardenCore can be embedded as a plugin (browser extension, workshop panel, VS Code-style panel):

1. Import `src/core` (or build it as a library) — no DOM, no browser APIs required.
2. Keep the `GameState` in your host app's store; call `tick` on your own interval.
3. Render a compact garden view with your own DOM/framework (the `src/ui` adapter is a reference implementation).
4. Persist via `serializeSave`/`parseSave`; validate with `validateSave` before trusting a save.

Example minimal adapter:

```ts
import { createInitialState, tick, parseSave, serializeSave } from 'signalgarden-core';

const state = parseSave(localStorage.getItem('sg') ?? '').state ?? createInitialState();
setInterval(() => {
  const next = tick(state, 0.1);
  localStorage.setItem('sg', serializeSave(next));
}, 100);
```

## Accessibility

- Skip link + main landmark, progressbar roles with aria-valuenow/min/max, aria-live event banner and toast
- Keyboard focus outlines (`:focus-visible`), reduced-motion support

## Testing

`npm test` runs the full Vitest suite (engine, events, upgrades, save migration, offline progress, persistence roundtrip, accessibility). Tests use temp files/databases only; no network access required.
