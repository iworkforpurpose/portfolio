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
  type ActionAuthorityState,
  type AuthorityMode,
  type AuthorizationPolicy,
  type SlotAvailability,
} from '../../lib/lab/action-authority';

function formatGateTone(status: string): 'moss' | 'persimmon' | 'neutral' {
  if (status === 'passed' || status === 'created' || status === 'replayed') return 'moss';
  if (
    status === 'failed' ||
    status === 'denied' ||
    status === 'skipped' ||
    status === 'cancelled'
  ) {
    return 'persimmon';
  }
  return 'neutral';
}

function initActionAuthorityLab(): void {
  const root = document.querySelector<HTMLElement>('[data-lab-action-authority]');
  if (!root) return;

  let state: ActionAuthorityState = createInitialAuthorityState(
    'validated',
    'available',
    'allowed',
  );

  const modeButtons = root.querySelectorAll<HTMLButtonElement>('[data-lab-mode]');
  const authButtons = root.querySelectorAll<HTMLButtonElement>('[data-lab-auth]');
  const slotButtons = root.querySelectorAll<HTMLButtonElement>('[data-lab-slot]');
  const sendBtn = root.querySelector<HTMLButtonElement>('[data-action-send]');
  const confirmBtn = root.querySelector<HTMLButtonElement>('[data-action-confirm]');
  const cancelBtn = root.querySelector<HTMLButtonElement>('[data-action-cancel]');
  const replayBtn = root.querySelector<HTMLButtonElement>('[data-action-replay]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-action-reset]');

  const proposalsEl = root.querySelector<HTMLElement>('[data-count-proposals]');
  const commitsEl = root.querySelector<HTMLElement>('[data-count-commits]');
  const occupancyEl = root.querySelector<HTMLElement>('[data-count-occupancy]');
  const replaysEl = root.querySelector<HTMLElement>('[data-count-replays]');
  const hudModeEl = root.querySelector<HTMLElement>('[data-hud-mode]');
  const hudAuthEl = root.querySelector<HTMLElement>('[data-hud-auth]');
  const hudSlotEl = root.querySelector<HTMLElement>('[data-hud-slot]');

  const gateConfirmEl = root.querySelector<HTMLElement>('[data-gate-confirmation]');
  const gateAuthEl = root.querySelector<HTMLElement>('[data-gate-authorization]');
  const gateCapEl = root.querySelector<HTMLElement>('[data-gate-capacity]');
  const gateIdempEl = root.querySelector<HTMLElement>('[data-gate-idempotency]');

  const statusEl = root.querySelector<HTMLElement>('[data-lab-status]');
  const traceEl = root.querySelector<HTMLElement>('[data-lab-trace]');
  const bookingsEl = root.querySelector<HTMLElement>('[data-lab-bookings]');

  const renderGate = (el: HTMLElement | null, value: string): void => {
    if (!el) return;
    el.textContent = value;
    el.setAttribute('data-tone', formatGateTone(value));
  };

  const render = (): void => {
    for (const btn of modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lab-mode') === state.mode));
    }
    for (const btn of authButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-lab-auth') === state.authorizationPolicy),
      );
    }
    for (const btn of slotButtons) {
      btn.setAttribute(
        'aria-pressed',
        String(btn.getAttribute('data-lab-slot') === state.slotAvailability),
      );
    }

    if (confirmBtn) {
      confirmBtn.disabled = state.mode !== 'validated' || state.step !== 'proposed';
    }
    if (cancelBtn) {
      cancelBtn.disabled = state.mode !== 'validated' || state.step !== 'proposed';
    }
    if (replayBtn) {
      const canReplayValidated =
        state.mode === 'validated' && state.step === 'committed' && state.operationKey !== null;
      const canReplayNaive = state.mode === 'naive' && state.commitCount > 0;
      replayBtn.disabled = !(canReplayValidated || canReplayNaive);
    }

    if (proposalsEl) proposalsEl.textContent = String(state.proposalCount);
    if (commitsEl) {
      commitsEl.textContent = String(state.commitCount);
      const alertCondition =
        (state.mode === 'naive' && state.commitCount > 0) || state.commitCount > state.slotCapacity;
      commitsEl.setAttribute('data-alert', String(alertCondition));
    }
    if (occupancyEl) {
      occupancyEl.textContent = `${state.occupiedSlots}/${state.slotCapacity}`;
      const overbooked = state.occupiedSlots > state.slotCapacity;
      occupancyEl.setAttribute('data-alert', String(overbooked));
    }
    if (replaysEl) replaysEl.textContent = String(state.replayCount);

    if (hudModeEl) {
      hudModeEl.textContent =
        state.mode === 'validated' ? 'MODE: VALIDATED GATE' : 'MODE: NAIVE (NO GATE)';
    }
    if (hudAuthEl) {
      hudAuthEl.textContent =
        state.authorizationPolicy === 'allowed' ? 'AUTH: ALLOWED' : 'AUTH: DENIED';
      hudAuthEl.className =
        state.authorizationPolicy === 'allowed' ? 'crt-hud__state--build' : 'crt-hud__state--break';
      hudAuthEl.style.display = 'inline';
    }
    if (hudSlotEl) {
      hudSlotEl.textContent =
        state.slotAvailability === 'available' ? 'EXT: OPEN' : 'EXT: CONFLICT';
      hudSlotEl.className =
        state.slotAvailability === 'available' ? 'crt-hud__state--build' : 'crt-hud__state--break';
      hudSlotEl.style.display = 'inline';
    }

    renderGate(gateConfirmEl, state.gates.confirmation);
    renderGate(gateAuthEl, state.gates.authorization);
    renderGate(gateCapEl, state.gates.capacity);
    renderGate(gateIdempEl, state.gates.idempotency);

    if (statusEl) {
      statusEl.textContent = state.summary;
    }

    if (traceEl) {
      traceEl.replaceChildren();
      for (const entry of state.trace) {
        const li = document.createElement('li');
        li.className = 'lab-trace-item';
        li.setAttribute('data-tone', entry.tone);

        const code = document.createElement('span');
        code.className = 'lab-trace-item__code';
        code.textContent = entry.code;

        const text = document.createElement('span');
        text.textContent = entry.message;

        li.append(code, text);
        traceEl.appendChild(li);
      }
    }

    if (bookingsEl) {
      bookingsEl.replaceChildren();
      if (state.bookings.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'lab-trace-item';
        empty.setAttribute('data-tone', 'ink');
        empty.textContent = 'Zero simulated side effects committed.';
        bookingsEl.appendChild(empty);
      } else {
        for (const booking of state.bookings) {
          const li = document.createElement('li');
          li.className = 'lab-trace-item';
          li.setAttribute('data-tone', booking.mode === 'naive' ? 'persimmon' : 'moss');

          const code = document.createElement('span');
          code.className = 'lab-trace-item__code';
          code.textContent = `${booking.ref} · ${booking.slot}`;

          const note = document.createElement('span');
          note.textContent = booking.note;

          li.append(code, note);
          bookingsEl.appendChild(li);
        }
      }
    }
  };

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      const targetMode = btn.getAttribute('data-lab-mode') as AuthorityMode | null;
      if (targetMode && targetMode !== state.mode) {
        state = switchAuthorityMode(state, targetMode);
        render();
      }
    });
  }

  for (const btn of authButtons) {
    btn.addEventListener('click', () => {
      const policy = btn.getAttribute('data-lab-auth') as AuthorizationPolicy | null;
      if (policy && policy !== state.authorizationPolicy) {
        state = setAuthorizationPolicy(state, policy);
        render();
      }
    });
  }

  for (const btn of slotButtons) {
    btn.addEventListener('click', () => {
      const slot = btn.getAttribute('data-lab-slot') as SlotAvailability | null;
      if (slot && slot !== state.slotAvailability) {
        state = setSlotAvailability(state, slot);
        render();
      }
    });
  }

  sendBtn?.addEventListener('click', () => {
    state = submitTentativeRequest(state);
    render();
  });

  confirmBtn?.addEventListener('click', () => {
    state = confirmProposal(state);
    render();
  });

  cancelBtn?.addEventListener('click', () => {
    state = cancelProposal(state);
    render();
  });

  replayBtn?.addEventListener('click', () => {
    state = replayOperation(state);
    render();
  });

  resetBtn?.addEventListener('click', () => {
    state = resetAuthorityState();
    render();
  });

  render();
}

if (typeof document !== 'undefined') {
  initActionAuthorityLab();
}
