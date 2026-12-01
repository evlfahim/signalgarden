# SignalGarden

A browser idle/survival garden where rising signal interference constantly threatens your plots — tend, upgrade, and sacrifice instead of passively growing resources.

## Screenshots

No screenshots yet — the app runs locally via `npm run dev` and can be captured with any browser screenshot tool. (Drop images into `docs/screenshots/` and reference them here.)

## Why SignalGarden?

| Alternative | SignalGarden |
| --- | --- |
| Generic idle games with flat timers | Interference pressure curve with escalating events, not passive growth |
| Unity/mobile-style idle survivals | Runs locally in the browser — TypeScript, no paid services |
| Vue/Pinia survival sagas | Framework-agnostic core engine, embeddable as a plugin |
| Static idle loops | Interference damages plots, forces repairs, unlocks survival-style choices |

## Features

- Interference meter that rises over time and spikes during events
- Garden plots that wither, recover, or collapse based on interference and tending
- Tend actions: water, prune, tune antenna, shield plot, harvest signal
- Upgrades: antenna, compost, ward, relay, almanac
- Survival events: static storm, dead zone, signal echo, overgrowth
- Offline progress with capped interference catch-up (4h cap)
- Save/load with schema validation and versioned migration
- Stats dashboard: harvests, repairs, survival time, interference survived
- Accessible keyboard controls and reduced-motion mode
- Framework-agnostic core engine + thin browser UI

## Install and run

```bash
npm install
npm run dev        # dev server (Vite)
npm run build      # production build
npm run preview    # serve the production build locally
```

## Tests

```bash
npm test           # full Vitest suite
npm run typecheck  # tsc --noEmit
```

## Plugin integration

SignalGardenCore is a framework-agnostic TypeScript module — pure state/reducer/tick functions with no DOM dependencies. Wrap it as a browser extension, Sentry/workshop panel, or VS Code-style panel:

1. Import `src/core` (or build it as a library).
2. Keep the `GameState` in your host app's store; call `tick` on your own interval.
3. Render a compact garden view with your own DOM/framework (`src/ui` is a reference adapter).
4. Persist via `serializeSave`/`parseSave`; validate with `validateSave` before trusting a save.

```ts
import { createInitialState, tick, parseSave, serializeSave } from 'signalgarden-core';

const state = parseSave(localStorage.getItem('sg') ?? '').state ?? createInitialState();
setInterval(() => {
  const next = tick(state, 0.1);
  localStorage.setItem('sg', serializeSave(next));
}, 100);
```

## Project layout

```
src/core/    framework-agnostic engine (pure functions, no DOM)
src/ui/      thin DOM adapter (app.ts, styles.css)
src/main.ts  entry point: load save, offline catch-up, tick loop, autosave
test/        Vitest suite (engine, events, upgrades, save, offline, a11y)
```

## Accessibility

Skip link + main landmark, progressbar roles with aria-valuenow/min/max, aria-live event banner and toast, keyboard focus outlines, reduced-motion support.
