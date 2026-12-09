export type InspectMode = 'build' | 'break';

export type CrtChannelId = 'loop' | 'voice' | 'policy';

export interface CrtChannelSpec {
  readonly id: CrtChannelId;
  readonly buttonLabel: string;
  readonly hudTitle: string;
  readonly caption: string;
}

export const CRT_CHANNELS: readonly CrtChannelSpec[] = [
  {
    id: 'loop',
    buttonLabel: '00 Loop',
    hudTitle: 'CH-00 // SYSTEM LOOP',
    caption: 'Input signal passing through model draft and deterministic verification gate.',
  },
  {
    id: 'voice',
    buttonLabel: '01 Voice',
    hudTitle: 'CH-01 // VOICE TURN',
    caption: 'Backchannel "haan" pulse checked against agent speaking stream and cut-in wall.',
  },
  {
    id: 'policy',
    buttonLabel: '02 Policy',
    hudTitle: 'CH-02 // POLICY LENS',
    caption: 'Curled policy contract inspected clause by clause via loupe verification.',
  },
] as const;

export const DEFAULT_CRT_CHANNEL: CrtChannelSpec = CRT_CHANNELS[1]!;

export function resolveCrtChannel(candidateId: string | null | undefined): CrtChannelSpec {
  if (!candidateId) return DEFAULT_CRT_CHANNEL;
  const match = CRT_CHANNELS.find((channel) => channel.id === candidateId);
  return match ?? DEFAULT_CRT_CHANNEL;
}

export function getNextInspectMode(currentMode: InspectMode): InspectMode {
  return currentMode === 'build' ? 'break' : 'build';
}

export const BENCH_SCENARIOS = {
  voice: {
    prompt: 'What does a voice agent hear when you say “haan”?',
    build: 'Caller says “haan”. The reply continues.',
    break: 'Caller says “haan”. The agent stops mid-reply.',
    href: '/work/conversational-ai/#voice-decision',
    link: 'See the turn-taking decision',
  },
  loop: {
    prompt: 'What happens when a draft reaches a verification gate?',
    build: 'The draft reaches the verification gate and passes.',
    break: 'The gate blocks the draft. The output stays empty.',
    href: '/lab/',
    link: 'Inspect the voice pipeline',
  },
  policy: {
    prompt: 'What can the system say when the evidence is unclear?',
    build: 'The finding stays within the clause’s stated scope.',
    break: 'The clauses leave room for doubt. Flag the scope.',
    href: '/work/vendor-policy-intelligence/#where-policy-extraction-misleads',
    link: 'See the evidence decision',
  },
} as const;

export function getModeReadout(
  mode: InspectMode,
  channel: CrtChannelId = DEFAULT_CRT_CHANNEL.id,
): string {
  return BENCH_SCENARIOS[channel][mode];
}
