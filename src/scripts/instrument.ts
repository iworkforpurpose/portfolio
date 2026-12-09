import {
  BENCH_SCENARIOS,
  getModeReadout,
  getNextInspectMode,
  resolveCrtChannel,
  type InspectMode,
} from '../data/instrument';

const copyTimers = new WeakMap<HTMLElement, number>();
let lastLiveMessage = '';

export function applyInspectionState(root: HTMLElement, nextMode: InspectMode): void {
  const isBreak = nextMode === 'break';
  root.setAttribute('data-inspect-mode', nextMode);

  const switches = root.querySelectorAll<HTMLButtonElement>('[data-mode-switch]');
  for (const switchBtn of switches) {
    switchBtn.setAttribute('aria-checked', String(isBreak));
  }

  const lamps = root.querySelectorAll<HTMLElement>('[data-mode-lamp]');
  for (const lamp of lamps) {
    lamp.classList.toggle('pixel-lamp--persimmon', isBreak);
    lamp.classList.toggle('pixel-lamp--moss', !isBreak);
  }
}

export function applyCrtChannelState(
  crt: HTMLElement,
  buttons: NodeListOf<HTMLButtonElement>,
  rawChannelId: string | null | undefined,
): void {
  const spec = resolveCrtChannel(rawChannelId);
  crt.setAttribute('data-crt-channel', spec.id);

  const labelEl = crt.querySelector<HTMLElement>('[data-crt-label]');
  if (labelEl) {
    labelEl.textContent = spec.hudTitle;
  }

  const captionEl = crt.querySelector<HTMLElement>('[data-crt-caption]');
  if (captionEl) {
    captionEl.textContent = spec.caption;
  }

  for (const btn of buttons) {
    const btnTarget = btn.getAttribute('data-crt-target');
    btn.setAttribute('aria-pressed', String(btnTarget === spec.id));
  }
}

function initBench(): void {
  const root = document.querySelector<HTMLElement>('[data-inspection-root]');
  const bench = root?.querySelector<HTMLElement>('[data-bench]');
  const crt = bench?.querySelector<HTMLElement>('#v3-crt');
  const rocker = bench?.querySelector<HTMLButtonElement>('[data-mode-switch]');
  const prompt = bench?.querySelector<HTMLElement>('[data-bench-prompt]');
  const readout = bench?.querySelector<HTMLElement>('[data-mode-readout]');
  const decision = bench?.querySelector<HTMLAnchorElement>('[data-bench-decision]');
  const decisionLabel = decision?.querySelector<HTMLElement>('[data-bench-decision-label]');
  if (!root || !bench || !crt || !rocker || !readout || !decision || !decisionLabel) return;

  const keys = bench.querySelectorAll<HTMLButtonElement>('[data-crt-target]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let trace: Animation | undefined;
  let mode: InspectMode = 'build';
  let channel = resolveCrtChannel(crt.dataset.crtChannel);

  function showTrace(): void {
    trace?.cancel();
    if (reducedMotion.matches || !crt?.animate) return;
    const pulse =
      channel.id === 'voice' && crt.querySelector<SVGPathElement>(`[data-signal="${mode}"]`);
    if (!pulse) return;
    trace = pulse.animate(
      [
        { strokeDashoffset: '0', opacity: 1 },
        { strokeDashoffset: '-1', opacity: 1, offset: 0.82 },
        { strokeDashoffset: '-1', opacity: 0 },
      ],
      { duration: 360, easing: 'linear' },
    );
    trace.id = 'errata-trace';
  }

  function render(animate = false): void {
    if (!root || !crt || !readout || !decision || !decisionLabel) return;
    applyInspectionState(root, mode);
    applyCrtChannelState(crt, keys, channel.id);
    const scenario = BENCH_SCENARIOS[channel.id];
    if (prompt && prompt.textContent?.trim() !== scenario.prompt)
      prompt.textContent = scenario.prompt;
    const text = getModeReadout(mode, channel.id);
    if (readout.textContent?.trim() !== text) readout.textContent = text;
    decision.setAttribute('href', scenario.href);
    decisionLabel.textContent = scenario.link;
    if (animate) showTrace();
  }

  rocker.disabled = false;
  rocker.addEventListener('click', () => {
    mode = getNextInspectMode(mode);
    render(true);
  });
  for (const key of keys) {
    key.disabled = false;
    key.addEventListener('click', () => {
      const nextChannel = resolveCrtChannel(key.dataset.crtTarget);
      if (channel.id === nextChannel.id) return;
      channel = nextChannel;
      render(true);
    });
  }
  render();
}

function initLayerProbes(): void {
  const probes = document.querySelectorAll<HTMLElement>('[data-layer-probe]');
  for (const probe of probes) {
    const buttons = probe.querySelectorAll<HTMLButtonElement>('[data-probe-index]');
    const panels = probe.querySelectorAll<HTMLElement>('[data-probe-panel]');

    const visuals = probe.querySelectorAll<HTMLElement>('[data-probe-visual]');
    const controls = probe.querySelector<HTMLElement>('[data-probe-controls]');
    const status = probe.querySelector<HTMLElement>('[data-probe-status]');

    const select = (index: string, announce = false): void => {
      for (const peer of buttons)
        peer.setAttribute('aria-pressed', String(peer.dataset.probeIndex === index));
      for (const visual of visuals) visual.hidden = visual.dataset.probeVisual !== index;
      for (const panel of panels) {
        panel.hidden = panel.dataset.probePanel !== index;
        if (!panel.hidden && announce && status) {
          status.textContent = panel.querySelector('p')?.textContent?.trim() ?? '';
        }
      }
    };

    for (const btn of buttons) {
      btn.addEventListener('click', () => select(btn.dataset.probeIndex ?? '0', true));
    }
    select('0');
    if (controls) controls.hidden = false;
  }
}

function reportCopyResult(button: HTMLButtonElement, ok: boolean): void {
  const statusEl = button.nextElementSibling;
  if (!(statusEl instanceof HTMLElement)) return;

  const existingTimer = copyTimers.get(button);
  if (existingTimer !== undefined) {
    window.clearTimeout(existingTimer);
  }

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastLiveMessage) {
    message += '\u00A0';
  }
  lastLiveMessage = message;

  statusEl.textContent = '';
  statusEl.setAttribute('data-visible', 'true');
  statusEl.setAttribute('data-error', String(!ok));
  window.requestAnimationFrame(() => {
    statusEl.textContent = message;
  });

  const timeoutId = window.setTimeout(() => {
    statusEl.setAttribute('data-visible', 'false');
    statusEl.textContent = '';
  }, 2200);
  copyTimers.set(button, timeoutId);
}

async function copyTargetText(button: HTMLButtonElement, target: HTMLElement): Promise<void> {
  const text = target.innerText.trim();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    reportCopyResult(button, true);
  } catch {
    reportCopyResult(button, false);
  }
}

function initCopyButtons(): void {
  document.addEventListener(
    'command',
    (event: Event) => {
      const cmdEvent = event as Event & {
        command?: string;
        source?: Element;
        target?: EventTarget | null;
      };
      if (
        typeof cmdEvent.command === 'string' &&
        cmdEvent.command.startsWith('--copy') &&
        cmdEvent.source instanceof HTMLButtonElement &&
        cmdEvent.target instanceof HTMLElement
      ) {
        void copyTargetText(cmdEvent.source, cmdEvent.target);
      }
    },
    true,
  );

  if (!('CommandEvent' in window)) {
    document.addEventListener('click', (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const targetEl = event.target;
      if (!(targetEl instanceof Element)) return;
      const button = targetEl.closest<HTMLButtonElement>('button[command^="--copy"]');
      if (!button) return;
      const targetId = button.getAttribute('commandfor');
      if (!targetId) return;
      const sourceEl = document.getElementById(targetId);
      if (sourceEl) {
        void copyTargetText(button, sourceEl);
      }
    });
  }
}

function initDisabledControls(): void {
  const disabledControls = document.querySelectorAll<HTMLElement>('[aria-disabled="true"]');
  for (const control of disabledControls) {
    control.addEventListener('click', (event) => {
      event.preventDefault();
    });
  }
}

export function initPortfolioInstrument(): void {
  initBench();
  initLayerProbes();
  initCopyButtons();
  initDisabledControls();
}

if (typeof document !== 'undefined') {
  initPortfolioInstrument();
}
