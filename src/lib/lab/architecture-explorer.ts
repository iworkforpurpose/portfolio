export type ArchModuleId = 'stt' | 'llm' | 'knowledge' | 'actions' | 'tts';

export interface ArchModuleSpec {
  readonly id: ArchModuleId;
  readonly code: string;
  readonly name: string;
  readonly plane: 'Media Worker (Real-time)' | 'Conditional Branch' | 'Control Plane -> Worker';
  readonly isOptionalBranch: boolean;
  readonly purpose: string;
  readonly failureMode: string;
  readonly approach: string;
  readonly tradeoff: string;
}

export const ARCH_MODULES: readonly ArchModuleSpec[] = [
  {
    id: 'stt',
    code: 'MOD-01',
    name: 'Speech Recognition (STT)',
    plane: 'Media Worker (Real-time)',
    isOptionalBranch: false,
    purpose:
      'Turns live inbound audio frames into incremental transcripts and signals speech boundaries downstream.',
    failureMode:
      'Final transcripts can arrive late after silence or stall silently mid-call while audio packets continue flowing.',
    approach:
      'Wait only for owed final segments within a bounded timeout; reject stale chunks cleanly and detect stalled streams for controlled recovery.',
    tradeoff:
      'Bounding transcript wait avoids hung calls, at the risk of trimming an occasional late trailing syllable.',
  },
  {
    id: 'llm',
    code: 'MOD-02',
    name: 'Language Model Core',
    plane: 'Control Plane -> Worker',
    isOptionalBranch: false,
    purpose:
      'Generates conversational replies from immutable version config, caller history and optional retrieved context.',
    failureMode:
      'Provider stalls or malformed outputs leave dead air or leak partially reasoned text across conversational turns.',
    approach:
      'Enforce generation deadlines, validate structured outputs and provide safe pre-output fallbacks before audio synthesis starts.',
    tradeoff:
      'Conservative fallbacks guarantee graceful recovery instead of stalling callers on long upstream tail latency.',
  },
  {
    id: 'knowledge',
    code: 'MOD-03',
    name: 'Conditional Knowledge',
    plane: 'Conditional Branch',
    isOptionalBranch: true,
    purpose:
      'Optional retrieval path for detailed business facts that exceed routine FAQ guidance held in core context.',
    failureMode:
      'Triggering vector search unconditionally slows every greeting and simple exchange before the agent begins speaking.',
    approach:
      'Resolve predictable routine answers fast from immediate context and invoke search + keyword fallback only when the caller branches deeper.',
    tradeoff:
      'Balances immediate prompt budget constraints against tail latency on specialized policy lookups.',
  },
  {
    id: 'actions',
    code: 'MOD-04',
    name: 'Business Action Gate',
    plane: 'Conditional Branch',
    isOptionalBranch: true,
    purpose:
      'Optional write path handling requested bookings, transfers or escalations after explicit caller confirmation.',
    failureMode:
      'Unvalidated tool calls can book unconfirmed slots, collide on capacity or double-commit during network retries.',
    approach:
      'Treat LLM outputs purely as proposals; verify explicit readback confirmation, backend authorization, slot capacity and idempotent replay keys.',
    tradeoff:
      'Adds an explicit confirmation turn on state changes in exchange for deterministic operational safety.',
  },
  {
    id: 'tts',
    code: 'MOD-05',
    name: 'Voice Synthesis (TTS)',
    plane: 'Media Worker (Real-time)',
    isOptionalBranch: false,
    purpose:
      'Converts approved reply text into streaming audio frames returned back over the active voice channel.',
    failureMode:
      'Identifiers, numbers or punctuation can be mispronounced aloud, or queued audio continues playing past a real barge-in.',
    approach:
      'Normalize domain phrasing prior to synthesis and flush buffered speech chunks cleanly whenever valid turn cut-in triggers.',
    tradeoff:
      'Incremental streaming lowers first-word playback delay while requiring strict cancellation hooks on buffer flushes.',
  },
] as const;

export const DEFAULT_ARCH_MODULE: ArchModuleSpec = ARCH_MODULES[0]!;

export function resolveArchModule(rawId: string | null | undefined): ArchModuleSpec {
  if (!rawId) return DEFAULT_ARCH_MODULE;
  return ARCH_MODULES.find((mod) => mod.id === rawId) ?? DEFAULT_ARCH_MODULE;
}
