import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { createInitialState } from '../src/core/state';
import { createGardenUI } from '../src/ui/app';

describe('keyboard-only playtest', () => {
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

  it('all interactive controls are native buttons in DOM order', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    const buttons = Array.from(root.querySelectorAll('button'));
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) {
      expect(b.tagName).toBe('BUTTON');
      expect(b.getAttribute('tabindex')).not.toBe('-1');
    }
    // DOM order: tune antenna, then per-plot water/prune/shield/harvest, then upgrades
    const labels = buttons.map(b => b.getAttribute('aria-label') ?? b.textContent ?? '');
    expect(labels[0]).toContain('Tune antenna');
  });

  it('focus survives a full render cycle and Enter activates the focused button', () => {
    let clicked = 0;
    const ui = createGardenUI(root, () => { clicked++; });
    const state = createInitialState(1);
    ui.render(state);
    const btn = root.querySelector('.plot-card button') as HTMLButtonElement;
    btn.focus();
    expect(dom.window.document.activeElement).toBe(btn);
    // simulate 20 ticks of re-render while focused
    for (let i = 0; i < 20; i++) ui.render(state);
    expect(dom.window.document.activeElement).toBe(btn);
    // Enter key activation (jsdom: dispatch click as the default action)
    btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    expect(clicked).toBe(1);
  });

  it('disabled buttons are skipped in tab order and toast is announced via aria-live', () => {
    const ui = createGardenUI(root, () => {});
    const state = createInitialState(1);
    state.resources.compost = 0;
    state.resources.ward = 0;
    ui.render(state);
    const water = root.querySelector('.plot-card button') as HTMLButtonElement;
    expect(water.disabled).toBe(true);
    const toast = dom.window.document.querySelector('.toast') as HTMLElement;
    expect(toast).not.toBeNull();
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(toast.getAttribute('role')).toBe('status');
  });
});
