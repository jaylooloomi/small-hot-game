import { MathUtils } from "three";

// Draw every filling once before refilling the bag. Keep a single preview
// so the prep station can change before the next wrapper is picked up.
export function menu(size, random = Math.random) {
  let bag = [],
    previous;
  function peek() {
    if (!bag.length) {
      bag = Array.from({ length: size }, (_, i) => i);
      for (let i = size - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (size > 1 && bag[0] === previous) {
        const j = 1 + Math.floor(random() * (size - 1));
        [bag[0], bag[j]] = [bag[j], bag[0]];
      }
    }
    return bag[0];
  }
  return {
    peek,
    take() {
      previous = peek();
      bag.shift();
      return previous;
    },
  };
}

// Perspective half-width at the back of the prop plus its own half-width.
export function clearance(camera, back, radius) {
  const farDepth = camera.position.length() + back;
  return (
    farDepth * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect +
    radius +
    0.2
  );
}

export function exchange(t, distance) {
  const progress = MathUtils.smoothstep(t, 0, 0.22);
  // Both trays share a rail, with a small gap even on portrait screens.
  const spacing = 9.65;
  const extra = Math.max(0, distance - spacing);
  return {
    full: spacing * progress + extra * progress ** 4,
    empty: -spacing * (1 - progress) - extra * (1 - progress) ** 4,
  };
}
