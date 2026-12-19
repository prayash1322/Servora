const animations = new WeakMap()

export function animateInvalidField(field) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const target = field.closest('[data-validation-target]') || field
  if (!target.isConnected || !target.animate) return
  animations.get(target)?.cancel()
  animations.set(target, target.animate(
    [0, -4, 4, -3, 2, 0].map((x) => ({ translate: `${x}px 0` })),
    { duration: 280, easing: 'ease-out' },
  ))
}
