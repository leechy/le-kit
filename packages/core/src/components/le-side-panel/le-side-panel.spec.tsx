import { describe, it, expect, beforeAll } from '@jest/globals';
import { newSpecPage } from '@stencil/core/testing';
import { LeSidePanel } from './le-side-panel';
import {
  mockResizeObserver,
  shadowQuery,
  captureEvent,
  eventDetail,
} from '../../utils/test-helpers';

describe('le-side-panel spec', () => {
  beforeAll(() => {
    // Component uses ResizeObserver in connectedCallback. Mock it for spec safety
    // (Build.isBrowser=false in spec mode means it's never actually called, but
    // mocking avoids "not defined" errors if the guard ever changes).
    mockResizeObserver();
  });

  it('exposes default prop values', async () => {
    const page = await newSpecPage({
      components: [LeSidePanel],
      html: `<le-side-panel></le-side-panel>`,
    });
    const host = page.root as HTMLLeSidePanelElement;
    expect(host.side).toBe('start');
    expect(host.narrowBehavior).toBe('overlay');
    expect(host.panelWidth).toBe(280);
    expect(host.collapsed).toBe(false);
    expect(host.open).toBe(false);
    expect(host.showCloseButton).toBe(true);
  });

  it('shows inline panel when not collapsed (wide mode)', async () => {
    const page = await newSpecPage({
      components: [LeSidePanel],
      html: `<le-side-panel></le-side-panel>`,
    });
    // Without collapseAt, the component stays in wide mode (isNarrow=false,
    // responsiveReady=true). Not collapsed → layoutHasInlinePanel=true.
    const layout = shadowQuery(page.root!, '.layout');
    expect(layout.classList.contains('has-panel')).toBe(true);
    const inlinePanel = shadowQuery(page.root!, '.inline-panel');
    expect(inlinePanel.classList.contains('hidden')).toBe(false);
  });

  describe('animation suppression', () => {
    // The panel must appear in its place, not slide in: transitions stay off until
    // the mode is known and has been rendered once. (In spec mode there is no paint
    // to wait for, so the suppression is lifted right after that render.)
    const suppressed = (page: { rootInstance?: unknown }) =>
      (page.rootInstance as { suppressAnimation: boolean }).suppressAnimation;

    it('is lifted after the first render when there is nothing to measure', async () => {
      const page = await newSpecPage({
        components: [LeSidePanel],
        html: `<le-side-panel></le-side-panel>`,
      });
      await page.waitForChanges();
      expect(suppressed(page)).toBe(false);
    });

    it('stays on while the panel has no width to measure', async () => {
      // clientWidth is 0 in the mock DOM, like a panel inside a hidden container.
      const page = await newSpecPage({
        components: [LeSidePanel],
        html: `<le-side-panel collapse-at="900"></le-side-panel>`,
      });
      await page.waitForChanges();
      expect(suppressed(page)).toBe(true);
      const inlinePanel = shadowQuery(page.root!, '.inline-panel');
      expect(inlinePanel.classList.contains('no-transition')).toBe(true);
    });
  });

  describe('first render with collapse-at', () => {
    // In the browser the host is `display: inline` until the component's styles are
    // attached, so the measurement in componentWillLoad reads 0. The styles are in
    // place by the first render — the first read below is 0, later ones are real.
    async function loadMeasured(attrs: string, width: number) {
      const page = await newSpecPage({ components: [LeSidePanel], html: `<div></div>` });
      const host = page.doc.createElement('le-side-panel');
      attrs.split(' ').forEach(pair => {
        const [name, value = ''] = pair.split('=');
        host.setAttribute(name, value);
      });
      let reads = 0;
      Object.defineProperty(host, 'clientWidth', { get: () => (reads++ === 0 ? 0 : width) });
      page.body.appendChild(host);
      await page.waitForChanges();
      return host;
    }

    it('shows the inline panel right away when the container is wide enough', async () => {
      const host = await loadMeasured('collapse-at=900', 1500);
      expect(shadowQuery(host, '.host').classList.contains('wide')).toBe(true);
      expect(shadowQuery(host, '.inline-panel').classList.contains('hidden')).toBe(false);
    });

    it('lifts the animation suppression once the mode is rendered', async () => {
      const host = await loadMeasured('collapse-at=900', 1500);
      expect(shadowQuery(host, '.inline-panel').classList.contains('no-transition')).toBe(false);
    });

    it('renders narrow right away when the container is below collapse-at', async () => {
      const host = await loadMeasured('collapse-at=900', 600);
      expect(shadowQuery(host, '.host').classList.contains('narrow')).toBe(true);
      expect(shadowQuery(host, '.inline-panel').classList.contains('hidden')).toBe(true);
    });

    it('does not flash an open push panel that auto-hides on narrow', async () => {
      const host = await loadMeasured('collapse-at=900 narrow-behavior=push open', 600);
      expect(shadowQuery(host, '.inline-panel').classList.contains('hidden')).toBe(true);
    });
  });

  it('hides inline panel when collapsed (wide mode)', async () => {
    const page = await newSpecPage({
      components: [LeSidePanel],
      html: `<le-side-panel collapsed></le-side-panel>`,
    });
    const layout = shadowQuery(page.root!, '.layout');
    expect(layout.classList.contains('has-panel')).toBe(false);
    const inlinePanel = shadowQuery(page.root!, '.inline-panel');
    expect(inlinePanel.classList.contains('hidden')).toBe(true);
  });

  it('emits leSidePanelCollapsedChange when collapsed prop changes', async () => {
    const page = await newSpecPage({
      components: [LeSidePanel],
      html: `<le-side-panel></le-side-panel>`,
    });
    const spy = captureEvent(page.root!, 'leSidePanelCollapsedChange');
    page.root!.collapsed = true;
    await page.waitForChanges();
    expect(spy).toHaveBeenCalledTimes(1);
    const detail = eventDetail<{ collapsed: boolean; panelId?: string }>(spy);
    expect(detail.collapsed).toBe(true);
  });

  it('toggles collapsed via leSidePanelRequestToggle document event', async () => {
    const page = await newSpecPage({
      components: [LeSidePanel],
      html: `<le-side-panel></le-side-panel>`,
    });
    // @Listen('leSidePanelRequestToggle', { target: 'document' }) registers on
    // jsdom's document. In wide mode (no collapseAt), the toggle action sets collapsed.
    expect(page.root!.collapsed).toBe(false);
    document.dispatchEvent(
      new CustomEvent('leSidePanelRequestToggle', {
        bubbles: true,
        detail: { action: 'toggle' },
      }),
    );
    await page.waitForChanges();
    expect(page.root!.collapsed).toBe(true);
  });
});
