import * as T from 'three';

// A fixed orthographic camera lets all sockets share the same bevel and occlusion.
function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

export function socketPanel(columns: number, rows: number) {
  const map = paint(128, 128, (ctx) => {
    function disk(radius: number, fill: CanvasGradient | string) {
      ctx.beginPath();
      ctx.arc(64, 64, radius, 0, 2 * Math.PI);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    const lip = ctx.createLinearGradient(32, 14, 96, 112);
    lip.addColorStop(0, '#1b1e2c');
    lip.addColorStop(0.55, '#414757');
    lip.addColorStop(1, '#b0bed0');
    disk(52, lip);
    const inside = ctx.createRadialGradient(59, 78, 1, 64, 64, 46);
    inside.addColorStop(0, '#121726');
    inside.addColorStop(0.64, '#090c15');
    inside.addColorStop(1, '#03040a');
    disk(44, inside);
    const edge = ctx.createLinearGradient(0, 30, 0, 106);
    edge.addColorStop(0, 'rgba(10,14,22,0)');
    edge.addColorStop(1, 'rgba(148,163,192,.46)');
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 60, 41, 0.18, Math.PI - 0.18);
    ctx.stroke();
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(columns, rows);
  const panel = new T.Mesh(
    new T.PlaneGeometry(columns, rows),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  panel.position.z = 0.013;
  panel.renderOrder = 1;
  return panel;
}

export function caseShadow() {
  const map = paint(768, 512, (ctx) => {
    ctx.fillStyle = '#412016';
    ctx.shadowColor = '#412016';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.roundRect(46, 32, 676, 448, 17);
    ctx.fill();
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(40, 26.67),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.34,
      map,
      depthWrite: false,
    }),
  );
  shadow.position.set(0.29, -0.31, -1.58);
  return shadow;
}

// Reflections of strip lights, a warm tabletop and a dark horizontal horizon.
export function chromeStudio() {
  const texture = paint(1024, 512, (ctx) => {
    const horizon = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [position, color] of [
      [0, '#d6e4ff'],
      [0.27, '#5c6273'],
      [0.44, '#222436'],
      [0.51, '#0c0d15'],
      [0.54, '#454859'],
      [0.68, '#9fa9bb'],
      [1, '#ffebcf'],
    ] as const)
      horizon.addColorStop(position, color);
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 256) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 16, 57, 125, 128);
      ctx.fillRect(x + 151, 57, 20, 128);
      ctx.fillStyle = '#b6cbde';
      ctx.fillRect(x + 206, 138, 30, 115);
    }
  });
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}
