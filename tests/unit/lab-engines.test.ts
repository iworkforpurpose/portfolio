import { describe, expect, it } from 'vitest';
import {
  ARCH_MODULES,
  DEFAULT_ARCH_MODULE,
  resolveArchModule,
} from '../../src/lib/lab/architecture-explorer';
import {
  cancelProposal,
  confirmProposal,
  createInitialAuthorityState,
  replayOperation,
  resetAuthorityState,
  setAuthorizationPolicy,
  setSlotAvailability,
  submitTentativeRequest,
  switchAuthorityMode,
} from '../../src/lib/lab/action-authority';
import {
  DEFAULT_TURN_DELAY_MS,
  ILLUSTRATIVE_DOWNSTREAM_MS,
  MAX_TURN_DELAY_MS,
  MIN_TURN_DELAY_MS,
  createInitialTurnDetectionState,
  resetTurnDetectionState,
  setAdaptiveInterruptions,
  setCallerCue,
  setDetectorDelayMs,
} from '../../src/lib/lab/turn-detection';
import {
  createInitialEvidenceState,
  resetEvidenceState,
  selectPolicyCase,
  setExtractorMode,
  setTargetScope,
  selectSourceClause,
} from '../../src/lib/lab/evidence-extraction';

describe('Architecture explorer model', () => {
  it('models five generic voice stages and marks conditional branches explicitly', () => {
    expect(ARCH_MODULES).toHaveLength(5);
    expect(DEFAULT_ARCH_MODULE.id).toBe('stt');
    expect(resolveArchModule('knowledge').isOptionalBranch).toBe(true);
    expect(resolveArchModule('actions').isOptionalBranch).toBe(true);
    expect(resolveArchModule('unknown')).toEqual(DEFAULT_ARCH_MODULE);
  });
});

describe('Lab 01: Agent authorization & safe tool execution engine', () => {
  it('holds tentative speech as a zero-side-effect proposal in validated mode', () => {
    const initial = createInitialAuthorityState('validated', 'available');
    const proposed = submitTentativeRequest(initial);

    expect(proposed.step).toBe('proposed');
    expect(proposed.proposalCount).toBe(1);
    expect(proposed.commitCount).toBe(0);
    expect(proposed.bookings).toEqual([]);
    expect(proposed.gates.confirmation).toBe('pending');
  });

  it('cancels a pending proposal cleanly with zero committed bookings', () => {
    const proposed = submitTentativeRequest(createInitialAuthorityState('validated', 'available'));
    const cancelled = cancelProposal(proposed);

    expect(cancelled.step).toBe('cancelled');
    expect(cancelled.commitCount).toBe(0);
    expect(cancelled.bookings).toEqual([]);
    expect(cancelled.gates.confirmation).toBe('cancelled');
  });

  it('blocks execution when slot capacity is unavailable even after caller confirmation', () => {
    const unavailable = setSlotAvailability(
      createInitialAuthorityState('validated', 'available'),
      'unavailable',
    );
    const proposed = submitTentativeRequest(unavailable);
    const blocked = confirmProposal(proposed);

    expect(blocked.step).toBe('blocked');
    expect(blocked.commitCount).toBe(0);
    expect(blocked.bookings).toEqual([]);
    expect(blocked.gates.confirmation).toBe('passed');
    expect(blocked.gates.authorization).toBe('passed');
    expect(blocked.gates.capacity).toBe('failed');
  });

  it('executes cleanly once on valid confirmation and blocks duplicates on replay', () => {
    const proposed = submitTentativeRequest(createInitialAuthorityState('validated', 'available'));
    const committed = confirmProposal(proposed);

    expect(committed.step).toBe('committed');
    expect(committed.commitCount).toBe(1);
    expect(committed.operationKey).toBe('SYN-IDEMP-01');
    expect(committed.gates.idempotency).toBe('created');

    const replayed = replayOperation(committed);
    expect(replayed.commitCount).toBe(1);
    expect(replayed.replayCount).toBe(1);
    expect(replayed.bookings).toHaveLength(1);
    expect(replayed.gates.idempotency).toBe('replayed');
  });

  it('commits unconfirmed writes and duplicates on retry in naive mode', () => {
    const naiveInitial = createInitialAuthorityState('naive', 'available');
    const committed = submitTentativeRequest(naiveInitial);
    expect(committed.step).toBe('committed');
    expect(committed.commitCount).toBe(1);
    expect(committed.gates.confirmation).toBe('skipped');

    const duplicated = replayOperation(committed);
    expect(duplicated.commitCount).toBe(2);
    expect(duplicated.bookings).toHaveLength(2);
  });

  it('resets all state cleanly when switching modes', () => {
    const committed = confirmProposal(
      submitTentativeRequest(createInitialAuthorityState('validated', 'available')),
    );
    expect(committed.commitCount).toBe(1);

    const switched = switchAuthorityMode(committed, 'naive');
    expect(switched.mode).toBe('naive');
    expect(switched.step).toBe('idle');
    expect(switched.commitCount).toBe(0);
    expect(switched.proposalCount).toBe(0);
    expect(switched.replayCount).toBe(0);
    expect(switched.bookings).toEqual([]);
  });

  it('blocks a second independent request from overbooking the single-capacity 3 PM slot after idempotent replays', () => {
    // 1. Send a tentative request for the 3 PM slot
    const req1 = submitTentativeRequest(createInitialAuthorityState('validated', 'available'));
    // 2. Confirm the booking
    const confirmed1 = confirmProposal(req1);
    expect(confirmed1.step).toBe('committed');
    expect(confirmed1.commitCount).toBe(1);
    expect(confirmed1.bookings).toHaveLength(1);

    // 3. Replay the confirmation twice
    const replay1 = replayOperation(confirmed1);
    const replay2 = replayOperation(replay1);

    // 4. Verify that only one booking exists
    expect(replay2.commitCount).toBe(1);
    expect(replay2.replayCount).toBe(2);
    expect(replay2.bookings).toHaveLength(1);

    // 5. Send a separate request for the same slot
    const req2 = submitTentativeRequest(replay2);
    expect(req2.step).toBe('proposed');
    expect(req2.proposalCount).toBe(2);
    expect(req2.bookings).toHaveLength(1);

    // 6. Confirm again -> must reject because capacity 1/1 is already occupied
    const blocked2 = confirmProposal(req2);
    expect(blocked2.step).toBe('blocked');
    expect(blocked2.gates.capacity).toBe('failed');
    expect(blocked2.commitCount).toBe(1);
    expect(blocked2.bookings).toHaveLength(1);
  });

  it('keeps external availability separate from committed occupancy and preserves committed bookings when cancelling a later proposal', () => {
    const confirmed1 = confirmProposal(
      submitTentativeRequest(createInitialAuthorityState('validated', 'available')),
    );
    expect(confirmed1.bookings).toHaveLength(1);

    // External calendar feed toggling to available must not clear committed occupancy
    const externalOpen = setSlotAvailability(confirmed1, 'available');
    const req2 = submitTentativeRequest(externalOpen);
    const cancelled2 = cancelProposal(req2);

    expect(cancelled2.step).toBe('cancelled');
    expect(cancelled2.commitCount).toBe(1);
    expect(cancelled2.bookings).toHaveLength(1);
    expect(cancelled2.summary.toLowerCase()).not.toContain('zero bookings committed');

    // Cancelling directly while committed (no pending proposal) must not mutate bookings
    const cancelCommittedAttempt = cancelProposal(confirmed1);
    expect(cancelCommittedAttempt.step).toBe('committed');
    expect(cancelCommittedAttempt.commitCount).toBe(1);
    expect(cancelCommittedAttempt.bookings).toHaveLength(1);

    // Sending another request while external feed is still available still fails capacity due to 1/1 occupancy
    const req3 = submitTentativeRequest(cancelled2);
    const blocked3 = confirmProposal(req3);
    expect(blocked3.step).toBe('blocked');
    expect(blocked3.gates.capacity).toBe('failed');
    expect(blocked3.commitCount).toBe(1);
    expect(blocked3.bookings).toHaveLength(1);
  });

  it('prevents mutations when server-side authorization is denied and restores complete initial state on reset', () => {
    const deniedInit = createInitialAuthorityState('validated', 'available', 'denied');
    const proposed = submitTentativeRequest(deniedInit);
    const deniedCommit = confirmProposal(proposed);

    expect(deniedCommit.step).toBe('blocked');
    expect(deniedCommit.gates.confirmation).toBe('passed');
    expect(deniedCommit.gates.authorization).toBe('denied');
    expect(deniedCommit.gates.capacity).toBe('unchecked');
    expect(deniedCommit.commitCount).toBe(0);
    expect(deniedCommit.occupiedSlots).toBe(0);
    expect(deniedCommit.bookings).toEqual([]);

    // Dirty naive state -> reset restores complete initial validated/available/allowed state
    const deniedAuthState = setAuthorizationPolicy(
      createInitialAuthorityState('validated', 'available', 'allowed'),
      'denied',
    );
    expect(deniedAuthState.authorizationPolicy).toBe('denied');

    const naiveDenied = submitTentativeRequest(
      setAuthorizationPolicy(
        createInitialAuthorityState('naive', 'unavailable', 'allowed'),
        'denied',
      ),
    );
    expect(naiveDenied.commitCount).toBe(1);
    expect(naiveDenied.trace.some((entry) => entry.code === 'AUTH_BYPASSED')).toBe(true);

    const naiveDirty = replayOperation(naiveDenied);
    expect(naiveDirty.commitCount).toBe(2);

    const reset = resetAuthorityState();
    expect(reset.mode).toBe('validated');
    expect(reset.slotAvailability).toBe('available');
    expect(reset.authorizationPolicy).toBe('allowed');
    expect(reset.step).toBe('idle');
    expect(reset.proposalCount).toBe(0);
    expect(reset.commitCount).toBe(0);
    expect(reset.replayCount).toBe(0);
    expect(reset.occupiedSlots).toBe(0);
    expect(reset.bookings).toEqual([]);
  });
});

describe('Lab 02: Turn detection & backchannel interruption engine', () => {
  it('initializes with illustrative 2500ms delay, naive interruptions, haan cue, and separates EOT from overall latency', () => {
    const initial = createInitialTurnDetectionState();
    expect(initial.detectorDelayMs).toBe(DEFAULT_TURN_DELAY_MS);
    expect(initial.detectorDelayMs).toBe(2500);
    expect(initial.adaptiveInterruptions).toBe(false);
    expect(initial.callerCue).toBe('haan');
    expect(initial.agentOutcome).toBe('stopped');
    expect(initial.illustrativeDownstreamMs).toBe(ILLUSTRATIVE_DOWNSTREAM_MS);
    expect(initial.totalTimeToFirstWordMs).toBe(2500 + ILLUSTRATIVE_DOWNSTREAM_MS);
    expect(initial.totalTimeToFirstWordMs).toBeGreaterThan(initial.detectorDelayMs);
    expect(initial.turnTimingBand).toBe('awkward-lag');
    expect(initial.nonvisualSummary).toContain('2500 ms');
    expect(initial.nonvisualSummary.toLowerCase()).toContain('haan');
  });

  it('clamps detector delay cleanly at 500ms min and 3000ms max bounds and updates timing bands', () => {
    const initial = createInitialTurnDetectionState();

    const belowMin = setDetectorDelayMs(initial, 120);
    expect(belowMin.detectorDelayMs).toBe(MIN_TURN_DELAY_MS);
    expect(belowMin.detectorDelayMs).toBe(500);
    expect(belowMin.turnTimingBand).toBe('premature-cutoff-risk');
    expect(belowMin.totalTimeToFirstWordMs).toBe(500 + ILLUSTRATIVE_DOWNSTREAM_MS);

    const tuned = setDetectorDelayMs(initial, 900);
    expect(tuned.detectorDelayMs).toBe(900);
    expect(tuned.turnTimingBand).toBe('balanced-illustrative');
    expect(tuned.totalTimeToFirstWordMs).toBe(900 + ILLUSTRATIVE_DOWNSTREAM_MS);

    const aboveMax = setDetectorDelayMs(initial, 9999);
    expect(aboveMax.detectorDelayMs).toBe(MAX_TURN_DELAY_MS);
    expect(aboveMax.detectorDelayMs).toBe(3000);
    expect(aboveMax.turnTimingBand).toBe('awkward-lag');
    expect(aboveMax.totalTimeToFirstWordMs).toBe(3000 + ILLUSTRATIVE_DOWNSTREAM_MS);
  });

  it('changes simulated agent speech outcome on haan when adaptive interruptions toggle changes, while yielding on sustained barge-in', () => {
    const naiveHaan = createInitialTurnDetectionState();
    expect(naiveHaan.agentOutcome).toBe('stopped');

    const adaptiveHaan = setAdaptiveInterruptions(naiveHaan, true);
    expect(adaptiveHaan.adaptiveInterruptions).toBe(true);
    expect(adaptiveHaan.agentOutcome).toBe('continues');
    expect(adaptiveHaan.nonvisualSummary.toLowerCase()).toContain('continues');

    // Sustained takeover still yields cleanly even when adaptive filtering is enabled
    const adaptiveWait = setCallerCue(adaptiveHaan, 'sustained');
    expect(adaptiveWait.agentOutcome).toBe('yielded');
  });

  it('resets delay, adaptive mode, and caller cue back to complete initial state', () => {
    const modified = setCallerCue(
      setAdaptiveInterruptions(setDetectorDelayMs(createInitialTurnDetectionState(), 900), true),
      'sustained',
    );
    const reset = resetTurnDetectionState();
    expect(reset).toEqual(createInitialTurnDetectionState());
    expect(modified.detectorDelayMs).toBe(900);
    expect(reset.detectorDelayMs).toBe(2500);
    expect(reset.adaptiveInterruptions).toBe(false);
    expect(reset.callerCue).toBe('haan');
  });
});

describe('Lab 03: Evidence-aware extraction & uncertainty engine', () => {
  it('maps explicit, ambiguous, and potential-conflict cases to expected scoped status, quoted synthetic evidence, and naive comparison', () => {
    const explicitCase = createInitialEvidenceState();
    expect(explicitCase.caseId).toBe('explicit');
    expect(explicitCase.statusCode).toBe('SCOPED_EXPLICIT');
    expect(explicitCase.evidenceOutput.toLowerCase()).toContain('business customer content');
    expect(explicitCase.evidenceOutput.toLowerCase()).toContain('other products unknown');
    expect(explicitCase.quotedEvidence.join(' ')).toContain(
      'We do not use business customer content to train our models.',
    );

    const ambiguousCase = selectPolicyCase(explicitCase, 'ambiguous');
    expect(ambiguousCase.statusCode).toBe('UNKNOWN');
    expect(ambiguousCase.evidenceOutput.toLowerCase()).toContain('unknown');
    expect(ambiguousCase.evidenceOutput.toLowerCase()).toContain('no explicit training commitment');
    expect(ambiguousCase.quotedEvidence.join(' ')).toContain(
      'We process customer information to provide and improve our services.',
    );

    const conflictCase = selectPolicyCase(explicitCase, 'conflict');
    expect(conflictCase.statusCode).toBe('POTENTIAL_CONFLICT');
    expect(conflictCase.evidenceOutput.toLowerCase()).toContain('scope');
    expect(conflictCase.evidenceOutput.toLowerCase()).toContain('precedence');
    expect(conflictCase.evidenceOutput.toLowerCase()).not.toContain('confirmed contradiction');
    expect(conflictCase.naiveOutput.toLowerCase()).toContain('contradiction');
  });

  it('recomputes scoped validity dynamically when target product scope changes and flags unsupported extrapolation', () => {
    const explicitAll = createInitialEvidenceState();
    const explicitConsumer = setTargetScope(explicitAll, 'consumer');
    expect(explicitConsumer.statusCode).toBe('UNKNOWN');
    expect(explicitConsumer.evidenceOutput.toLowerCase()).toContain('unsupported');

    const conflictConsumer = setTargetScope(selectPolicyCase(explicitAll, 'conflict'), 'consumer');
    expect(conflictConsumer.statusCode).toBe('TRAINING_INDICATED_GENERAL');

    const naiveView = setExtractorMode(explicitAll, 'naive');
    expect(naiveView.extractorMode).toBe('naive');
    expect(naiveView.activeFailureFlag).toContain('ERR-02A');
  });

  it('supports interactive clause inspection and resets back to initial defaults', () => {
    const conflictState = selectPolicyCase(createInitialEvidenceState(), 'conflict');
    const secondClause = selectSourceClause(conflictState, 'general-7-4');
    expect(secondClause.selectedClause.id).toBe('general-7-4');
    expect(secondClause.selectedClause.quote).toContain('improve and train our models');

    const dirty = setExtractorMode(setTargetScope(secondClause, 'consumer'), 'naive');
    const reset = resetEvidenceState();
    expect(reset).toEqual(createInitialEvidenceState());
    expect(dirty.caseId).toBe('conflict');
    expect(reset.caseId).toBe('explicit');
    expect(reset.targetScope).toBe('all');
    expect(reset.extractorMode).toBe('evidence-aware');
  });
});
