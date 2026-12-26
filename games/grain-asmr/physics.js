import R from '@dimforge/rapier3d-compat';

export const dt = 1 / 90;
export async function initPhysics() {
  await R.init();
}

export function makeTray() {
  const world = new R.World({ x: 0, y: 0, z: -26 });
  world.timestep = dt;
  world.numSolverIterations = 3;
  const fixed = (x, y, z, w, h, d) =>
    world.createCollider(
      R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setFriction(0.52),
    );
  fixed(0, 0, -0.2, 5, 5, 0.2);
  for (const s of [-1, 1]) {
    fixed(s * 4.12, 0, 2, 0.1, 5, 3);
    fixed(0, s * 4.22, 2, 5, 0.1, 3);
  }
  const tips = [-1, 1].map((s) => {
    const body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased()
        .setCcdEnabled(true)
        .setTranslation(s * 0.4, 0, 1),
    );
    // Local -Y follows the wood from its rounded tip toward the handle.
    world.createCollider(
      R.ColliderDesc.capsule(1.78, 0.046)
        .setTranslation(0, -1.78, 0)
        .setFriction(0.54),
      body,
    );
    return body;
  });
  function add(k, [x, y, z], position, angle) {
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(...position)
        .setRotation({
          x: 0,
          y: 0,
          z: Math.sin(angle / 2),
          w: Math.cos(angle / 2),
        })
        .setLinearDamping(1.65)
        .setAngularDamping(4)
        .setCcdEnabled(false),
    );
    body.userData = k;
    const r = Math.min(x, y, z) * 0.76;
    const shape =
      k === 1 || k === 2
        ? R.ColliderDesc.roundCuboid(x - r, y - r, z - r, r)
        : R.ColliderDesc.capsule(x - y, y).setRotation({
            x: 0,
            y: 0,
            z: Math.SQRT1_2,
            w: Math.SQRT1_2,
          });
    world.createCollider(
      shape
        .setFriction(0.46)
        .setRestitution(0.09)
        .setDensity(k === 1 ? 1.2 : 1),
      body,
    );
    return body;
  }
  return { world, tips, add };
}

export function scoreGrain(kind, x, y) {
  if (y > -0.3 || Math.abs(x) < 0.2) return 0;
  return (kind === 0) === x < 0 ? 2 : -1;
}
