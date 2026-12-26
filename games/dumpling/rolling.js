import { MathUtils, Vector3 } from "three";

// Limit each stroke so that a single long swipe cannot finish rolling.
// Discard subpixel jitter and start a new stroke after a real reversal.
export function rollStroke(start, width) {
  const scale = Math.min(350, width * 0.72);
  let last = start,
    direction = 0,
    stroke = 0,
    total = 0;
  return (x) => {
    const delta = x - last;
    if (Math.abs(delta) >= 2) {
      if (Math.sign(delta) !== direction) {
        direction = Math.sign(delta);
        total += stroke;
        stroke = 0;
      }
      stroke = Math.min(0.29, stroke + Math.abs(delta) / scale);
      last = x;
    }
    return Math.min(1, total + stroke);
  };
}

export function rollingPose(t, seed) {
  const phase = MathUtils.clamp((t - 0.53) / 0.18, 0, 1);
  const contact = Math.sin(phase * Math.PI) ** 2;
  const angle = phase * Math.PI * 4 + seed;
  const slide = contact * Math.sin(angle);
  const turn = contact * Math.cos(angle);
  return { contact, slide, turn };
}

const point = new Vector3();
// Translate the glove along its approach axis until the nearest pad meets
// the ellipsoid. Sample surface vertices, so the thumb may take over from
// the index finger during a stroke without swapping pose targets.
export function fitGrip(hand, sign, center, radii, weight) {
  if (weight <= 0) return;
  hand.updateMatrix();
  let correction = -Infinity;
  for (const finger of hand.children.slice(2)) {
    const positions = finger.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 3) {
      point
        .fromBufferAttribute(positions, i)
        .applyMatrix4(hand.matrix)
        .sub(center);
      const inside = 1 - (point.y / radii.y) ** 2 - (point.z / radii.z) ** 2;
      if (inside > 0)
        correction = Math.max(
          correction,
          radii.x * Math.sqrt(inside) - sign * point.x,
        );
    }
  }
  hand.position.x += sign * weight * MathUtils.clamp(correction, -0.65, 0.65);
}
