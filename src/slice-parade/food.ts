import * as T from 'three';

export const menu = [
  ['甜橙', '#ff850a', '#ff9306', 'citrus'],
  ['綠奇異果', '#976031', '#92c524', 'kiwi'],
  ['紅心西瓜', '#21883d', '#fa3647', 'melon'],
  ['瑞士巧克力捲', '#572615', '#904522', 'roll'],
  ['黃檸檬', '#f9bb00', '#ffcf23', 'citrus'],
  ['櫛瓜', '#276638', '#e3f49b', 'veg'],
  ['義式臘腸', '#8c2416', '#bf3930', 'meat'],
  ['紅寶石葡萄柚', '#ffb23c', '#ff5644', 'citrus'],
  ['抹茶生乳捲', '#768638', '#a1bd46', 'roll'],
  ['黃金奇異果', '#996933', '#f6c536', 'kiwi'],
  ['萊姆', '#609815', '#bcdb35', 'citrus'],
  ['黃肉西瓜', '#17532c', '#ffbf1d', 'melon'],
  ['草莓奶油捲', '#d75955', '#ff9990', 'roll'],
  ['法國麵包', '#b15313', '#ffd58b', 'bread'],
];
const rand = Math.random,
  tau = 2 * Math.PI;
function surface([, skin, flesh, type]: string[], side: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.translate(256, 256);
  c.fillStyle = side ? skin : flesh;
  c.fillRect(-256, -256, 512, 512);
  function oval(color: string, x: number, y: number, w: number, h = w, a = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, tau);
    c.fill();
  }
  function ring(color: string, r: number, width: number) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  if (side) {
    if (type === 'melon' || type === 'veg') {
      for (let j = -240; j < 256; j += 40) {
        for (let x = -256; x < 256; x++)
          oval(
            '#d9f54836',
            x,
            j + 4 * Math.sin(x * 0.05 + j),
            2,
            3 + rand() * 6,
          );
      }
    }
    for (let i = 0; i < 9500; i++)
      oval(
        i % 2 ? '#fff7bc23' : '#3b140f22',
        rand() * 512 - 256,
        rand() * 512 - 256,
        rand() * 2,
      );
  } else {
    if (type === 'citrus') {
      ring('#fff1c8', 225, 32);
      for (let j = 0; j < 10; j++) {
        c.rotate(tau / 10);
        oval('#fff6db', 108, 0, 114, 4);
        for (let i = 0; i < 450; i++) {
          const a = 0.03 + rand() * 0.57,
            r = 24 + rand() * 178;
          oval(
            i % 3 ? '#fff9c940' : '#bb330f24',
            r * Math.cos(a),
            r * Math.sin(a),
            3 + rand() * 9,
            1.5,
            a,
          );
        }
      }
      oval('#fff6d8', 0, 0, 26);
    }
    if (type === 'kiwi' || type === 'veg') {
      for (let i = 0; i < 420; i++) {
        c.rotate(tau / 420);
        oval('#fff6b833', 124, 0, rand() * 104, 2);
        if (i % 7 === 0)
          oval(
            type === 'veg' ? '#fffad3' : '#302019',
            82 + rand() * 43,
            0,
            10,
            4,
          );
      }
      oval('#fff5bb', 0, 0, 67, 48);
    }
    if (type === 'melon') {
      ring('#ace577', 229, 39);
      ring('#fff8cb', 214, 21);
      for (let i = 0; i < 18; i++) {
        c.rotate(tau / 18);
        oval('#381815', 121 + rand() * 56, 0, 13, 6);
      }
    }
    if (type === 'roll') {
      c.beginPath();
      for (let a = 0; a < 16; a += 0.03)
        c.lineTo(13 * a * Math.cos(a), 13 * a * Math.sin(a));
      c.strokeStyle = '#fff1cd';
      c.lineWidth = 36;
      c.stroke();
      oval('#fff1cd', 0, 0, 44);
    }
    if (type === 'meat' || type === 'bread') {
      for (let i = 0; i < 500; i++)
        oval(
          type === 'bread' ? '#a3531966' : '#ffdec3cc',
          rand() * 512 - 256,
          rand() * 512 - 256,
          rand() * 12,
          rand() * 8,
          rand() * tau,
        );
    }
    ring(skin, 252, 23);
  }
  const pixels = c.getImageData(0, 0, 512, 512);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = (rand() - 0.5) * (side ? 42 : 30);
    for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.009,
    roughness: side ? 0.49 : 0.36,
  });
}
export const foods = menu.map((item) => {
  const face = surface(item, false);
  return [surface(item, true), face, face];
});
