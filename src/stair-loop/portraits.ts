import * as T from "three";

// Render a single atlas from the resting poses. Read it once, on first open,
// so opening the album later needs neither another WebGL context nor a draw.
export function createPortraits(renderer: T.WebGLRenderer, bodies: T.Group[]) {
  const cols = 5,
    size = 112,
    rows = Math.ceil(bodies.length / cols);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, cols, rows, 0, 0.1, 20);
  camera.position.z = 5;
  const light = new T.DirectionalLight(0xfff3db, 2.15);
  light.position.set(-3, 6, 4);
  scene.add(light, new T.HemisphereLight(0xffffff, 0xd1e7ff, 1.95));
  bodies.forEach((body, i) => {
    const portrait = body.clone();
    portrait.scale.setScalar(0.7);
    portrait.position.set(
      (i % cols) + 0.5,
      rows - 1 - Math.floor(i / cols) + 0.035,
      0,
    );
    portrait.rotation.y = i % 2 ? 0.35 : -0.35;
    portrait.rotation.x = 0.09;
    scene.add(portrait);
  });
  let cache: HTMLCanvasElement[] | undefined;
  return () => {
    if (cache) return cache;
    const width = cols * size,
      height = rows * size;
    const target = new T.WebGLRenderTarget(width, height);
    target.texture.colorSpace = T.SRGBColorSpace;
    const previous = renderer.getRenderTarget();
    const pixels = new Uint8Array(width * height * 4);
    const color = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(color, alpha);
      target.dispose();
    }
    const atlas = document.createElement("canvas");
    atlas.width = width;
    atlas.height = height;
    atlas
      .getContext("2d")!
      .putImageData(
        new ImageData(new Uint8ClampedArray(pixels.buffer), width, height),
        0,
        0,
      );
    cache = bodies.map((_, i) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      canvas.setAttribute("aria-hidden", "true");
      const ctx = canvas.getContext("2d")!;
      ctx.translate(0, size);
      ctx.scale(1, -1);
      ctx.drawImage(
        atlas,
        (i % cols) * size,
        height - (Math.floor(i / cols) + 1) * size,
        size,
        size,
        0,
        0,
        size,
        size,
      );
      return canvas;
    });
    scene.clear();
    return cache;
  };
}
