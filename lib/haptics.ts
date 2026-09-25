export function haptic() {
  if (
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    navigator.vibrate?.(10);
}
