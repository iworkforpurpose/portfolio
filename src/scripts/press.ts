// Site-wide press feedback for existing controls. Activation stays native.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const controls = '.btn-keycap, .deck-key, .rocker-switch';
const releases = new WeakMap<Element, Animation>();

function keyFor(target: EventTarget | null): HTMLElement | null {
  const control = target instanceof Element ? target.closest<HTMLElement>(controls) : null;
  return control?.matches(':disabled, [aria-disabled="true"]') ? null : control;
}

function clearPress(event: Event): void {
  if (event.target instanceof Element) {
    event.target.closest(controls)?.removeAttribute('data-key-down');
  }
}

document.addEventListener('keydown', (event) => {
  if (event.key === ' ' || event.key === 'Enter') {
    const control = keyFor(event.target);
    if (control instanceof HTMLButtonElement && !event.repeat) {
      releases.get(control)?.cancel();
      control.setAttribute('data-key-down', '');
    }
  }
});
document.addEventListener('keyup', clearPress);
document.addEventListener('focusout', clearPress);
document.addEventListener('pointerdown', (event) =>
  releases.get(keyFor(event.target) ?? document.documentElement)?.cancel(),
);
document.addEventListener(
  'click',
  (event) => {
    const control = keyFor(event.target);
    if (!control || reducedMotion.matches || !control.animate) return;
    clearPress(event);
    releases.get(control)?.cancel();
    const release = control.animate(
      [
        { transform: 'translateY(2px)', easing: 'cubic-bezier(.2,.78,.28,1)' },
        { transform: 'translateY(-1px)', offset: 0.53 },
        { transform: 'translateY(.35px)', offset: 0.78 },
        { transform: 'none' },
      ],
      { duration: 175 },
    );
    release.id = 'errata-release';
    releases.set(control, release);
  },
  { capture: true },
);

reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  for (const animation of document.getAnimations()) {
    if (animation.id.startsWith('errata-')) animation.cancel();
  }
});
