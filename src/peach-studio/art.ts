export const random = (n: number) => Math.random() * n;
export const pick = <T>(a: T[]) => a[Math.floor(random(a.length))];
export const palettes = [
  ['#ffd2cb', '#f55972', '#ffad69', '#ad314d', '#fff4dd'],
  ['#b5dac6', '#739b49', '#ffca45', '#356457', '#fff8df'],
  ['#cbc2fa', '#8c6cce', '#ff9fbe', '#543478', '#fff5fa'],
  ['#addbea', '#407fc5', '#ff9772', '#184875', '#fffad8'],
  ['#ffd9a2', '#dc7944', '#ffbd43', '#984031', '#fff9ed'],
];
export function surface(w: number, h: number, readback = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d', { willReadFrequently: readback })!;
}
type Brush = CanvasRenderingContext2D;
export function dot(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function sticker(
  c: Brush,
  x: number,
  y: number,
  r: number,
  angle: number,
  kind: number,
  p: string[],
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 100, r / 100);
  const b = surface(300, 300);
  b.translate(150, 150);
  const [, pink, gold, dark, cream] = p;
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    rot = 0,
  ) {
    b.fillStyle = color;
    b.beginPath();
    b.ellipse(x, y, w, h, rot, 0, 7);
    b.fill();
  }
  function face() {
    for (const s of [-1, 1]) {
      dot(b, 25 * s, 4, 6, dark);
      oval(40 * s, 20, 11, 6, '#ff9292');
    }
    b.strokeStyle = dark;
    b.lineWidth = 4;
    b.beginPath();
    b.arc(0, 12, 10, 0, Math.PI);
    b.stroke();
  }
  switch (kind) {
    case 0:
    case 1:
      for (const s of [-1, 1]) {
        oval(s * 46, -55, 27, kind ? 60 : 28, kind ? cream : gold, s * 0.24);
        oval(s * 46, -55, 14, kind ? 41 : 16, '#ffabb0', s * 0.24);
      }
      oval(0, 4, 82, 70, kind ? cream : gold);
      face();
      break;
    case 2:
      for (let i = 0; i < 7; i++) {
        b.rotate((2 * Math.PI) / 7);
        oval(0, 55, 30, 46, cream);
      }
      dot(b, 0, 0, 48, gold);
      face();
      break;
    case 3:
      b.fillStyle = pink;
      b.fill(
        new Path2D('M0 89 C-180 -21 -49 -125 0 -52 C49 -125 180 -21 0 89'),
      );
      oval(-49, -39, 9, 18, '#fff9', 0.6);
      face();
      break;
    case 4:
      b.strokeStyle = dark;
      b.lineWidth = 8;
      b.beginPath();
      b.moveTo(-52, 33);
      b.lineTo(8, -82);
      b.lineTo(52, 32);
      b.stroke();
      oval(37, -68, 40, 16, '#77ad68', 0.4);
      for (const s of [-1, 1]) {
        dot(b, s * 48, 38, 44, pink);
        dot(b, s * 48 - 12, 22, 10, cream);
      }
      break;
    case 5:
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5,
          l = i % 2 ? 58 : 104;
        b.lineTo(Math.sin(a) * l, -Math.cos(a) * l);
      }
      b.fillStyle = gold;
      b.fill();
      face();
      break;
    case 6:
      for (const s of [-1, 1]) {
        oval(50 * s, -15, 52, 38, pink, -s * 0.35);
        oval(33 * s, 38, 16, 53, pink, -s * 0.55);
        oval(54 * s, -14, 28, 11, dark, -s * 0.35);
      }
      dot(b, 0, 0, 23, gold);
      break;
    default:
      oval(0, 32, 70, 48, cream);
      dot(b, -52, 16, 40, cream);
      dot(b, 7, -10, 58, cream);
      dot(b, 58, 23, 35, cream);
      face();
  }
  b.globalCompositeOperation = 'source-in';
  b.fillStyle = 'white';
  const border = surface(300, 300);
  border.drawImage(b.canvas, 0, 0);
  border.globalCompositeOperation = 'source-in';
  border.fillStyle = 'white';
  border.fillRect(0, 0, 300, 300);
  c.shadowColor = '#46241b50';
  c.shadowBlur = 9;
  c.shadowOffsetY = 7;
  c.drawImage(border.canvas, -150, -140);
  c.shadowColor = 'transparent';
  for (let i = 0; i < 20; i++)
    c.drawImage(
      border.canvas,
      -150 + 12 * Math.cos(i * 0.314),
      -150 + 12 * Math.sin(i * 0.314),
    );
  c.drawImage(b.canvas, -150, -150);
  c.restore();
}
