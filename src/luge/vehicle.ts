import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const dark = "#182336",
  rubber = "#10151e",
  trim = "#e6edef",
  metal = "#798897";
const paint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.37,
  metalness: 0.13,
});
const sphere = new T.SphereGeometry(0.5, 20, 12).toNonIndexed();
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 28).toNonIndexed();
const V = T.Vector3;
// Bake the parts which move together into one draw call per rigid body.
class Body {
  parts: T.BufferGeometry[] = [];
  add(
    shape: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const c = new T.Color(color),
      count = shape.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    shape.setAttribute("color", new T.BufferAttribute(colors, 3));
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    this.parts.push(shape);
  }
  box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.025,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z, rx, ry, rz);
  }
  oval(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
  ) {
    this.add(sphere.clone().scale(w, h, d), color, x, y, z, rx);
  }
  mesh(parent: T.Object3D) {
    const m = new T.Mesh(mergeGeometries(this.parts), paint);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
}
function rollingWheel() {
  const b = new Body();
  for (const [diameter, width, c] of [
    [0.45, 0.19, rubber],
    [0.31, 0.198, metal],
    [0.26, 0.2, dark],
    [0.115, 0.222, trim],
  ] as const) {
    b.add(
      cylinder.clone().scale(diameter, width, diameter),
      c,
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
  }
  for (let i = 0; i < 3; i++)
    b.box(trim, 0, 0, 0, 0.208, 0.028, 0.264, 0.008, (i * Math.PI) / 3);
  return b;
}
const wheels = rollingWheel();
const up = new V(0, 1, 0);
function connect(m: T.Mesh, a: T.Vector3, b: T.Vector3) {
  const delta = b.clone().sub(a);
  m.position.lerpVectors(a, b, 0.5);
  m.scale.y = delta.length() + 0.055;
  m.quaternion.setFromUnitVectors(up, delta.normalize());
}
function limb(parent: T.Group, color: string, width: number) {
  const joint = new T.Mesh(
    new T.CapsuleGeometry(width, 0.72, 5, 12).scale(
      1,
      1 / (0.72 + 2 * width),
      1,
    ),
    new T.MeshStandardMaterial({ color, roughness: 0.65 }),
  );
  joint.castShadow = true;
  parent.add(joint);
  return joint;
}
// Two equal arm segments, with the elbow bent down and out from the grip axis.
export function solveElbow(shoulder: T.Vector3, grip: T.Vector3, side: number) {
  const axis = grip.clone().sub(shoulder);
  const half = axis.length() / 2;
  axis.normalize();
  const pole = new V(side * 0.45, -1, 0);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return shoulder
    .clone()
    .lerp(grip, 0.5)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.396 ** 2 - half ** 2)));
}
export class Luge extends T.Group {
  private torso: T.Mesh;
  private head: T.Mesh;
  private bar: T.Mesh;
  private tires: T.Mesh[] = [];
  private arms: { upper: T.Mesh; lower: T.Mesh; side: number }[] = [];
  constructor(color: string, number: number) {
    super();
    const frame = new Body();
    frame.box(rubber, 0, 0.235, 0, 1.08, 0.21, 2.05, 0.095);
    frame.box(color, 0, 0.365, 0, 1.12, 0.25, 2.12, 0.12);
    frame.box(dark, 0, 0.49, 0.26, 0.84, 0.16, 1.23, 0.07);
    frame.box(dark, 0, 0.66, 0.54, 0.79, 0.49, 0.15, 0.07, 0.18);
    frame.box(color, 0, 0.485, 0.817, 1.19, 0.28, 0.44, 0.105);
    frame.box(rubber, 0, 0.45, 1.029, 1.03, 0.18, 0.043);
    frame.box(metal, 0, 0.286, 1.048, 0.66, 0.055, 0.05);
    frame.box(dark, 0, 0.46, -0.915, 1.02, 0.22, 0.4, 0.09, 0.25);
    frame.box(color, 0, 0.56, -0.949, 0.91, 0.12, 0.41, 0.055, 0.25);
    frame.box(metal, 0, 0.68, -0.562, 0.079, 0.55, 0.079, 0.025, 0.32);
    const grips = new Body();
    grips.box(metal, 0, 0, 0, 0.8, 0.05, 0.057);
    grips.box(dark, 0, 0, 0, 0.24, 0.11, 0.12);
    const suit = new Body();
    suit.oval(dark, 0, 0.245, 0, 0.584, 0.654, 0.418);
    suit.box(color, 0, 0.43, 0, 0.674, 0.23, 0.393, 0.108);
    suit.box(trim, 0, 0.328, 0.203, 0.469, 0.036, 0.038);
    suit.oval(rubber, 0, 0.58, 0, 0.382, 0.17, 0.363);
    const helmet = new Body();
    helmet.oval(color, 0, 0, 0, 0.659, 0.62, 0.69);
    helmet.oval(dark, 0, -0.108, 0, 0.626, 0.434, 0.669);
    helmet.oval("#142e47", 0, 0.004, -0.117, 0.67, 0.345, 0.554);
    helmet.oval("#79c6de", 0, 0.092, -0.227, 0.522, 0.044, 0.289);
    helmet.oval(color, 0, -0.182, -0.116, 0.562, 0.201, 0.551);
    helmet.add(
      new T.SphereGeometry(
        0.5,
        40,
        4,
        0,
        2 * Math.PI,
        Math.PI / 2 - 0.119,
        0.238,
      )
        .toNonIndexed()
        .rotateZ(Math.PI / 2)
        .scale(0.669, 0.63, 0.701),
      trim,
      0,
      0,
      0,
    );
    helmet.box(dark, 0, -0.03, 0.339, 0.232, 0.09, 0.025, 0.011);
    for (let j = 0; j < number; j++)
      helmet.box(
        trim,
        (j - (number - 1) / 2) * 0.05,
        -0.03,
        0.356,
        0.023,
        0.055,
        0.008,
        0.003,
        0,
        0,
        -0.22,
      );
    for (const side of [-1, 1]) {
      frame.box(color, 0.52 * side, 0.45, -0.11, 0.166, 0.237, 1.67, 0.075);
      frame.box(trim, 0.602 * side, 0.448, -0.1, 0.012, 0.045, 1.22, 0.005);
      frame.box(dark, 0.63 * side, 0.497, 0.647, 0.277, 0.112, 0.623, 0.05);
      frame.box(
        "#ff2739",
        side * 0.336,
        0.464,
        1.056,
        0.273,
        0.079,
        0.024,
        0.012,
      );
      frame.box(
        "#ffcebb",
        side * 0.336,
        0.47,
        1.07,
        0.218,
        0.026,
        0.012,
        0.005,
      );
      frame.box(
        dark,
        0.21 * side,
        0.58,
        -0.177,
        0.272,
        0.25,
        0.71,
        0.108,
        0.295,
      );
      frame.box(
        dark,
        0.224 * side,
        0.589,
        -0.592,
        0.221,
        0.213,
        0.496,
        0.095,
        -0.47,
      );
      frame.box(rubber, 0.23 * side, 0.55, -0.79, 0.208, 0.256, 0.348, 0.08);
      grips.box(rubber, 0.34 * side, 0, 0, 0.216, 0.076, 0.086);
      grips.oval(dark, 0.344 * side, 0.008, 0, 0.175, 0.162, 0.193);
      grips.box(color, 0.345 * side, 0.073, 0, 0.122, 0.036, 0.104, 0.016);
      suit.box(
        trim,
        0.277 * side,
        0.45,
        0.148,
        0.077,
        0.16,
        0.048,
        0.019,
        0,
        0,
        -0.34 * side,
      );
      helmet.oval(metal, 0.323 * side, 0.008, -0.05, 0.04, 0.119, 0.12);
      helmet.box(rubber, 0.112 * side, 0.194, 0.235, 0.056, 0.03, 0.047, 0.012);
      for (const z of [-0.654, 0.657]) {
        const tire = wheels.mesh(this);
        tire.position.set(0.616 * side, 0.226, z);
        this.tires.push(tire);
      }
      this.arms.push({
        upper: limb(this, color, 0.1),
        lower: limb(this, dark, 0.081),
        side,
      });
    }
    frame.mesh(this);
    this.torso = suit.mesh(this);
    this.torso.position.set(0, 0.535, 0.225);
    this.head = helmet.mesh(this.torso);
    this.head.position.set(0, 0.856, -0.055);
    this.bar = grips.mesh(this);
    this.bar.position.set(0, 0.914, -0.475);
  }
  animate(
    distance: number,
    speed: number,
    curvature: number,
    steer: number,
    cockpit: boolean,
  ) {
    const turn = T.MathUtils.clamp(
      (curvature * speed * speed) / 16 + steer * 0.55,
      -1,
      1,
    );
    const lean = -0.36 * turn;
    this.torso.rotation.set(-0.13 - 0.004 * speed, 0, lean, "ZXY");
    this.head.rotation.set(0.14, -turn * 0.34, -lean * 0.36);
    this.bar.rotation.y = -0.29 * turn;
    this.torso.visible = !cockpit;
    for (const tire of this.tires)
      tire.rotation.set(
        -distance / 0.225,
        tire.position.z < 0 ? -0.175 * turn : 0,
        0,
        "YXZ",
      );
    for (const { upper, lower, side } of this.arms) {
      const shoulder = new V(side * 0.299, 0.447, 0)
        .applyQuaternion(this.torso.quaternion)
        .add(this.torso.position);
      const grip = new V(side * 0.344, 0, 0)
        .applyQuaternion(this.bar.quaternion)
        .add(this.bar.position);
      const elbow = solveElbow(shoulder, grip, side);
      connect(upper, shoulder, elbow);
      connect(lower, elbow, grip);
    }
  }
}
