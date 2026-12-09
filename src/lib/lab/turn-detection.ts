export type CallerCue = 'haan' | 'sustained';
export type TurnTimingBand = 'premature-cutoff-risk' | 'balanced-illustrative' | 'awkward-lag';
export type AgentOutcome = 'stopped' | 'continues' | 'yielded';

export interface TurnDetectionState {
  readonly detectorDelayMs: number;
  readonly illustrativeDownstreamMs: number;
  readonly totalTimeToFirstWordMs: number;
  readonly adaptiveInterruptions: boolean;
  readonly callerCue: CallerCue;
  readonly turnTimingBand: TurnTimingBand;
  readonly agentOutcome: AgentOutcome;
  readonly cueClassification: string;
  readonly timingExplanation: string;
  readonly interruptionExplanation: string;
  readonly agentScriptBeforeCue: string;
  readonly agentScriptAfterCue: string;
  readonly nonvisualSummary: string;
}

export const MIN_TURN_DELAY_MS = 500;
export const MAX_TURN_DELAY_MS = 3000;
export const DEFAULT_TURN_DELAY_MS = 2500;
export const ILLUSTRATIVE_TUNED_DELAY_MS = 900;
export const ILLUSTRATIVE_DOWNSTREAM_MS = 450;

export const SYNTHETIC_CALLER_OPENING = 'I wanted to check tomorrow afternoon slots...';
export const SYNTHETIC_HAAN_CUE = 'haan';
export const SYNTHETIC_SUSTAINED_CUE = 'Wait, actually check Friday morning instead.';

export function clampTurnDelayMs(rawMs: number): number {
  if (!Number.isFinite(rawMs)) {
    return DEFAULT_TURN_DELAY_MS;
  }
  return Math.min(MAX_TURN_DELAY_MS, Math.max(MIN_TURN_DELAY_MS, Math.round(rawMs)));
}

function classifyTimingBand(delayMs: number): TurnTimingBand {
  if (delayMs < 800) return 'premature-cutoff-risk';
  if (delayMs <= 1300) return 'balanced-illustrative';
  return 'awkward-lag';
}

function computeDerivedState(
  detectorDelayMs: number,
  adaptiveInterruptions: boolean,
  callerCue: CallerCue,
): TurnDetectionState {
  const clampedDelay = clampTurnDelayMs(detectorDelayMs);
  const totalTimeToFirstWordMs = clampedDelay + ILLUSTRATIVE_DOWNSTREAM_MS;
  const turnTimingBand = classifyTimingBand(clampedDelay);

  let agentOutcome: AgentOutcome;
  let cueClassification: string;
  let interruptionExplanation: string;
  let agentScriptAfterCue: string;

  if (callerCue === 'haan') {
    if (adaptiveInterruptions) {
      agentOutcome = 'continues';
      cueClassification = 'Short backchannel acknowledgement (agent holds floor)';
      interruptionExplanation =
        'VAD hears acoustic energy from "haan", while the adaptive turn classifier treats the brief acknowledgement as listening feedback rather than a takeover. Note: adaptive heuristics are imperfect and can still misclassify noisy or overlapping speech.';
      agentScriptAfterCue = '...Tuesday afternoon for you. Would 3 PM work?';
    } else {
      agentOutcome = 'stopped';
      cueClassification = 'Naive VAD barge-in (false interruption)';
      interruptionExplanation =
        'Simple voice activity detection (VAD) treats any speech energy during playback as an interruption. Saying "haan" flushes the synthesis buffer mid-sentence and creates dead air.';
      agentScriptAfterCue = '[AUDIO HALTED MID-SENTENCE]';
    }
  } else {
    agentOutcome = 'yielded';
    cueClassification = adaptiveInterruptions
      ? 'Sustained caller speech (adaptive mode yields cleanly)'
      : 'Sustained caller speech (VAD stops playback immediately)';
    interruptionExplanation = adaptiveInterruptions
      ? 'Sustained multi-word speech crosses the takeover threshold, so adaptive interruption logic flushes queued audio and yields the floor to the caller.'
      : 'Naive VAD stops agent playback immediately on energy onset; here that happens to match a real caller takeover.';
    agentScriptAfterCue = '[AGENT YIELDED FLOOR TO CALLER]';
  }

  let timingExplanation: string;
  if (turnTimingBand === 'premature-cutoff-risk') {
    timingExplanation = `Illustrative ${clampedDelay} ms detector window leaves very little room for a caller's mid-thought breathing pause, risking premature cut-in even though total simulated time-to-first-word reaches ${totalTimeToFirstWordMs} ms (${clampedDelay} ms EOT + ${ILLUSTRATIVE_DOWNSTREAM_MS} ms downstream).`;
  } else if (turnTimingBand === 'balanced-illustrative') {
    timingExplanation = `Illustrative ${clampedDelay} ms endpointing wait reduces awkward silence compared to 2500 ms, while overall simulated time-to-first-word still totals ${totalTimeToFirstWordMs} ms because STT finalization, LLM generation and TTS startup add ${ILLUSTRATIVE_DOWNSTREAM_MS} ms downstream.`;
  } else {
    timingExplanation = `Illustrative ${clampedDelay} ms endpointing delay creates noticeable silence after the caller finishes speaking. Combined with ${ILLUSTRATIVE_DOWNSTREAM_MS} ms synthetic downstream work, total simulated time-to-first-word reaches ${totalTimeToFirstWordMs} ms.`;
  }

  const cuePhrase = callerCue === 'haan' ? '"haan" acknowledgement' : 'sustained barge-in phrase';
  const outcomeSummary =
    agentOutcome === 'continues'
      ? 'Agent continues speaking through the brief cue'
      : agentOutcome === 'stopped'
        ? 'Agent stops mid-sentence on false interruption'
        : 'Agent yields the conversational floor cleanly';

  const nonvisualSummary = `End-of-turn detector delay set to ${clampedDelay} ms (illustrative timing band: ${turnTimingBand}); synthetic downstream budget adds ${ILLUSTRATIVE_DOWNSTREAM_MS} ms for ${totalTimeToFirstWordMs} ms simulated time-to-first-word. Adaptive interruptions ${adaptiveInterruptions ? 'enabled' : 'disabled'}. During agent speech, caller ${cuePhrase}: ${outcomeSummary}.`;

  return {
    detectorDelayMs: clampedDelay,
    illustrativeDownstreamMs: ILLUSTRATIVE_DOWNSTREAM_MS,
    totalTimeToFirstWordMs,
    adaptiveInterruptions,
    callerCue,
    turnTimingBand,
    agentOutcome,
    cueClassification,
    timingExplanation,
    interruptionExplanation,
    agentScriptBeforeCue: 'Sure, I can check...',
    agentScriptAfterCue,
    nonvisualSummary,
  };
}

export function createInitialTurnDetectionState(
  detectorDelayMs: number = DEFAULT_TURN_DELAY_MS,
  adaptiveInterruptions: boolean = false,
  callerCue: CallerCue = 'haan',
): TurnDetectionState {
  return computeDerivedState(detectorDelayMs, adaptiveInterruptions, callerCue);
}

export function setDetectorDelayMs(state: TurnDetectionState, delayMs: number): TurnDetectionState {
  return computeDerivedState(delayMs, state.adaptiveInterruptions, state.callerCue);
}

export function setAdaptiveInterruptions(
  state: TurnDetectionState,
  enabled: boolean,
): TurnDetectionState {
  return computeDerivedState(state.detectorDelayMs, enabled, state.callerCue);
}

export function setCallerCue(state: TurnDetectionState, cue: CallerCue): TurnDetectionState {
  return computeDerivedState(state.detectorDelayMs, state.adaptiveInterruptions, cue);
}

export function resetTurnDetectionState(): TurnDetectionState {
  return createInitialTurnDetectionState(DEFAULT_TURN_DELAY_MS, false, 'haan');
}
