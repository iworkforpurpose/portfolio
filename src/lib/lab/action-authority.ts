export type AuthorityMode = 'naive' | 'validated';
export type SlotAvailability = 'available' | 'unavailable';
export type AuthorizationPolicy = 'allowed' | 'denied';
export type GateStep = 'idle' | 'proposed' | 'committed' | 'blocked' | 'cancelled';

export interface TraceEntry {
  readonly code: string;
  readonly tone: 'moss' | 'persimmon' | 'ink';
  readonly message: string;
}

export interface SimulatedBooking {
  readonly ref: string;
  readonly slot: string;
  readonly mode: AuthorityMode;
  readonly note: string;
}

export interface ActionAuthorityState {
  readonly mode: AuthorityMode;
  readonly slotAvailability: SlotAvailability;
  readonly authorizationPolicy: AuthorizationPolicy;
  readonly slotCapacity: number;
  readonly occupiedSlots: number;
  readonly step: GateStep;
  readonly proposalCount: number;
  readonly commitCount: number;
  readonly replayCount: number;
  readonly operationKey: string | null;
  readonly gates: {
    readonly confirmation: 'skipped' | 'pending' | 'passed' | 'cancelled';
    readonly authorization: 'unchecked' | 'passed' | 'denied';
    readonly capacity: 'unchecked' | 'passed' | 'failed';
    readonly idempotency: 'none' | 'created' | 'replayed';
  };
  readonly bookings: readonly SimulatedBooking[];
  readonly trace: readonly TraceEntry[];
  readonly summary: string;
}

export const SYNTHETIC_CALLER_UTTERANCE =
  'Maybe tomorrow at 3 PM would work. Let me think about it.';

export const SYNTHETIC_TARGET_SLOT = 'Tomorrow · 3:00 PM (Simulated)';
export const SINGLE_SLOT_CAPACITY = 1;

export function createInitialAuthorityState(
  mode: AuthorityMode = 'validated',
  slotAvailability: SlotAvailability = 'available',
  authorizationPolicy: AuthorizationPolicy = 'allowed',
): ActionAuthorityState {
  return {
    mode,
    slotAvailability,
    authorizationPolicy,
    slotCapacity: SINGLE_SLOT_CAPACITY,
    occupiedSlots: 0,
    step: 'idle',
    proposalCount: 0,
    commitCount: 0,
    replayCount: 0,
    operationKey: null,
    gates: {
      confirmation: 'pending',
      authorization: 'unchecked',
      capacity: 'unchecked',
      idempotency: 'none',
    },
    bookings: [],
    trace: [
      {
        code: 'INIT',
        tone: 'ink',
        message:
          mode === 'validated'
            ? 'Validated gate armed (1-seat slot capacity). Model proposals stay non-binding until confirmed, authorized, and checked against external availability and occupancy.'
            : 'Naive mode active. Any LLM tool proposal writes directly without confirmation, authorization, or capacity locks.',
      },
    ],
    summary:
      mode === 'validated'
        ? 'Simulated bench ready in Validated mode (0/1 occupied). Send tentative request to inspect proposal gating.'
        : 'Simulated bench ready in Naive mode (0/1 occupied). Send tentative request to observe unguarded execution.',
  };
}

export function resetAuthorityState(): ActionAuthorityState {
  return createInitialAuthorityState('validated', 'available', 'allowed');
}

export function switchAuthorityMode(
  _state: ActionAuthorityState,
  nextMode: AuthorityMode,
): ActionAuthorityState {
  // Specification: switching mode resets all state cleanly
  return createInitialAuthorityState(nextMode, 'available', 'allowed');
}

export function setSlotAvailability(
  state: ActionAuthorityState,
  availability: SlotAvailability,
): ActionAuthorityState {
  const occupancyText = `${state.occupiedSlots}/${state.slotCapacity} occupied`;
  const note: TraceEntry = {
    code: 'ENV_EXTERNAL',
    tone: availability === 'available' ? 'moss' : 'persimmon',
    message:
      availability === 'available'
        ? `External calendar availability set to OPEN (actual occupancy remains ${occupancyText}).`
        : `External calendar availability set to BLOCKED / conflict (actual occupancy remains ${occupancyText}).`,
  };

  return {
    ...state,
    slotAvailability: availability,
    trace: [...state.trace, note],
    summary: `External availability set to ${availability}; actual slot occupancy is ${occupancyText}.`,
  };
}

export function setAuthorizationPolicy(
  state: ActionAuthorityState,
  policy: AuthorizationPolicy,
): ActionAuthorityState {
  const note: TraceEntry = {
    code: 'ENV_AUTH',
    tone: policy === 'allowed' ? 'moss' : 'persimmon',
    message:
      policy === 'allowed'
        ? 'Simulated server-side authorization policy set to ALLOWED.'
        : 'Simulated server-side authorization policy set to DENIED (booking mutations blocked in Validated mode).',
  };

  return {
    ...state,
    authorizationPolicy: policy,
    trace: [...state.trace, note],
    summary:
      policy === 'allowed'
        ? 'Simulated caller authorization policy set to allowed.'
        : 'Simulated caller authorization policy set to denied; validated commits will fail before capacity mutation.',
  };
}

export function submitTentativeRequest(state: ActionAuthorityState): ActionAuthorityState {
  if (state.mode === 'naive') {
    const nextCommit = state.commitCount + 1;
    const nextOccupied = state.occupiedSlots + 1;
    const ref = `NAIVE-REF-${String(nextCommit).padStart(2, '0')}`;
    const extraTrace: TraceEntry[] = [
      {
        code: 'LLM_TOOL_CALL',
        tone: 'persimmon',
        message: `Model parsed tentative speech as create_booking("${SYNTHETIC_TARGET_SLOT}").`,
      },
      {
        code: 'BYPASS_WARNING',
        tone: 'persimmon',
        message: `Direct write ${ref} simulated WITHOUT caller confirmation, authorization check, or capacity lock.`,
      },
    ];

    if (state.authorizationPolicy === 'denied') {
      extraTrace.push({
        code: 'AUTH_BYPASSED',
        tone: 'persimmon',
        message:
          'Policy check skipped: naive tool execution wrote a booking even though caller authorization is denied.',
      });
    }

    if (state.slotAvailability === 'unavailable' || state.occupiedSlots >= state.slotCapacity) {
      extraTrace.push({
        code: 'CONFLICT_IGNORED',
        tone: 'persimmon',
        message: `Simulated conflict ignored: naive tool execution overbooked slot to ${nextOccupied}/${state.slotCapacity} (external feed: ${state.slotAvailability}).`,
      });
    }

    return {
      ...state,
      occupiedSlots: nextOccupied,
      step: 'committed',
      proposalCount: state.proposalCount + 1,
      commitCount: nextCommit,
      gates: {
        confirmation: 'skipped',
        authorization: 'unchecked',
        capacity: 'unchecked',
        idempotency: 'none',
      },
      bookings: [
        ...state.bookings,
        {
          ref,
          slot: SYNTHETIC_TARGET_SLOT,
          mode: 'naive',
          note: 'Simulated unconfirmed booking (fake result)',
        },
      ],
      trace: [...state.trace, ...extraTrace],
      summary: `Simulated naive execution created booking #${nextCommit} without confirmation (${nextOccupied}/${state.slotCapacity} occupied).`,
    };
  }

  // Validated mode: strictly emit non-binding proposal (zero side effects)
  const nextProposalCount = state.proposalCount + 1;
  const hasExistingCommit = state.bookings.length > 0;
  return {
    ...state,
    step: 'proposed',
    proposalCount: nextProposalCount,
    operationKey: null,
    gates: {
      confirmation: 'pending',
      authorization: 'unchecked',
      capacity: 'unchecked',
      idempotency: 'none',
    },
    trace: [
      ...state.trace,
      {
        code: 'PROPOSAL_ONLY',
        tone: 'ink',
        message: `LLM drafted tentative proposal #${nextProposalCount} for ${SYNTHETIC_TARGET_SLOT}. Zero new side effects committed (${state.occupiedSlots}/${state.slotCapacity} occupied).`,
      },
      {
        code: 'READBACK',
        tone: 'moss',
        message: 'Agent asks caller: "Did you want me to book tomorrow at 3 PM, or keep checking?"',
      },
    ],
    summary: hasExistingCommit
      ? `Tentative proposal #${nextProposalCount} held without new mutations (${state.occupiedSlots}/${state.slotCapacity} slot already committed). Waiting for Confirm or Cancel.`
      : `Tentative proposal #${nextProposalCount} held as non-binding (0 bookings made). Waiting for caller Confirm or Cancel.`,
  };
}

export function confirmProposal(state: ActionAuthorityState): ActionAuthorityState {
  if (state.mode !== 'validated' || state.step !== 'proposed') {
    return state;
  }

  const confirmTrace: TraceEntry = {
    code: 'CALLER_CONFIRM',
    tone: 'moss',
    message: `Explicit caller confirmation received for proposal #${state.proposalCount} after spoken readback.`,
  };

  if (state.authorizationPolicy === 'denied') {
    const existingNote =
      state.occupiedSlots > 0
        ? ` Existing booking remains intact (${state.occupiedSlots}/${state.slotCapacity} occupied).`
        : ' Zero bookings committed.';
    return {
      ...state,
      step: 'blocked',
      gates: {
        confirmation: 'passed',
        authorization: 'denied',
        capacity: 'unchecked',
        idempotency: 'none',
      },
      trace: [
        ...state.trace,
        confirmTrace,
        {
          code: 'AUTH_DENIED',
          tone: 'persimmon',
          message: `Server-side authorization check denied mutation before capacity lock.${existingNote}`,
        },
      ],
      summary: `Confirmation received, then blocked at server-side authorization.${existingNote}`,
    };
  }

  const baseTrace: TraceEntry[] = [
    ...state.trace,
    confirmTrace,
    {
      code: 'AUTH_CHECK',
      tone: 'moss',
      message: 'Server-side permission check passed (simulated policy allowed).',
    },
  ];

  const isExternallyBlocked = state.slotAvailability === 'unavailable';
  const isOccupancyFull = state.occupiedSlots >= state.slotCapacity;

  if (isExternallyBlocked || isOccupancyFull) {
    const committedRefs = state.bookings.map((b) => b.ref).join(', ');
    const denialMessage = isOccupancyFull
      ? `Capacity check failed: 3 PM slot occupancy is already ${state.occupiedSlots}/${state.slotCapacity} (${committedRefs})${isExternallyBlocked ? ' and external feed is unavailable' : ''}. Independent requests cannot overbook.`
      : `Capacity check failed: external calendar availability reports 3 PM slot unavailable (occupancy ${state.occupiedSlots}/${state.slotCapacity}). Confirmation alone cannot force a booking.`;

    return {
      ...state,
      step: 'blocked',
      gates: {
        confirmation: 'passed',
        authorization: 'passed',
        capacity: 'failed',
        idempotency: 'none',
      },
      trace: [
        ...baseTrace,
        {
          code: 'CAPACITY_DENIED',
          tone: 'persimmon',
          message: denialMessage,
        },
      ],
      summary: isOccupancyFull
        ? `Confirmation received, then blocked at capacity check (${state.occupiedSlots}/${state.slotCapacity} occupied). No additional booking created.`
        : 'Confirmation received, then blocked by external slot conflict. Zero bookings committed.',
    };
  }

  const operationKey = `SYN-IDEMP-${String(state.proposalCount).padStart(2, '0')}`;
  const nextCommit = state.commitCount + 1;
  const nextOccupied = state.occupiedSlots + 1;
  const bookingRef = `VAL-REF-${String(nextCommit).padStart(2, '0')}`;

  return {
    ...state,
    occupiedSlots: nextOccupied,
    step: 'committed',
    commitCount: nextCommit,
    operationKey,
    gates: {
      confirmation: 'passed',
      authorization: 'passed',
      capacity: 'passed',
      idempotency: 'created',
    },
    bookings: [
      ...state.bookings,
      {
        ref: bookingRef,
        slot: SYNTHETIC_TARGET_SLOT,
        mode: 'validated',
        note: `Committed under idempotency key ${operationKey}`,
      },
    ],
    trace: [
      ...baseTrace,
      {
        code: 'CAPACITY_OK',
        tone: 'moss',
        message: `Transactional capacity lock passed (${nextOccupied}/${state.slotCapacity} occupied); executed ${bookingRef} with key ${operationKey}.`,
      },
    ],
    summary: `Validated commit ${bookingRef} succeeded once under idempotency key ${operationKey} (${nextOccupied}/${state.slotCapacity} occupied).`,
  };
}

export function cancelProposal(state: ActionAuthorityState): ActionAuthorityState {
  if (state.mode !== 'validated' || state.step !== 'proposed') {
    return state;
  }

  const hasCommitted = state.bookings.length > 0;
  const committedRefs = state.bookings.map((b) => b.ref).join(', ');

  return {
    ...state,
    step: 'cancelled',
    gates: {
      ...state.gates,
      confirmation: 'cancelled',
    },
    trace: [
      ...state.trace,
      {
        code: 'PROPOSAL_CANCELLED',
        tone: 'ink',
        message: hasCommitted
          ? `Pending proposal #${state.proposalCount} discarded with 0 new mutations. Existing committed booking (${committedRefs}) remains active.`
          : `Caller withdrew tentative proposal #${state.proposalCount}. Proposal discarded with 0 side effects.`,
      },
    ],
    summary: hasCommitted
      ? `Pending proposal #${state.proposalCount} cancelled cleanly; existing booking ${committedRefs} remains committed (${state.occupiedSlots}/${state.slotCapacity} occupied).`
      : 'Pending proposal cancelled cleanly. Zero bookings committed.',
  };
}

export function replayOperation(state: ActionAuthorityState): ActionAuthorityState {
  if (state.mode === 'naive') {
    if (state.commitCount === 0) return state;
    const nextCommit = state.commitCount + 1;
    const nextOccupied = state.occupiedSlots + 1;
    const ref = `NAIVE-DUP-${String(nextCommit).padStart(2, '0')}`;
    return {
      ...state,
      occupiedSlots: nextOccupied,
      commitCount: nextCommit,
      replayCount: state.replayCount + 1,
      bookings: [
        ...state.bookings,
        {
          ref,
          slot: SYNTHETIC_TARGET_SLOT,
          mode: 'naive',
          note: 'Duplicate booking caused by missing idempotency key',
        },
      ],
      trace: [
        ...state.trace,
        {
          code: 'DUPLICATE_WRITE',
          tone: 'persimmon',
          message: `Retry without idempotency key created duplicate booking ${ref} (${nextOccupied}/${state.slotCapacity} occupied).`,
        },
      ],
      summary: `Simulated retry created duplicate naive booking (${nextCommit} total side effects; ${nextOccupied}/${state.slotCapacity} occupied).`,
    };
  }

  if (state.step !== 'committed' || !state.operationKey) {
    return state;
  }

  const nextReplay = state.replayCount + 1;
  return {
    ...state,
    replayCount: nextReplay,
    gates: {
      ...state.gates,
      idempotency: 'replayed',
    },
    trace: [
      ...state.trace,
      {
        code: 'IDEMPOTENT_HIT',
        tone: 'moss',
        message: `Retry #${nextReplay} with key ${state.operationKey} returned original confirmation cleanly; commit count stays ${state.commitCount} (${state.occupiedSlots}/${state.slotCapacity} occupied).`,
      },
    ],
    summary: `Idempotent replay #${nextReplay} caught cleanly: existing commit preserved with 0 duplicates.`,
  };
}
