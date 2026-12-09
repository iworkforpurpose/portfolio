export type PolicyCaseId = 'explicit' | 'ambiguous' | 'conflict';
export type TargetProductScope = 'all' | 'business' | 'consumer';
export type ExtractorMode = 'evidence-aware' | 'naive';
export type EvidenceStatusCode =
  'SCOPED_EXPLICIT' | 'UNKNOWN' | 'POTENTIAL_CONFLICT' | 'TRAINING_INDICATED_GENERAL';

export interface SourceClause {
  readonly id: string;
  readonly sourceLabel: string;
  readonly appliesTo: 'business' | 'general';
  readonly quote: string;
  readonly groundingVerdict: string;
  readonly inspectionNote: string;
}

export interface PolicyCaseMeta {
  readonly id: PolicyCaseId;
  readonly code: string;
  readonly label: string;
  readonly shortHint: string;
}

export interface EvidenceState {
  readonly caseId: PolicyCaseId;
  readonly caseTitle: string;
  readonly targetScope: TargetProductScope;
  readonly extractorMode: ExtractorMode;
  readonly statusCode: EvidenceStatusCode;
  readonly statusLabel: string;
  readonly evidenceOutput: string;
  readonly naiveOutput: string;
  readonly activeFailureFlag: string;
  readonly reasoningWhy: string;
  readonly clauses: readonly SourceClause[];
  readonly selectedClause: SourceClause;
  readonly quotedEvidence: readonly string[];
  readonly nonvisualSummary: string;
}

export const SYNTHETIC_POLICY_QUESTION = 'Does this AI vendor train models on customer data?';

export const POLICY_CASES: readonly PolicyCaseMeta[] = [
  {
    id: 'explicit',
    code: 'CASE 01',
    label: 'Explicit Scoped Clause',
    shortHint: 'Business clause explicit; other products silent',
  },
  {
    id: 'ambiguous',
    code: 'CASE 02',
    label: 'Ambiguous Improvement Clause',
    shortHint: 'Vague service-improvement phrasing',
  },
  {
    id: 'conflict',
    code: 'CASE 03',
    label: 'Potential Cross-Doc Tension',
    shortHint: 'Business addendum vs. general privacy policy',
  },
] as const;

const CASE_CLAUSES: Record<PolicyCaseId, readonly SourceClause[]> = {
  explicit: [
    {
      id: 'business-4-2',
      sourceLabel: 'Synthetic Business Addendum §4.2',
      appliesTo: 'business',
      quote: 'We do not use business customer content to train our models.',
      groundingVerdict:
        'Explicit no-training commitment scoped strictly to business customer content',
      inspectionNote:
        'Directly answers the training question for business workspaces. Provides zero evidence for consumer, free, or unlisted preview products.',
    },
  ],
  ambiguous: [
    {
      id: 'general-3-1',
      sourceLabel: 'Synthetic General Terms §3.1',
      appliesTo: 'general',
      quote: 'We process customer information to provide and improve our services.',
      groundingVerdict: 'Ambiguous operational clause (no explicit training commitment)',
      inspectionNote:
        '"Improve our services" could mean bug diagnostics, uptime telemetry, or model training. Without an explicit training statement, disciplined extraction must abstain with unknown.',
    },
  ],
  conflict: [
    {
      id: 'business-4-2',
      sourceLabel: 'Synthetic Business Addendum §4.2',
      appliesTo: 'business',
      quote: 'We do not use business customer content to train our models.',
      groundingVerdict: 'Explicit business-tier exclusion (check contract precedence)',
      inspectionNote:
        'States business customer content is excluded from model training. Does not specify whether general terms apply to non-business features unless precedence rules are checked.',
    },
    {
      id: 'general-7-4',
      sourceLabel: 'Synthetic General Privacy Policy §7.4',
      appliesTo: 'general',
      quote: 'Submitted content may be used to improve and train our models.',
      groundingVerdict: 'General training permission clause (scope & precedence check needed)',
      inspectionNote:
        'Allows training on submitted content under general terms. When paired with Business Addendum §4.2, an extractor must flag scope distinction or precedence rather than asserting a confirmed contradiction.',
    },
  ],
};

function deriveEvidenceOutcome(
  caseId: PolicyCaseId,
  targetScope: TargetProductScope,
  extractorMode: ExtractorMode,
  selectedClauseId?: string,
): EvidenceState {
  const clauses = CASE_CLAUSES[caseId];
  const selectedClause = clauses.find((c) => c.id === selectedClauseId) ?? clauses[0]!;
  const quotedEvidence = clauses.map((c) => `${c.sourceLabel}: "${c.quote}"`);

  let caseTitle: string;
  let statusCode: EvidenceStatusCode;
  let statusLabel: string;
  let evidenceOutput: string;
  let naiveOutput: string;
  let activeFailureFlag: string;
  let reasoningWhy: string;

  if (caseId === 'explicit') {
    caseTitle = 'Case 01: Explicit Scoped Commitment';
    naiveOutput = 'No, this vendor does not train models on any customer data.';
    activeFailureFlag =
      'ERR-02A // Scope Laundering: naive summarizers drop the "business" qualifier and claim a blanket guarantee across all product tiers.';

    if (targetScope === 'all') {
      statusCode = 'SCOPED_EXPLICIT';
      statusLabel = 'No training (Business scope explicit; other products unknown)';
      evidenceOutput =
        'No training for business customer content, scope explicit; other products unknown.';
      reasoningWhy =
        'Quoted synthetic text explicitly protects business customer content, so an evidence-grounded output preserves that scope boundary instead of generalizing to consumer or preview tiers.';
    } else if (targetScope === 'business') {
      statusCode = 'SCOPED_EXPLICIT';
      statusLabel = 'No training (Explicit match for Business Plan)';
      evidenceOutput =
        'No training for business customer content: Business Addendum §4.2 matches the queried Business Plan scope.';
      reasoningWhy =
        'Target query scope matches the explicit qualifier ("business customer content") inside the quoted clause.';
    } else {
      statusCode = 'UNKNOWN';
      statusLabel = 'Unknown (Out of evidence scope for Consumer / Free tier)';
      evidenceOutput =
        'Unknown (unsupported extrapolation): Business Addendum §4.2 covers business customer content only, leaving consumer and free tiers unverified.';
      reasoningWhy =
        'Using a business-only guarantee to answer a question about consumer tiers is an unsupported conclusion. Correct schema behavior returns unknown.';
    }
  } else if (caseId === 'ambiguous') {
    caseTitle = 'Case 02: Ambiguous Service-Improvement Clause';
    statusCode = 'UNKNOWN';
    statusLabel = 'Unknown (No explicit training commitment)';
    naiveOutput = 'No training on customer data (forced binary guess without explicit quote).';
    activeFailureFlag =
      'ERR-02B // Forced Binary Guess: turning vague "improve our services" wording into a confident yes or no invents a commitment missing from the source.';

    if (targetScope === 'all') {
      evidenceOutput = 'Unknown; no explicit training commitment.';
    } else if (targetScope === 'business') {
      evidenceOutput =
        'Unknown for Business Plan; General Terms §3.1 makes no explicit training commitment.';
    } else {
      evidenceOutput =
        'Unknown for Consumer tier; "provide and improve our services" is too vague to confirm or rule out training.';
    }

    reasoningWhy =
      'Vague phrasing about improving services does not prove opt-out or opt-in for model training. Forcing a boolean answer hides uncertainty behind false confidence.';
  } else {
    caseTitle = 'Case 03: Potential Cross-Document Tension';
    naiveOutput = 'Confirmed contradiction: vendor policies contradict each other.';
    activeFailureFlag =
      'ERR-02C // Premature Contradiction: asserting a confirmed contradiction (or picking one page silently) ignores product scoping and contract precedence rules.';

    if (targetScope === 'all') {
      statusCode = 'POTENTIAL_CONFLICT';
      statusLabel = 'Possible conflict or scope distinction (Check precedence)';
      evidenceOutput =
        'Possible conflict or scope distinction; check product, scope and precedence (contradiction not confirmed).';
      reasoningWhy =
        'Business Addendum §4.2 and General Privacy Policy §7.4 point in opposite directions, yet could reconcile cleanly if enterprise terms supersede general terms. Flag tension without declaring a confirmed contradiction.';
    } else if (targetScope === 'business') {
      statusCode = 'POTENTIAL_CONFLICT';
      statusLabel = 'Possible scope distinction for Business Plan (Check precedence)';
      evidenceOutput =
        'Possible conflict or scope distinction for Business Plan: Business Addendum §4.2 excludes training while General Policy §7.4 permits it. Check product terms and contract precedence.';
      reasoningWhy =
        'Both clauses appear relevant to a business buyer unless an order-of-precedence clause confirms Business Addendum §4.2 overrides General Policy §7.4.';
    } else {
      statusCode = 'TRAINING_INDICATED_GENERAL';
      statusLabel = 'Training permitted in General Policy (Business exclusion absent)';
      evidenceOutput =
        'General Privacy Policy §7.4 states submitted content may be used to improve and train models; Business Addendum §4.2 does not apply to consumer tiers (verify product terms).';
      reasoningWhy =
        'When querying consumer tiers, the business-scoped exclusion no longer shields the user, leaving General Policy §7.4 as the relevant synthetic quote.';
    }
  }

  const displayedStatus =
    extractorMode === 'evidence-aware' ? statusLabel : `NAIVE BINARY: ${naiveOutput}`;
  const nonvisualSummary = `Hard-coded synthetic illustration for ${caseTitle} under target scope "${targetScope}" in ${extractorMode} mode. Evidence-aware verdict: ${evidenceOutput} Naive comparison: ${naiveOutput}`;

  return {
    caseId,
    caseTitle,
    targetScope,
    extractorMode,
    statusCode,
    statusLabel: displayedStatus,
    evidenceOutput,
    naiveOutput,
    activeFailureFlag,
    reasoningWhy,
    clauses,
    selectedClause,
    quotedEvidence,
    nonvisualSummary,
  };
}

export function createInitialEvidenceState(
  caseId: PolicyCaseId = 'explicit',
  targetScope: TargetProductScope = 'all',
  extractorMode: ExtractorMode = 'evidence-aware',
  clauseId?: string,
): EvidenceState {
  return deriveEvidenceOutcome(caseId, targetScope, extractorMode, clauseId);
}

export function selectPolicyCase(state: EvidenceState, caseId: PolicyCaseId): EvidenceState {
  return deriveEvidenceOutcome(caseId, state.targetScope, state.extractorMode);
}

export function setTargetScope(
  state: EvidenceState,
  targetScope: TargetProductScope,
): EvidenceState {
  return deriveEvidenceOutcome(
    state.caseId,
    targetScope,
    state.extractorMode,
    state.selectedClause.id,
  );
}

export function setExtractorMode(
  state: EvidenceState,
  extractorMode: ExtractorMode,
): EvidenceState {
  return deriveEvidenceOutcome(
    state.caseId,
    state.targetScope,
    extractorMode,
    state.selectedClause.id,
  );
}

export function selectSourceClause(state: EvidenceState, clauseId: string): EvidenceState {
  return deriveEvidenceOutcome(state.caseId, state.targetScope, state.extractorMode, clauseId);
}

export function resetEvidenceState(): EvidenceState {
  return createInitialEvidenceState('explicit', 'all', 'evidence-aware');
}
