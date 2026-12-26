import * as T from "three";
const ink = 0x272443,
  pink = 0xff7199,
  cream = 0xfff6e6,
  gold = 0xffbf35;
export function host(el: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  el.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 50);
  camera.position.set(0, 0, 12);
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = el;
    const y = Math.max(3.15, (2.85 * h) / w);
    camera.top = y;
    camera.bottom = -y;
    camera.right = (y * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }).observe(el);
  scene.add(new T.HemisphereLight(0xfffaff, 0xc5b7fa, 1.85));
  const light = new T.DirectionalLight(0xffefd7, 2.3);
  light.position.set(-4, 6, 4);
  scene.add(light);
  const cat = new T.Group(),
    head = new T.Group();
  scene.add(cat);
  cat.add(head);
  const sphere = new T.SphereGeometry(1, 40, 28);
  function ball(
    parent: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    geo: T.BufferGeometry = sphere,
  ) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color: c, roughness: 0.42 }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(a, b, d);
    parent.add(mesh);
    return mesh;
  }
  ball(cat, 0x7762ec, 0, -2, 0, 1.32, 1.52, 1);
  ball(cat, cream, 0, -2, 0.88, 0.76, 0.97, 0.22);
  ball(cat, pink, 0, -1.2, 0.85, 1.05, 0.32, 0.4);
  ball(cat, gold, 0, -1.49, 1.33, 0.27, 0.27, 0.27);
  ball(cat, ink, 0, -1.54, 1.59, 0.06, 0.06, 0.03);
  ball(head, cream, 0, 0, 0, 1.86, 1.43, 1.38);
  const eyes: T.Object3D[] = [],
    paws: T.Object3D[] = [],
    ears: T.Object3D[] = [];
  for (const s of [-1, 1]) {
    const ear = new T.Group();
    head.add(ear);
    ear.position.set(s * 1.18, 1, 0);
    ears.push(ear);
    for (const inner of [false, true]) {
      const r = inner ? 0.39 : 0.7;
      ball(
        ear,
        inner ? pink : cream,
        0,
        0.34,
        inner ? 0.35 : 0,
        r,
        inner ? 0.88 : 1.48,
        r * 0.8,
        new T.ConeGeometry(1, 1, 32),
      );
    }
    ball(head, ink, s * 1.78, 0, 0, 0.43, 0.78, 0.78);
    ball(head, 0x8765ff, s * 1.98, 0, 0, 0.4, 0.7, 0.7);
    ball(head, gold, s * 2.12, 0, 0.41, 0.17, 0.33, 0.26);
    const eye = new T.Group();
    head.add(eye);
    eye.position.set(s * 0.68, 0.03, 1.27);
    eyes.push(eye);
    ball(eye, ink, 0, 0, 0, 0.195, 0.31, 0.102);
    ball(eye, 0xffffff, -0.055, 0.11, 0.093, 0.066, 0.078, 0.025);
    ball(head, pink, s * 1.07, -0.33, 1.08, 0.26, 0.13, 0.09).rotation.y =
      s * 0.45;
    ball(
      head,
      ink,
      s * 0.125,
      -0.235,
      1.39,
      1,
      1,
      1,
      new T.TorusGeometry(0.13, 0.027, 8, 22, Math.PI),
    ).rotation.z = Math.PI;
    paws.push(ball(cat, cream, s * 1.17, -2, 1.6, 0.46, 0.58, 0.45));
  }
  ball(head, ink, 0, -0.17, 1.39, 0.103, 0.07, 0.067);
  const mouth = ball(head, 0xb63255, 0, -0.38, 1.355, 0.11, 0.1, 0.045);
  ball(
    head,
    ink,
    -1.52,
    -0.71,
    1.25,
    1,
    1,
    1,
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(-0.47, 0.53, -0.85),
        new T.Vector3(-0.57, -0.4, 0),
        new T.Vector3(0.52, -0.15, 0.25),
      ),
      20,
      0.045,
      8,
      false,
    ),
  );
  ball(head, ink, -1, -0.86, 1.5, 0.28, 0.18, 0.18);
  ball(scene, ink, 0, -3.23, 2, 6, 0.71, 1);
  for (let j = 0; j < 10; j++)
    ball(
      scene,
      j % 3 ? 0xb39bfd : pink,
      (j - 4.5) * 0.41,
      -2.56,
      2.2,
      0.36,
      0.23,
      0.5,
      new T.BoxGeometry(),
    );
  let mood = "",
    start = 0,
    side = 1,
    blink = 1;
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    const t = ms / 1000,
      u = Math.max(0, t - start),
      blend = 1 - Math.exp(-15 * (t - last)),
      pulse = Math.exp(-u * 3) * Math.sin(8 * u);
    last = t;
    const win = mood === "win" && u < 2.6,
      lift = mood === "lift",
      adjust = mood === "adjust" && u < 1.2,
      oops = mood === "oops" && u < 1.5,
      think = mood === "think";
    if (t > blink + 0.16) blink = t + 1 + Math.random() * 4;
    cat.position.y =
      0.06 * Math.sin(t * 3) +
      (win
        ? u < 0.22
          ? -0.16 * Math.sin(u * 14)
          : 0.46 * Math.abs(Math.sin((u - 0.22) * 5)) * Math.min(1, 2.6 - u)
        : 0);
    head.position.y = -0.08 + 0.17 * pulse;
    const smooth = T.MathUtils.lerp;
    head.rotation.set(
      smooth(
        head.rotation.x,
        0.06 * Math.sin(t * 2) + (lift || mood === "tap" ? 0.19 : 0),
        blend,
      ),
      smooth(
        head.rotation.y,
        0.12 * Math.sin(t * 1.7) +
          (oops
            ? 0.38 * Math.sin(u * 18) * Math.exp(-u)
            : lift
              ? side * 0.24
              : 0.12),
        blend,
      ),
      smooth(
        head.rotation.z,
        0.05 * Math.sin(t * 3) + (think ? 0.21 * side : 0) + pulse * 0.34,
        blend,
      ),
    );
    mouth.scale.y =
      0.035 + (u < 1.2 || win ? 0.16 * Math.abs(Math.sin(u * 13)) : 0);
    eyes.forEach((eye, j) => {
      const s = j * 2 - 1;
      eye.position.y = smooth(
        eye.position.y,
        lift ? -0.08 : think ? 0.11 : 0.03,
        blend,
      );
      eye.scale.y =
        t > blink || win || (mood === "wink" && u < 0.48 && s === side)
          ? 0.08
          : oops
            ? 1.32
            : 1;
      ears[j].rotation.z = smooth(
        ears[j].rotation.z,
        -s * (oops ? 0.94 : 0.32 + 0.09 * Math.sin(t * 4 + j) + pulse * 0.4),
        blend,
      );
      paws[j].position.x = smooth(
        paws[j].position.x,
        s * (adjust ? 1.94 : lift ? 0.82 : 1.17),
        blend,
      );
      paws[j].position.y = smooth(
        paws[j].position.y,
        -2 +
          0.08 * Math.sin(t * 4 + j) +
          (adjust
            ? 1.95
            : lift
              ? 0.65 * Math.sin(Math.min(Math.PI, u * 4))
              : win
                ? 1.65 + 0.34 * Math.sin(t * 9 + j)
                : oops
                  ? 1.5
                  : think && side === s
                    ? 1.08
                    : mood === "tap" && side === s
                      ? -0.39 * Math.sin(Math.min(Math.PI, u * 13))
                      : 0),
        blend,
      );
    });
    renderer.render(scene, camera);
  });
  return (action: string) => {
    mood = action;
    start = performance.now() / 1000;
    side = Math.random() < 0.5 ? -1 : 1;
  };
}
