# SignalGarden

> A browser idle/survival garden where rising signal interference constantly threatens your plots, forcing tending, upgrades, and sacrifice decisions instead of passive resource growth.

Task: SignalGarden: browser idle/survival where signal interference grows and you tend a garden; better than generic idle games by adding interference pressure #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic idle games with flat timers: SignalGarden adds a growing interference pressure curve with escalating events
- Unity/mobile-style idle survivals: runs locally in the browser with TypeScript and no paid services
- Vue/Pinia survival sagas: keeps the core engine framework-agnostic so it can be embedded as a plugin
- Static idle loops: interference can damage plots, force repairs, and unlock survival-style choices

## Features
- Interference meter that rises over time and spikes during events
- Garden plots that wither, recover, or collapse based on interference and tending
- Tend actions: water, prune, tune antenna, shield plot, harvest signal
- Upgrades: antenna, compost, ward, relay, almanac
- Survival events: static storm, dead zone, signal echo, overgrowth
- Offline progress with capped interference catch-up
- Save/load with schema validation and migration
- Stats dashboard: harvests, repairs, survival time, interference survived
- Accessible keyboard controls and reduced-motion mode
- Framework-agnostic core engine plus thin browser UI

## Stack
TypeScript + Vite + Vitest + vanilla DOM UI (no paid services); core logic in a framework-agnostic package

## Becoming a plugin
Expose core as a framework-agnostic TypeScript module (SignalGardenCore) with pure state/reducer/tick functions and a small UI adapter; wrap as a browser extension, Sentry/workshop panel, or VS Code-style panel by importing the engine and rendering a compact garden view

## Steps
- [x] 1. Scaffold Vite + TypeScript project and add Vitest; run npm install and npm test
- [x] 2. Define core types and initial state: interference, plots, resources, upgrades, events; add unit tests
- [x] 3. Implement pure tick/reducer engine: interference growth, plot decay, tending, harvest, offline cap; test edge cases
- [x] 4. Add event system with deterministic seeded randomness and escalating interference spikes; test event triggers
- [x] 5. Add upgrades and derived rates; test recalculation and save migration
- [x] 6. Add save/load with schema validation and versioned migration; test corrupt and old saves
- [x] 7. Build browser UI: garden grid, interference meter, tend buttons, event banner, stats panel
- [x] 8. Wire UI to engine via a thin adapter and localStorage persistence; verify manual playtest
- [x] 9. Add offline progress calculation and cap; test with simulated elapsed time
- [x] 10. Add accessibility pass: keyboard focus, aria labels, reduced motion; run build and tests
- [x] 11. Add README with run/test/build commands and plugin integration notes
- [x] 12. Final check: npm run typecheck && npm test && npm run build
- [x] 13. Make UI rendering incremental (update only changed nodes/text instead of innerHTML='' + rebuild) or preserve focus across ticks so keyboard users keep focus on tend/upgrade buttons
- [ ] 14. Import MAX_INTERFERENCE from the core instead of hardcoding 150 in app.ts
- [ ] 15. Make prune update plot health/status and lastTendAt consistently with water/shield, and add failure feedback (toast/aria-live) for prune
- [ ] 16. Add a focus-preservation or render-diff test to the suite and re-verify keyboard-only playtest
