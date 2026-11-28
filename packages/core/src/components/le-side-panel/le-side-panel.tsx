import {
  Build,
  Component,
  Element,
  Event,
  EventEmitter,
  h,
  Listen,
  Prop,
  State,
  Watch,
} from '@stencil/core';
import { publishState, publishStateIfChanged } from '../../utils/state-bus';

export type LeSidePanelSide = 'start' | 'end';

/** State bus event: published whenever the panel's visibility state changes. */
const LE_SIDE_PANEL_STATE_EVENT = 'le-side-panel:state';

export type LeSidePanelState = {
  /** The panel is shown inline next to the content (not hidden, not only in an overlay). */
  visible: boolean;
  /** The container is narrower than `collapse-at`. */
  narrow: boolean;
  /** The narrow-mode panel (overlay / push) is open. */
  open: boolean;
  /** The wide-mode panel was collapsed by the user. */
  collapsed: boolean;
};
export type LeSidePanelNarrowBehavior = 'overlay' | 'push';
export type LeSidePanelToggleAction = 'toggle' | 'open' | 'close';

export type LeSidePanelRequestToggleDetail = {
  panelId?: string;
  action: LeSidePanelToggleAction;
};

type PersistedSidePanelState = {
  width?: number;
  collapsed?: boolean;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readCssVariablePixels(varName: string): number | undefined {
  if (!Build.isBrowser) {
    return undefined;
  }
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!v) {
    return undefined;
  }
  const parsed = Number.parseFloat(v);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseCollapseAtPx(value?: string): number | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  if (trimmed.startsWith('--')) {
    const fromVar = readCssVariablePixels(trimmed);
    return fromVar;
  }

  const numeric = Number.parseFloat(trimmed);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function normalizeMarginValue(value?: string | number): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value === 'number') {
    return `${value}px`;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function resolveOffsetValue(value: number | string | undefined, cssVarName: string): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    if (value === cssVarName) {
      const fromVar = readCssVariablePixels(cssVarName);
      return fromVar ?? 0;
    }
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

/**
 * A side panel next to the main content: inline on wide containers, an overlay
 * (or a push panel) when the container gets narrower than `collapse-at`.
 * Toggled by `le-side-panel-toggle` with the same `panel-id`.
 *
 * Usage notes:
 * - Show it in a container with a visible edge (a border, a background or a
 *   shadow): the panel slides in from the container's side, and without a
 *   visible edge it seems to come from nowhere.
 * - `--le-side-panel-margin` (or the `margin` prop) is the gap between the
 *   panel and the container's edges, and accepts any `margin` shorthand —
 *   e.g. `0 12px 0 0` for a gap on the outer side only. It disappears together
 *   with the panel; spacing of the main content belongs to the content itself
 *   (its own padding), so it stays the same whether the panel is shown or not.
 *
 * @slot - Main content
 * @slot panel - Panel content
 * @slot close-icon - Icon of the close button shown in overlay mode
 *
 * @cssprop --le-side-panel-margin - Gap between the panel and the container's edges; any `margin` shorthand
 * @cssprop --le-side-panel-border-radius - Panel corner radius
 * @cssprop --le-side-panel-backdrop - Overlay backdrop color
 * @cssprop --le-side-panel-transition - Show / hide transition
 */
@Component({
  tag: 'le-side-panel',
  styleUrl: 'le-side-panel.css',
  shadow: true,
})
export class LeSidePanel {
  @Element() el!: HTMLElement;

  /**
   * Optional id used to match toggle requests.
   * If set, the panel only responds to toggle events with the same `panelId`.
   */
  @Prop() panelId?: string;

  /** Which side the panel is attached to. */
  @Prop() side: LeSidePanelSide = 'start';

  /** Width breakpoint (in px or a CSS var like `--le-breakpoint-md`) below which the panel enters "narrow" mode. */
  @Prop() collapseAt?: string;

  /** Behavior when in narrow mode. */
  @Prop() narrowBehavior: LeSidePanelNarrowBehavior = 'overlay';

  /** Whether the panel is sticky (remains visible when scrolling). */
  @Prop({ mutable: true, reflect: true }) sticky: boolean = false;

  /** Minimum panel height (px) when sticky full-height logic is active. */
  @Prop() minPanelHeight: number = 200;

  /** Top offset for the sticky panel. */
  @Prop({ mutable: true, reflect: true }) top: number | 'under-header' = 0;

  /** Bottom offset for sticky full-height calculations. */
  @Prop({ mutable: true, reflect: true }) bottom: number | 'under-footer' = 0;

  /** Whether the sticky panel should stretch to full height. */
  @Prop({ mutable: true, reflect: true }) fullHeight: boolean = false;

  /**
   * Gap between the panel and the container's edges (sets `--le-side-panel-margin`).
   * A number is taken as px; a string is any CSS `margin` value, including shorthand
   * (e.g. `16px`, `var(--le-spacing-2)`, `0 12px 0 0`).
   */
  @Prop() margin?: string | number;

  /**
   * Panel open state for narrow mode.
   * - overlay: controls modal drawer visibility
   * - push: controls whether panel is shown (non-modal)
   */
  @Prop({ mutable: true, reflect: true }) open: boolean = false;

  /** Panel collapsed state for wide mode (fully hidden). */
  @Prop({ mutable: true, reflect: true }) collapsed: boolean = false;

  /** Default panel width in pixels. */
  @Prop() panelWidth: number = 280;

  /** Minimum allowed width when resizable. */
  @Prop() minPanelWidth: number = 220;

  /** Maximum allowed width when resizable. */
  @Prop() maxPanelWidth: number = 420;

  /** Allows users to resize the panel by dragging its edge. */
  @Prop() resizable: boolean = false;

  /** When set, panel width + collapsed state are persisted in localStorage. */
  @Prop() persistKey?: string;

  /** Show a close button inside the panel (primarily used in narrow overlay mode). */
  @Prop() showCloseButton: boolean = true;

  /** When crossing to wide mode, automatically show the panel (collapsed=false). */
  @Prop() autoShowOnWide: boolean = true;

  /** When crossing to narrow mode, automatically hide the panel (open=false). */
  @Prop() autoHideOnNarrow: boolean = true;

  /** Accessible label for the panel navigation region. */
  @Prop() panelLabel: string = 'Navigation';

  @Event({ eventName: 'leSidePanelOpenChange', bubbles: true, composed: true })
  leSidePanelOpenChange!: EventEmitter<{ open: boolean; panelId?: string }>;

  @Event({ eventName: 'leSidePanelCollapsedChange', bubbles: true, composed: true })
  leSidePanelCollapsedChange!: EventEmitter<{ collapsed: boolean; panelId?: string }>;

  @Event({ eventName: 'leSidePanelWidthChange', bubbles: true, composed: true })
  leSidePanelWidthChange!: EventEmitter<{ width: number; panelId?: string }>;

  @State() private isNarrow: boolean = false;
  @State() private responsiveReady: boolean = false;
  @State() private overlayMounted: boolean = false;
  @State() private overlayVisible: boolean = false;
  @State() private currentWidthPx!: number;
  @State() private resizing: boolean = false;
  @State() private suppressAnimation: boolean = true;

  private resizeObserver?: ResizeObserver;
  private firstRenderDone = false;
  private animationReleaseScheduled = false;
  /** The last measurement found no width: the panel is not displayed. */
  private hasNoSize = false;
  /**
   * The mode read during the first render, used until the first real measurement
   * sets the state. Kept out of `@State`: state must not change while rendering.
   */
  private firstRenderNarrow?: boolean;
  private panelEl?: HTMLElement;
  private overlayWrapEl?: HTMLElement;
  private focusedBeforeOpen?: HTMLElement | null;
  private stickyMetricsFrame?: number;

  private dragPointerId?: number;
  private dragStartX?: number;
  private dragStartWidth?: number;

  connectedCallback() {
    this.restorePersistedState();
    this.currentWidthPx = clamp(
      this.currentWidthPx || this.panelWidth,
      this.minPanelWidth,
      this.maxPanelWidth,
    );

    if (Build.isBrowser && 'ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        this.recomputeNarrow();
        this.scheduleStickyMetricsUpdate();
      });
      this.resizeObserver.observe(this.el);
    } else if (Build.isBrowser) {
      // No ResizeObserver: make sure there is at least one post-layout measurement.
      requestAnimationFrame(() => this.recomputeNarrow());
    }

    if (Build.isBrowser) {
      window.addEventListener('scroll', this.onWindowViewportChange, { passive: true });
      window.addEventListener('resize', this.onWindowViewportChange, { passive: true });
    }
  }

  componentWillLoad() {
    this.recomputeNarrow();
  }

  componentDidLoad() {
    this.scheduleStickyMetricsUpdate();
  }

  componentDidRender() {
    this.releaseAnimationOnceSettled();

    // The mode is unknown until the first measurement; don't publish a guess.
    if (!this.responsiveReady) return;

    // setAttribute/removeAttribute rather than toggleAttribute: Stencil's mock DOM lacks the latter.
    if (this.isNarrow) this.el.setAttribute('narrow', '');
    else this.el.removeAttribute('narrow');
    publishStateIfChanged<LeSidePanelState>(this.el, LE_SIDE_PANEL_STATE_EVENT, this.stateKey, {
      visible: !this.isNarrow ? !this.collapsed : this.narrowBehavior === 'push' && this.open,
      narrow: this.isNarrow,
      open: this.open,
      collapsed: this.collapsed,
    });
  }

  /**
   * The panel must appear in its place, not slide in. Transitions stay off until
   * the mode is known (which may be long after load, e.g. inside an inactive tab)
   * and the panel has been painted in that mode once.
   */
  private releaseAnimationOnceSettled() {
    if (!this.suppressAnimation || this.animationReleaseScheduled) return;
    if (!this.responsiveReady && this.firstRenderNarrow === undefined) return;

    this.animationReleaseScheduled = true;
    if (!Build.isBrowser) {
      this.suppressAnimation = false;
      return;
    }
    // Two frames: the first one paints the panel with transitions off.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        this.suppressAnimation = false;
      }),
    );
  }

  /** State bus key: the element id, falling back to `panel-id`. */
  private get stateKey(): string {
    return this.el.id || this.panelId || '';
  }

  disconnectedCallback() {
    publishState(this.el, LE_SIDE_PANEL_STATE_EVENT, this.stateKey, undefined);
    this.resizeObserver?.disconnect();
    this.teardownDragListeners();
    this.clearStickyMetricsFrame();

    if (Build.isBrowser) {
      window.removeEventListener('scroll', this.onWindowViewportChange as any);
      window.removeEventListener('resize', this.onWindowViewportChange as any);
    }
  }

  private isModalOverlayActive(): boolean {
    return this.isNarrow && this.narrowBehavior === 'overlay' && this.open;
  }

  private syncOverlayToState() {
    const shouldUseOverlay = this.isNarrow && this.narrowBehavior === 'overlay';
    if (!shouldUseOverlay) {
      this.overlayVisible = false;
      this.overlayMounted = false;
      return;
    }

    if (this.open) {
      if (!this.overlayMounted) {
        this.overlayMounted = true;
        this.overlayVisible = false;
        requestAnimationFrame(() => {
          if (this.isNarrow && this.narrowBehavior === 'overlay' && this.open) {
            this.overlayVisible = true;
            this.focusFirstInsidePanel();
          }
        });
      }
      return;
    }

    // Closed: allow unmount to be handled by transition end / fallback timeout.
    this.overlayVisible = false;
  }

  @Watch('panelWidth')
  protected onPanelWidthChanged() {
    if (!Number.isFinite(this.panelWidth)) {
      return;
    }
    if (!this.resizing) {
      this.currentWidthPx = clamp(
        this.panelWidth || 280,
        this.minPanelWidth || 220,
        this.maxPanelWidth || 800,
      );
      this.persistState();
    }
  }

  @Watch('collapsed')
  protected onCollapsedChanged() {
    this.persistState();
    this.leSidePanelCollapsedChange.emit({ collapsed: this.collapsed, panelId: this.panelId });
  }

  @Watch('open')
  protected onOpenChanged(newValue: boolean) {
    const shouldUseOverlay = this.isNarrow && this.narrowBehavior === 'overlay';

    if (!shouldUseOverlay) {
      this.persistState();
      this.leSidePanelOpenChange.emit({ open: this.open, panelId: this.panelId });
      return;
    }

    if (newValue) {
      this.focusedBeforeOpen = (document.activeElement as HTMLElement) || null;
      this.overlayMounted = true;
      this.overlayVisible = false;
      requestAnimationFrame(() => {
        this.overlayVisible = true;
        this.focusFirstInsidePanel();
      });
    } else {
      this.overlayVisible = false;
      this.persistState();
      this.restoreFocusAfterClose();

      // Fallback: if transitionend doesn't fire, ensure overlay unmounts.
      // (e.g. interrupted transitions or unusual browser behavior)
      window.setTimeout(() => {
        const shouldUseOverlay = this.isNarrow && this.narrowBehavior === 'overlay';
        if (shouldUseOverlay && !this.open && !this.overlayVisible) {
          this.overlayMounted = false;
        }
      }, 350);
    }

    this.leSidePanelOpenChange.emit({ open: this.open, panelId: this.panelId });
  }

  @Watch('collapseAt')
  @Watch('narrowBehavior')
  protected onResponsivePropChanged() {
    this.recomputeNarrow();
    this.scheduleStickyMetricsUpdate();
  }

  @Watch('sticky')
  @Watch('fullHeight')
  @Watch('top')
  @Watch('bottom')
  @Watch('minPanelHeight')
  protected onStickyLayoutPropChanged() {
    this.scheduleStickyMetricsUpdate();
  }

  private onWindowViewportChange = () => {
    this.scheduleStickyMetricsUpdate();
  };

  private clearStickyMetricsFrame() {
    if (!Build.isBrowser) {
      this.stickyMetricsFrame = undefined;
      return;
    }
    if (this.stickyMetricsFrame !== undefined) {
      cancelAnimationFrame(this.stickyMetricsFrame);
      this.stickyMetricsFrame = undefined;
    }
  }

  private scheduleStickyMetricsUpdate() {
    if (!Build.isBrowser) {
      return;
    }

    this.clearStickyMetricsFrame();
    this.stickyMetricsFrame = requestAnimationFrame(() => {
      this.stickyMetricsFrame = undefined;
      this.updateStickyMetrics();
    });
  }

  private resolveTopOffsetPx(): number {
    if (this.top === 'under-header') {
      return resolveOffsetValue('--le-header-height', '--le-header-height');
    }
    return resolveOffsetValue(this.top, '--le-header-height');
  }

  private resolveBottomOffsetPx(): number {
    if (this.bottom === 'under-footer') {
      return resolveOffsetValue('--le-footer-height', '--le-footer-height');
    }
    return resolveOffsetValue(this.bottom, '--le-footer-height');
  }

  private updateStickyMetrics() {
    if (!Build.isBrowser) {
      return;
    }

    const topPx = this.resolveTopOffsetPx();
    const bottomPx = this.resolveBottomOffsetPx();

    this.el.style.setProperty('--le-side-panel-top', `${topPx}px`);
    this.el.style.setProperty('--le-side-panel-bottom', `${bottomPx}px`);

    if (!(this.sticky && this.fullHeight)) {
      this.el.style.removeProperty('--le-side-panel-effective-top');
      this.el.style.removeProperty('--le-side-panel-viewport-height');
      return;
    }

    const hostRect = this.el.getBoundingClientRect();
    const isNarrowOverlayMode = this.isNarrow && this.narrowBehavior === 'overlay';
    const viewportBottom = window.innerHeight - bottomPx;
    const effectiveTop = isNarrowOverlayMode ? topPx : Math.max(topPx, hostRect.top);

    // Space available in viewport for the panel body.
    const availableViewportHeight = Math.max(0, viewportBottom - effectiveTop);
    // In narrow overlay mode, panel should be viewport-anchored and not constrained
    // by parent component bounds.
    const availableContainerHeight = isNarrowOverlayMode
      ? Number.POSITIVE_INFINITY
      : Math.max(0, hostRect.bottom - effectiveTop);

    // Keep the panel inside both viewport and parent container bounds.
    let viewportHeight = Math.min(availableViewportHeight, availableContainerHeight);

    if (viewportHeight > 0) {
      const minRequested = Number.isFinite(this.minPanelHeight)
        ? Math.max(0, this.minPanelHeight)
        : 0;
      const minApplied = Math.min(minRequested, availableViewportHeight, availableContainerHeight);
      viewportHeight = Math.max(viewportHeight, minApplied);
    }

    this.el.style.setProperty('--le-side-panel-effective-top', `${effectiveTop}px`);
    this.el.style.setProperty('--le-side-panel-viewport-height', `${viewportHeight}px`);
    this.el.style.setProperty(
      '--le-side-panel-min-height',
      `${Math.max(0, this.minPanelHeight)}px`,
    );
  }

  @Listen('keydown', { target: 'document', capture: true })
  protected onDocumentKeyDown(ev: KeyboardEvent) {
    if (!Build.isBrowser) {
      return;
    }
    if (!this.isModalOverlayActive()) {
      return;
    }

    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      this.open = false;
      return;
    }

    if (ev.key !== 'Tab') {
      return;
    }

    const panel = this.panelEl;
    if (!panel) {
      return;
    }

    const focusables = this.getFocusableElements(panel);
    if (focusables.length === 0) {
      ev.preventDefault();
      try {
        panel.focus();
      } catch {
        // ignore
      }
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (ev.shiftKey) {
      if (!active || active === first || !panel.contains(active)) {
        ev.preventDefault();
        try {
          last.focus();
        } catch {
          // ignore
        }
      }
    } else {
      if (active === last) {
        ev.preventDefault();
        try {
          first.focus();
        } catch {
          // ignore
        }
      }
    }
  }

  @Listen('leSidePanelRequestToggle', { target: 'document' })
  protected onToggleRequest(ev: CustomEvent<LeSidePanelRequestToggleDetail>) {
    const detail = ev.detail;
    if (!detail || !detail.action) {
      return;
    }

    // panelId matching rules:
    // - If this panel has panelId: respond only when detail.panelId matches.
    // - If this panel has no panelId: respond only when detail.panelId is empty.
    const requestedId = detail.panelId || '';
    const myId = this.panelId || '';
    if (myId !== requestedId) {
      return;
    }

    if (this.isNarrow) {
      this.applyActionToOpen(detail.action);
    } else {
      this.applyActionToCollapsed(detail.action);
    }
  }

  private applyActionToOpen(action: LeSidePanelToggleAction) {
    if (action === 'open') {
      this.open = true;
      return;
    }
    if (action === 'close') {
      this.open = false;
      return;
    }
    this.open = !this.open;
  }

  private applyActionToCollapsed(action: LeSidePanelToggleAction) {
    if (action === 'open') {
      this.collapsed = false;
      return;
    }
    if (action === 'close') {
      this.collapsed = true;
      return;
    }
    this.collapsed = !this.collapsed;
  }

  private recomputeNarrow() {
    const collapseAtPx = parseCollapseAtPx(this.collapseAt);
    if (!collapseAtPx) {
      this.isNarrow = false;
      this.responsiveReady = true;
      this.syncOverlayToState();
      return;
    }

    const width = this.el.clientWidth;

    // No width: the panel is not displayed (first paint, an inactive tab, a closed
    // popup). Don't guess a mode, and keep the one we already know — so a panel that
    // is hidden and shown again is still in its place, with nothing to animate.
    if (!(width > 0)) {
      this.hasNoSize = true;
      return;
    }

    const nextIsNarrow = width < collapseAtPx;

    // Shown again in another mode (its container was resized while hidden):
    // it has to appear in the new place, not move there.
    if (this.hasNoSize && this.responsiveReady && nextIsNarrow !== this.isNarrow) {
      this.suppressAnimation = true;
      this.animationReleaseScheduled = false;
    }
    this.hasNoSize = false;
    this.responsiveReady = true;

    const prevIsNarrow = this.isNarrow;
    this.isNarrow = nextIsNarrow;

    if (prevIsNarrow !== nextIsNarrow) {
      if (nextIsNarrow) {
        if (this.autoHideOnNarrow) {
          this.open = false;
        }
      } else {
        // entering wide mode
        this.open = false;
        this.overlayVisible = false;
        this.overlayMounted = false;

        if (this.autoShowOnWide) {
          this.collapsed = false;
        }
      }
    }

    this.syncOverlayToState();
  }

  /**
   * Until the component's styles are attached the host is `display: inline` and
   * has no width, so the measurement in `componentWillLoad` cannot tell the mode.
   * By the first render the styles are in place: read the width once more, so the
   * panel is drawn in its final place right away instead of appearing a frame later.
   * The state itself is set by the first ResizeObserver callback.
   */
  private measureForFirstRender() {
    if (this.firstRenderDone) return;
    this.firstRenderDone = true;
    if (this.responsiveReady) return;

    const collapseAtPx = parseCollapseAtPx(this.collapseAt);
    const width = this.el.clientWidth;
    if (collapseAtPx && width > 0) {
      this.firstRenderNarrow = width < collapseAtPx;
    }
  }

  private restorePersistedState() {
    if (!Build.isBrowser || !this.persistKey) {
      return;
    }
    try {
      const raw = window.localStorage.getItem(this.persistKey);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as PersistedSidePanelState;
      if (typeof parsed.width === 'number' && Number.isFinite(parsed.width)) {
        this.currentWidthPx = parsed.width;
      }
      if (typeof parsed.collapsed === 'boolean') {
        this.collapsed = parsed.collapsed;
      }
    } catch {
      // ignore
    }
  }

  private persistState() {
    if (!Build.isBrowser || !this.persistKey) {
      return;
    }
    const payload: PersistedSidePanelState = {
      width: this.currentWidthPx,
      collapsed: this.collapsed,
    };
    try {
      window.localStorage.setItem(this.persistKey, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  private focusFirstInsidePanel() {
    if (!Build.isBrowser) {
      return;
    }

    const root = this.panelEl;
    if (!root) {
      return;
    }

    const candidates = this.getFocusableElements(root);
    for (const el of candidates) {
      if (el.hasAttribute('disabled')) {
        continue;
      }
      const tabindex = el.getAttribute('tabindex');
      if (tabindex === '-1') {
        continue;
      }
      try {
        el.focus();
        return;
      } catch {
        // ignore
      }
    }
  }

  private getFocusableElements(root: HTMLElement): HTMLElement[] {
    const selector = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';
    const all = Array.from(root.querySelectorAll<HTMLElement>(selector));
    return all.filter(el => {
      if (el.hasAttribute('disabled')) {
        return false;
      }
      const tabindex = el.getAttribute('tabindex');
      if (tabindex === '-1') {
        return false;
      }
      return true;
    });
  }

  private restoreFocusAfterClose() {
    if (!Build.isBrowser) {
      return;
    }
    const prev = this.focusedBeforeOpen;
    this.focusedBeforeOpen = null;
    if (prev && document.contains(prev)) {
      try {
        prev.focus();
      } catch {
        // ignore
      }
    }
  }

  private onOverlayTransitionEnd = (ev: TransitionEvent) => {
    if (ev.target !== this.overlayWrapEl) {
      return;
    }
    if (ev.propertyName !== 'transform') {
      return;
    }

    const shouldUseOverlay = this.isNarrow && this.narrowBehavior === 'overlay';
    if (!shouldUseOverlay) {
      return;
    }

    if (!this.open && !this.overlayVisible) {
      this.overlayMounted = false;
    }
  };

  private onOverlayPointerDown = (ev: PointerEvent) => {
    // Close on any click outside the panel.
    const panel = this.panelEl;
    if (!panel) {
      return;
    }
    const path = ev.composedPath();
    if (!path.includes(panel)) {
      this.open = false;
    }
  };

  private startResizeDrag = (ev: PointerEvent) => {
    if (!this.resizable) {
      return;
    }
    // No resizing if fully hidden.
    if (!this.isNarrow && this.collapsed) {
      return;
    }
    if (this.isNarrow && this.narrowBehavior === 'overlay' && !this.open) {
      return;
    }
    if (this.isNarrow && this.narrowBehavior === 'push' && !this.open) {
      return;
    }

    this.resizing = true;
    this.dragPointerId = ev.pointerId;
    this.dragStartX = ev.clientX;
    this.dragStartWidth = this.currentWidthPx;

    (ev.currentTarget as HTMLElement)?.setPointerCapture?.(ev.pointerId);

    window.addEventListener('pointermove', this.onResizeDragMove, { passive: false });
    window.addEventListener('pointerup', this.onResizeDragEnd, { passive: true });
    window.addEventListener('pointercancel', this.onResizeDragEnd, { passive: true });
  };

  private onResizeDragMove = (ev: PointerEvent) => {
    if (!this.resizing || this.dragPointerId !== ev.pointerId) {
      return;
    }
    ev.preventDefault();

    const startX = this.dragStartX ?? ev.clientX;
    const startWidth = this.dragStartWidth ?? this.currentWidthPx;

    const delta = ev.clientX - startX;
    const dir = this.side === 'start' ? 1 : -1;
    const nextWidth = clamp(startWidth + delta * dir, this.minPanelWidth, this.maxPanelWidth);
    this.currentWidthPx = nextWidth;
    this.leSidePanelWidthChange.emit({ width: this.currentWidthPx, panelId: this.panelId });
  };

  private onResizeDragEnd = (ev: PointerEvent) => {
    if (!this.resizing || this.dragPointerId !== ev.pointerId) {
      return;
    }

    this.resizing = false;
    this.dragPointerId = undefined;
    this.dragStartX = undefined;
    this.dragStartWidth = undefined;

    this.teardownDragListeners();
    this.persistState();
    this.leSidePanelWidthChange.emit({ width: this.currentWidthPx, panelId: this.panelId });
  };

  private teardownDragListeners() {
    window.removeEventListener('pointermove', this.onResizeDragMove as any);
    window.removeEventListener('pointerup', this.onResizeDragEnd as any);
    window.removeEventListener('pointercancel', this.onResizeDragEnd as any);
  }

  private renderPanelInner(opts: { renderPanelSlot: boolean; isOverlay: boolean }) {
    const { renderPanelSlot, isOverlay } = opts;
    const showClose = this.showCloseButton && isOverlay;
    const tabIndex = isOverlay ? -1 : null;

    return (
      <div
        class={{
          panel: true,
          start: this.side === 'start',
          end: this.side === 'end',
          resizing: this.resizing,
        }}
        part="panel"
        ref={el => (this.panelEl = el as HTMLElement)}
        role="navigation"
        aria-label={this.panelLabel}
        tabindex={tabIndex as any}
      >
        {showClose ? (
          <le-side-panel-toggle
            panel-id={this.panelId}
            action="toggle"
            shortcut="Mod+B"
            variant="clear"
            class="close"
            part="close-button"
            aria-label="Close panel"
            icon-only="true"
            onClick={() => (this.open = false)}
          >
            <slot name="close-icon" slot="icon-only">
              <le-icon name={`side-panel-${this.side}`} />
            </slot>
          </le-side-panel-toggle>
        ) : null}

        <div class="panel-scroller" part="panel-scroller">
          {renderPanelSlot ? <slot name="panel" /> : null}
        </div>

        {this.resizable ? (
          <le-drag-handle
            class={{
              'is-dragging': this.resizing,
            }}
            orientation="vertical"
            placement={this.side === 'start' ? 'end' : 'start'}
            part="resize-handle"
            role="separator"
            aria-orientation="vertical"
            tabindex={-1}
            onPointerDown={this.startResizeDrag}
          >
            Drag panel edge to resize width.
          </le-drag-handle>
        ) : null}
      </div>
    );
  }

  render() {
    const hostStyle: Record<string, string> = {
      '--le-side-panel-width': `${this.currentWidthPx}px`,
    };

    const normalizedMargin = normalizeMarginValue(this.margin);
    if (normalizedMargin) {
      hostStyle['--le-side-panel-margin'] = normalizedMargin;
    }

    if (typeof this.top === 'number' && Number.isFinite(this.top)) {
      hostStyle['--le-side-panel-top'] = `${this.top}px`;
    }
    if (typeof this.bottom === 'number' && Number.isFinite(this.bottom)) {
      hostStyle['--le-side-panel-bottom'] = `${this.bottom}px`;
    }

    this.measureForFirstRender();

    // Before the first real measurement, fall back to what the first render read.
    const fromFirstRender = !this.responsiveReady && this.firstRenderNarrow !== undefined;
    const isNarrow = fromFirstRender ? this.firstRenderNarrow! : this.isNarrow;
    // The first measurement closes a narrow panel when `autoHideOnNarrow` is set.
    const open = fromFirstRender && isNarrow && this.autoHideOnNarrow ? false : this.open;

    const isOverlay = isNarrow && this.narrowBehavior === 'overlay';
    const isModalOverlayOpen = isOverlay && open;

    const allowPanel = this.responsiveReady || fromFirstRender;

    const showWidePanel = allowPanel && !isNarrow && !this.collapsed;
    const showNarrowPushPanel = allowPanel && isNarrow && this.narrowBehavior === 'push' && open;

    const layoutHasInlinePanel = showWidePanel || showNarrowPushPanel;

    return (
      <div
        class={{
          host: true,
          narrow: isNarrow,
          wide: !isNarrow,
          overlay: isOverlay,
          push: !isOverlay,
          collapsed: !isNarrow && this.collapsed,
        }}
        style={hostStyle as any}
        data-resizing={this.resizing ? 'true' : null}
      >
        {/* Wide + narrow push layout */}
        <div
          class={{
            'layout': true,
            'has-panel': layoutHasInlinePanel,
            'start': this.side === 'start',
            'end': this.side === 'end',
          }}
        >
          <div
            class={{
              'inline-panel': true,
              'hidden': !layoutHasInlinePanel,
              'no-transition': this.suppressAnimation,
              'sticky': this.sticky,
              'under-header': this.sticky && this.top === 'under-header',
              'full-height': this.sticky && this.fullHeight,
            }}
            part="inline-panel"
            aria-hidden={!layoutHasInlinePanel ? 'true' : null}
          >
            {/* In narrow overlay mode, only the overlay should own the named slot. */}
            {this.renderPanelInner({ renderPanelSlot: !isOverlay, isOverlay })}
          </div>

          <div class="content" part="content" aria-hidden={isModalOverlayOpen ? 'true' : null}>
            <slot />
          </div>
        </div>

        {/* Narrow overlay modal (contained within this component) */}
        {allowPanel && isOverlay && this.overlayMounted ? (
          <div
            class={{ overlayRoot: true, visible: this.overlayVisible }}
            part="scrim"
            role="presentation"
            onPointerDown={this.onOverlayPointerDown}
            aria-hidden={isModalOverlayOpen ? null : 'true'}
          >
            <div
              class={{
                overlayPanelWrap: true,
                visible: this.overlayVisible,
                start: this.side === 'start',
                end: this.side === 'end',
              }}
              part="overlay"
              ref={el => (this.overlayWrapEl = el as HTMLElement)}
              onTransitionEnd={this.onOverlayTransitionEnd}
              role="dialog"
              aria-modal="true"
            >
              {this.renderPanelInner({ renderPanelSlot: true, isOverlay })}
            </div>
          </div>
        ) : null}
      </div>
    );
  }
}
