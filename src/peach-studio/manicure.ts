import * as T from 'three';
import { dot, random, surface } from './art';
import { nailWidth, type Point } from './design';

export type Finish = 'gel' | 'liner' | 'french' | 'pearl';

// Both surfaces use the same projected coordinates as the player's artwork.
function curvedSurface(finger: boolean) {
  const geo = new T.PlaneGeometry(2, 2, 64, 128);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i),
      v = position.getY(i);
    const y = finger
      ? 80 + ((1 - v) / 2) ** 1.5 * 2360
      : 600 - 416 * Math.sin((v * Math.PI) / 2);
    const width = finger
      ? (280 + Math.min(48, y * 0.038)) *
        Math.sqrt(1 - Math.max(0, (400 - y) / 320) ** 2)
      : nailWidth(y);
    const x = u * width;
    const z = finger
      ? -145 +
        137 *
          Math.sqrt(
            Math.max(
              0,
              1 -
                (x / (280 + Math.min(48, y * 0.038))) ** 2 -
                Math.max(0, (400 - y) / 320) ** 2,
            ),
          )
      : 4 + (1 - u * u) * 54 * (width / 230) ** 2 - 8 * (x / 230) ** 8;
    position.setXYZ(i, x, 600 - y, z);
    uv.setXY(i, 0.5 + x / (finger ? 680 : 600), 1 - y / (finger ? 2440 : 1200));
  }
  geo.computeVertexNormals();
  return geo;
}

function skinMap() {
  const c = surface(680, 2440);
  const skin = c.createLinearGradient(0, 0, 680, 0);
  ['#aa6451', '#e5a58e', '#f6bfa6', '#e7a58c', '#a75d4f'].forEach((s, i) =>
    skin.addColorStop(i / 4, s),
  );
  c.fillStyle = skin;
  c.fillRect(0, 0, 680, 2440);
  c.beginPath();
  for (let y = 184; y <= 1016; y += 2) c.lineTo(340 + nailWidth(y), y);
  for (let y = 1016; y >= 184; y -= 2) c.lineTo(340 - nailWidth(y), y);
  c.closePath();
  c.shadowBlur = 34;
  c.shadowColor = '#842e2a';
  c.shadowOffsetY = 10;
  c.fillStyle = '#b66d60';
  c.fill();
  c.shadowBlur = c.shadowOffsetY = 0;
  c.lineWidth = 12;
  c.strokeStyle = '#ffc5adbb';
  c.stroke();
  c.lineWidth = 5;
  c.strokeStyle = '#934a4266';
  c.stroke();
  for (let i = 0; i < 38; i++) {
    const y = 1250 + random(180),
      dx = random(150);
    c.beginPath();
    c.moveTo(80 + dx, y);
    c.bezierCurveTo(290, y - 48, 400, y + 20, 600 - random(180), y - 30);
    c.strokeStyle = '#92493a18';
    c.lineWidth = random(4);
    c.stroke();
  }
  const pixels = c.getImageData(0, 0, 680, 2440);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = random(14) - 7;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += grain;
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(c.canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function manicure(stage: T.Group, map: T.Texture) {
  const finger = new T.Mesh(
    curvedSurface(true),
    new T.MeshStandardMaterial({
      map: skinMap(),
      roughness: 0.86,
      color: 0xd0cecd,
    }),
  );
  const lacquer = new T.Mesh(
    curvedSurface(false),
    new T.MeshPhysicalMaterial({
      map,
      roughness: 0.38,
      clearcoat: 0.76,
      clearcoatRoughness: 0.16,
      color: 0xdadada,
      specularIntensity: 0.25,
      envMapIntensity: 0.52,
    }),
  );
  const hand = new T.Group();
  lacquer.layers.set(1);
  hand.add(finger, lacquer);
  stage.add(hand);
  return hand;
}

export function naturalNail(c: CanvasRenderingContext2D) {
  const bed = c.createRadialGradient(280, 575, 40, 300, 620, 428);
  bed.addColorStop(0, '#eea8a4');
  bed.addColorStop(0.75, '#f4c4b8');
  bed.addColorStop(1, '#ffd6c5');
  c.fillStyle = bed;
  c.fillRect(0, 0, 600, 1200);
  c.fillStyle = '#fffae880';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(600, 0);
  c.lineTo(600, 440);
  c.quadraticCurveTo(300, 137, 0, 440);
  c.fill();
  c.fillStyle = '#fff3e966';
  c.beginPath();
  c.ellipse(300, 1033, 141, 93, 0, 0, 7);
  c.fill();
}

export function decorate(
  c: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  finish: Finish,
) {
  if (finish === 'pearl') {
    const { x, y } = to;
    c.save();
    c.shadowColor = '#4a192997';
    c.shadowBlur = 8;
    c.shadowOffsetY = 6;
    dot(c, x, y, 32, '#b67b40');
    c.restore();
    dot(c, x, y, 30, '#ffe9a6');
    const g = c.createRadialGradient(x - 11, y - 13, 1, x, y, 28);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.36, '#fff4e6');
    g.addColorStop(0.88, color);
    g.addColorStop(1, '#883e55');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, 27, 0, 7);
    c.fill();
  } else if (finish === 'french') {
    const depth = Math.min(540, Math.max(245, to.y));
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(600, 0);
    c.lineTo(600, depth + 175);
    c.quadraticCurveTo(300, depth - 175, 0, depth + 175);
    c.fill();
  } else {
    const width = finish === 'liner' ? 20 : 112;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
    dot(c, to.x, to.y, width / 2, color);
  }
}

export function sheen() {
  const c = surface(600, 1200);
  c.lineCap = 'round';
  for (const [x, y, h, width] of [
    [155, 358, 274, 23],
    [166, 292, 24, 18],
    [465, 627, 144, 7],
  ]) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - 15, y + h * 0.45, x - 8, y + h);
    c.shadowBlur = 24;
    c.shadowColor = '#ffffffda';
    c.lineWidth = width;
    c.strokeStyle = '#ffffff91';
    c.stroke();
  }
  return c.canvas;
}
