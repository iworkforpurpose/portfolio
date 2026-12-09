import {
  createInitialEvidenceState,
  resetEvidenceState,
  selectPolicyCase,
  selectSourceClause,
  setExtractorMode,
  setTargetScope,
  type EvidenceState,
  type ExtractorMode,
  type PolicyCaseId,
  type TargetProductScope,
} from '../../lib/lab/evidence-extraction';

function initEvidenceExtractionLab(): void {
  const root = document.querySelector<HTMLElement>('[data-lab-evidence-extraction]');
  if (!root) return;

  let state: EvidenceState = createInitialEvidenceState();

  const caseButtons = root.querySelectorAll<HTMLButtonElement>('[data-policy-case]');
  const scopeButtons = root.querySelectorAll<HTMLButtonElement>('[data-target-scope]');
  const modeButtons = root.querySelectorAll<HTMLButtonElement>('[data-extractor-mode]');
  const clauseContainer = root.querySelector<HTMLElement>('[data-clause-buttons]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-evidence-reset]');

  const hudModeEl = root.querySelector<HTMLElement>('[data-evidence-hud-mode]');
  const hudCodeEl = root.querySelector<HTMLElement>('[data-evidence-hud-code]');
  const statusLabelEl = root.querySelector<HTMLElement>('[data-evidence-status-label]');
  const awareOutputEl = root.querySelector<HTMLElement>('[data-evidence-aware-output]');
  const naiveOutputEl = root.querySelector<HTMLElement>('[data-evidence-naive-output]');
  const summaryEl = root.querySelector<HTMLElement>('[data-evidence-summary]');

  const clauseVerdictTitle = root.querySelector<HTMLElement>('[data-clause-verdict-title]');
  const clauseVerdictText = root.querySelector<HTMLElement>('[data-clause-verdict-text]');
  const whyEl = root.querySelector<HTMLElement>('[data-evidence-why]');
  const failureFlagEl = root.querySelector<HTMLElement>('[data-evidence-failure-flag]');

  const renderClauses = (): void => {
    if (!clauseContainer) return;
    clauseContainer.replaceChildren();

    for (const clause of state.clauses) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deck-key lab-clause-btn';
      btn.setAttribute('aria-pressed', String(clause.id === state.selectedClause.id));
      btn.setAttribute('data-clause-id', clause.id);

      const pip = document.createElement('span');
      pip.className = 'deck-key__pip';
      pip.setAttribute('aria-hidden', 'true');

      const stack = document.createElement('span');
      stack.className = 'lab-clause-btn__stack';

      const source = document.createElement('span');
      source.textContent = clause.sourceLabel;

      const quote = document.createElement('span');
      quote.className = 'lab-clause-btn__quote';
      quote.textContent = `"${clause.quote}"`;

      stack.append(source, quote);
      btn.append(pip, stack);
      btn.addEventListener('click', () => {
        state = selectSourceClause(state, clause.id);
        render();
      });

      clauseContainer.appendChild(btn);
    }
  };

  const render = (): void => {
    for (const btn of caseButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-policy-case') === state.caseId),
      );
    }
    for (const btn of scopeButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-target-scope') === state.targetScope),
      );
    }
    for (const btn of modeButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-extractor-mode') === state.extractorMode),
      );
    }

    renderClauses();

    if (hudModeEl) {
      hudModeEl.textContent =
        state.extractorMode === 'evidence-aware'
          ? 'MODE: EVIDENCE-AWARE SCHEMA'
          : 'MODE: NAIVE BINARY EXTRACTOR';
    }

    if (hudCodeEl) {
      const displayCode =
        state.extractorMode === 'naive' ? 'FORCED_OVERGENERALIZATION' : state.statusCode;
      hudCodeEl.textContent = displayCode;
      const isAlert =
        state.extractorMode === 'naive' ||
        state.statusCode === 'POTENTIAL_CONFLICT' ||
        state.statusCode === 'TRAINING_INDICATED_GENERAL';
      hudCodeEl.className = isAlert ? 'crt-hud__state--break' : 'crt-hud__state--build';
      hudCodeEl.style.display = 'inline';
    }

    if (statusLabelEl) {
      statusLabelEl.textContent = state.statusLabel;
      const tone =
        state.extractorMode === 'naive' || state.statusCode === 'POTENTIAL_CONFLICT'
          ? 'persimmon'
          : state.statusCode === 'SCOPED_EXPLICIT'
            ? 'moss'
            : 'neutral';
      statusLabelEl.setAttribute('data-tone', tone);
    }

    if (awareOutputEl) awareOutputEl.textContent = state.evidenceOutput;
    if (naiveOutputEl) naiveOutputEl.textContent = state.naiveOutput;
    if (summaryEl) summaryEl.textContent = state.nonvisualSummary;

    if (clauseVerdictTitle) {
      clauseVerdictTitle.textContent = `INSPECTED CLAUSE · ${state.selectedClause.sourceLabel.toUpperCase()}`;
    }
    if (clauseVerdictText) {
      clauseVerdictText.textContent = `${state.selectedClause.groundingVerdict}: ${state.selectedClause.inspectionNote}`;
    }
    if (whyEl) whyEl.textContent = state.reasoningWhy;
    if (failureFlagEl) failureFlagEl.textContent = state.activeFailureFlag;
  };

  for (const btn of caseButtons) {
    btn.addEventListener('click', () => {
      const caseId = btn.getAttribute('data-policy-case') as PolicyCaseId | null;
      if (caseId && caseId !== state.caseId) {
        state = selectPolicyCase(state, caseId);
        render();
      }
    });
  }

  for (const btn of scopeButtons) {
    btn.addEventListener('click', () => {
      const scope = btn.getAttribute('data-target-scope') as TargetProductScope | null;
      if (scope && scope !== state.targetScope) {
        state = setTargetScope(state, scope);
        render();
      }
    });
  }

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-extractor-mode') as ExtractorMode | null;
      if (mode && mode !== state.extractorMode) {
        state = setExtractorMode(state, mode);
        render();
      }
    });
  }

  resetBtn?.addEventListener('click', () => {
    state = resetEvidenceState();
    render();
  });

  render();
}

if (typeof document !== 'undefined') {
  initEvidenceExtractionLab();
}
