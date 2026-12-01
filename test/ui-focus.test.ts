import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { createInitialState } from '../src/core/state';
import { createGardenUI } from '../src/ui/app';

describe('UI incremental rendering', () => {
  let dom: JSDOM;
  let root: HTMLElement;

  beforeEach(() => {
    dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { pretendToBeVisual: true });
    (globalThis as any).document = dom.window.document;
    (globalThis as any).window = dom.window;
    root = dom.window.document.querySelector('#app') as HTMLElement;
  });

  afterEach(() => {
    delete (globalThis as any).document;
    delete (globalThis as any).window;
  });

  it('preserves button identity and focus across renders', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    const btn = root.querySelector('.plot-card button') as HTMLButtonElement;
    btn.focus();
    expect(dom.window.document.activeElement).toBe(btn);
    ui.render(createInitialState(1));
    ui.render(createInitialState(1));
    const btn2 = root.querySelector('.plot-card button') as HTMLButtonElement;
    expect(btn2).toBe(btn);
    expect(dom.window.document.activeElement).toBe(btn);
  });

  it('does not rebuild plot cards on every render', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    const card = root.querySelector('.plot-card');
    ui.render(createInitialState(1));
    expect(root.querySelector('.plot-card')).toBe(card);
  });

  it('updates meter and stats text in place', () => {
    const ui = createGardenUI(root, () => {});
    const s = createInitialState(1);
    ui.render(s);
    const meterValue = root.querySelector('.meter-value') as HTMLElement;
    const statValue = root.querySelector('.stat .value') as HTMLElement;
    const s2 = { ...s, interference: 42.5, stats: { ...s.stats, harvests: 7 } };
    ui.render(s2);
    expect(root.querySelector('.meter-value')).toBe(meterValue);
    expect(meterValue.textContent).toBe('42.5');
    expect(root.querySelector('.stat .value')).toBe(statValue);
    expect(statValue.textContent).toBe('7');
  });
});
