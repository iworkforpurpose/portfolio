import { resolveArchModule } from '../../lib/lab/architecture-explorer';

function initArchitectureExplorer(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-arch-explorer]');
  for (const root of roots) {
    const buttons = root.querySelectorAll<HTMLButtonElement>('[data-arch-module]');
    const titleEl = root.querySelector<HTMLElement>('[data-arch-title]');
    const planeEl = root.querySelector<HTMLElement>('[data-arch-plane]');
    const purposeEl = root.querySelector<HTMLElement>('[data-arch-purpose]');
    const failureEl = root.querySelector<HTMLElement>('[data-arch-failure]');
    const approachEl = root.querySelector<HTMLElement>('[data-arch-approach]');
    const tradeoffEl = root.querySelector<HTMLElement>('[data-arch-tradeoff]');

    const renderModule = (rawId: string | null | undefined): void => {
      const mod = resolveArchModule(rawId);
      for (const btn of buttons) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-arch-module') === mod.id));
      }
      if (titleEl) titleEl.textContent = `${mod.code} // ${mod.name.toUpperCase()}`;
      if (planeEl) planeEl.textContent = mod.plane;
      if (purposeEl) purposeEl.textContent = mod.purpose;
      if (failureEl) failureEl.textContent = mod.failureMode;
      if (approachEl) approachEl.textContent = mod.approach;
      if (tradeoffEl) tradeoffEl.textContent = mod.tradeoff;
    };

    for (const btn of buttons) {
      btn.addEventListener('click', () => {
        renderModule(btn.getAttribute('data-arch-module'));
      });
    }
  }
}

if (typeof document !== 'undefined') {
  initArchitectureExplorer();
}
