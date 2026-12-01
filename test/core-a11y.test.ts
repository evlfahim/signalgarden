import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { createInitialState } from '../src/core/state';
import { createGardenUI } from '../src/ui/app';

describe('UI accessibility', () => {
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

  it('renders landmarks, skip-link target, and progressbar roles', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    expect(root.querySelector('main#main')).toBeTruthy();
    expect(root.querySelector('header')).toBeTruthy();
    expect(root.querySelectorAll('[role="progressbar"]').length).toBeGreaterThan(0);
    expect(root.querySelector('.meter-track')?.getAttribute('aria-valuenow')).toBeTruthy();
  });

  it('plot cards expose aria-labels and buttons have aria-labels', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    const cards = root.querySelectorAll('.plot-card');
    expect(cards.length).toBe(6);
    for (const c of cards) expect(c.getAttribute('aria-label')).toBeTruthy();
    const buttons = root.querySelectorAll('button');
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b.getAttribute('aria-label')).toBeTruthy();
  });

  it('event banner is aria-live and hidden when no event', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    const banner = root.querySelector('.event-banner') as HTMLElement;
    expect(banner.getAttribute('aria-live')).toBe('polite');
    expect(banner.hidden).toBe(true);
  });

  it('toast is aria-live and shows messages', () => {
    const ui = createGardenUI(root, () => {});
    ui.render(createInitialState(1));
    ui.showToast('hello');
    const toast = dom.window.document.querySelector('.toast') as HTMLElement;
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(toast.textContent).toBe('hello');
    expect(toast.hidden).toBe(false);
  });
});
