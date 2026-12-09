import {
  MAX_TURN_DELAY_MS,
  MIN_TURN_DELAY_MS,
  SYNTHETIC_HAAN_CUE,
  SYNTHETIC_SUSTAINED_CUE,
  createInitialTurnDetectionState,
  resetTurnDetectionState,
  setAdaptiveInterruptions,
  setCallerCue,
  setDetectorDelayMs,
  type CallerCue,
  type TurnDetectionState,
} from '../../lib/lab/turn-detection';

function initTurnDetectionLab(): void {
  const root = document.querySelector<HTMLElement>('[data-lab-turn-detection]');
  if (!root) return;

  let state: TurnDetectionState = createInitialTurnDetectionState();

  const slider = root.querySelector<HTMLInputElement>('[data-delay-slider]');
  const delayOutput = root.querySelector<HTMLElement>('[data-delay-output]');
  const presetButtons = root.querySelectorAll<HTMLButtonElement>('[data-delay-preset]');
  const adaptiveSwitch = root.querySelector<HTMLButtonElement>('[data-adaptive-switch]');
  const cueButtons = root.querySelectorAll<HTMLButtonElement>('[data-cue-btn]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-turn-reset]');

  const callerCueQuote = root.querySelector<HTMLElement>('[data-caller-cue-quote]');
  const hudModeEl = root.querySelector<HTMLElement>('[data-turn-hud-mode]');
  const hudOutcomeEl = root.querySelector<HTMLElement>('[data-turn-hud-outcome]');
  const eotMsEl = root.querySelector<HTMLElement>('[data-turn-eot-ms]');
  const downstreamMsEl = root.querySelector<HTMLElement>('[data-turn-downstream-ms]');
  const totalMsEl = root.querySelector<HTMLElement>('[data-turn-total-ms]');

  const timelineBandLabel = root.querySelector<HTMLElement>('[data-timeline-band-label]');
  const timelineEotBar = root.querySelector<HTMLElement>('[data-timeline-eot-bar]');
  const timelineCueTag = root.querySelector<HTMLElement>('[data-timeline-cue-tag]');
  const timelineCueBlock = root.querySelector<HTMLElement>('[data-timeline-cue-block]');
  const timelineOutcomeBlock = root.querySelector<HTMLElement>('[data-timeline-outcome-block]');
  const timelineCueText = root.querySelector<HTMLElement>('[data-timeline-cue-text]');
  const timelineAfterText = root.querySelector<HTMLElement>('[data-timeline-after-text]');

  const summaryEl = root.querySelector<HTMLElement>('[data-turn-summary]');
  const timingCard = root.querySelector<HTMLElement>('[data-turn-timing-card]');
  const timingCode = root.querySelector<HTMLElement>('[data-turn-timing-code]');
  const timingText = root.querySelector<HTMLElement>('[data-turn-timing-text]');
  const interruptionCard = root.querySelector<HTMLElement>('[data-turn-interruption-card]');
  const interruptionCode = root.querySelector<HTMLElement>('[data-turn-interruption-code]');
  const interruptionText = root.querySelector<HTMLElement>('[data-turn-interruption-text]');

  const syncSliderCssVars = (value: number): void => {
    if (!slider) return;
    slider.value = String(value);
    slider.style.setProperty('--attr-min', String(MIN_TURN_DELAY_MS));
    slider.style.setProperty('--attr-max', String(MAX_TURN_DELAY_MS));
    slider.style.setProperty('--control-value', String(value));
    slider.setAttribute(
      'aria-valuetext',
      `${value} milliseconds (illustrative ${state.turnTimingBand})`,
    );
  };

  const render = (): void => {
    syncSliderCssVars(state.detectorDelayMs);

    if (delayOutput) {
      delayOutput.textContent = `${state.detectorDelayMs} ms`;
    }

    for (const btn of presetButtons) {
      const presetVal = Number(btn.getAttribute('data-delay-preset'));
      btn.setAttribute('aria-pressed', String(presetVal === state.detectorDelayMs));
    }

    if (adaptiveSwitch) {
      adaptiveSwitch.setAttribute('aria-checked', String(state.adaptiveInterruptions));
    }

    for (const btn of cueButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-cue-btn') === state.callerCue),
      );
    }

    if (callerCueQuote) {
      callerCueQuote.textContent =
        state.callerCue === 'haan' ? SYNTHETIC_HAAN_CUE : SYNTHETIC_SUSTAINED_CUE;
    }

    if (hudModeEl) {
      hudModeEl.textContent = state.adaptiveInterruptions
        ? 'MODE: ADAPTIVE BACKCHANNEL GUARD'
        : 'MODE: NAIVE VAD BARGE-IN';
    }

    if (hudOutcomeEl) {
      const outcomeLabel =
        state.agentOutcome === 'continues'
          ? 'AGENT: CONTINUES'
          : state.agentOutcome === 'stopped'
            ? 'AGENT: STOPPED'
            : 'AGENT: YIELDED';
      hudOutcomeEl.textContent = outcomeLabel;
      const isPositive = state.agentOutcome !== 'stopped';
      hudOutcomeEl.className = isPositive ? 'crt-hud__state--build' : 'crt-hud__state--break';
      hudOutcomeEl.style.display = 'inline';
    }

    if (eotMsEl) eotMsEl.textContent = `${state.detectorDelayMs} ms`;
    if (downstreamMsEl) downstreamMsEl.textContent = `+${state.illustrativeDownstreamMs} ms`;
    if (totalMsEl) {
      totalMsEl.textContent = `${state.totalTimeToFirstWordMs} ms`;
      totalMsEl.setAttribute(
        'data-alert',
        String(state.turnTimingBand !== 'balanced-illustrative'),
      );
    }

    if (timelineBandLabel) {
      timelineBandLabel.textContent = state.turnTimingBand;
    }

    if (timelineEotBar) {
      const widthPct = Math.round((state.detectorDelayMs / 3800) * 100);
      timelineEotBar.style.flex = `0 0 ${widthPct}%`;
      timelineEotBar.setAttribute('data-band', state.turnTimingBand);
      timelineEotBar.textContent = `EOT ${state.detectorDelayMs} ms`;
    }

    if (timelineCueTag) {
      timelineCueTag.textContent =
        state.callerCue === 'haan' ? 'CUE: "HAAN"' : 'CUE: SUSTAINED BARGE-IN';
    }

    if (timelineCueBlock) {
      timelineCueBlock.textContent = state.callerCue === 'haan' ? '"HAAN"' : '"WAIT..."';
    }

    if (timelineOutcomeBlock) {
      const isStopped = state.agentOutcome === 'stopped';
      timelineOutcomeBlock.className = isStopped
        ? 'lab-seg lab-seg--outcome-stop'
        : 'lab-seg lab-seg--outcome-ok';
      timelineOutcomeBlock.textContent =
        state.agentOutcome === 'continues'
          ? 'AGENT CONTINUES'
          : state.agentOutcome === 'stopped'
            ? 'HALTED MID-SENTENCE'
            : 'CLEAN YIELD';
    }

    if (timelineCueText) {
      timelineCueText.textContent = `Caller: "${
        state.callerCue === 'haan' ? SYNTHETIC_HAAN_CUE : SYNTHETIC_SUSTAINED_CUE
      }"`;
    }

    if (timelineAfterText) {
      timelineAfterText.textContent = state.agentScriptAfterCue;
    }

    if (summaryEl) {
      summaryEl.textContent = state.nonvisualSummary;
    }

    if (timingCard) {
      timingCard.setAttribute(
        'data-tone',
        state.turnTimingBand === 'balanced-illustrative' ? 'moss' : 'persimmon',
      );
    }
    if (timingCode) {
      timingCode.textContent = `EOT WINDOW VS. RESPONSE LATENCY (${state.detectorDelayMs} ms vs. ${state.totalTimeToFirstWordMs} ms)`;
    }
    if (timingText) {
      timingText.textContent = state.timingExplanation;
    }

    if (interruptionCard) {
      interruptionCard.setAttribute(
        'data-tone',
        state.agentOutcome === 'stopped' ? 'persimmon' : 'moss',
      );
    }
    if (interruptionCode) {
      interruptionCode.textContent = state.cueClassification.toUpperCase();
    }
    if (interruptionText) {
      interruptionText.textContent = state.interruptionExplanation;
    }
  };

  slider?.addEventListener('input', () => {
    state = setDetectorDelayMs(state, Number(slider.value));
    render();
  });

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      const presetVal = Number(btn.getAttribute('data-delay-preset'));
      state = setDetectorDelayMs(state, presetVal);
      render();
    });
  }

  adaptiveSwitch?.addEventListener('click', () => {
    state = setAdaptiveInterruptions(state, !state.adaptiveInterruptions);
    render();
  });

  for (const btn of cueButtons) {
    btn.addEventListener('click', () => {
      const cue = btn.getAttribute('data-cue-btn') as CallerCue | null;
      if (cue && cue !== state.callerCue) {
        state = setCallerCue(state, cue);
        render();
      }
    });
  }

  resetBtn?.addEventListener('click', () => {
    state = resetTurnDetectionState();
    render();
  });

  render();
}

if (typeof document !== 'undefined') {
  initTurnDetectionLab();
}
