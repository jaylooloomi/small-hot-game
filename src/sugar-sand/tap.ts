// Chromium may suppress the synthetic click immediately after a canvas drag.
// Handle a stationary tap once, preserving native mouse and keyboard clicks.
export function afterDragTap(button: HTMLButtonElement) {
  let touchStart: Touch | undefined;
  button.addEventListener(
    'touchstart',
    (e) => {
      touchStart = e.touches.length === 1 ? e.touches[0] : undefined;
    },
    { passive: true },
  );
  button.addEventListener('touchcancel', () => {
    touchStart = undefined;
  });
  button.addEventListener(
    'touchend',
    (e) => {
      const first = touchStart,
        last = e.changedTouches[0];
      touchStart = undefined;
      if (!e.cancelable) return;
      e.preventDefault();
      if (
        first &&
        last &&
        first.identifier === last.identifier &&
        Math.hypot(first.clientX - last.clientX, first.clientY - last.clientY) < 10 &&
        document.elementFromPoint(last.clientX, last.clientY) === button
      )
        button.click();
    },
    { passive: false },
  );
}
