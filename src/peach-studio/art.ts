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
  function shape(path: string, color: string) {
    b.fillStyle = color;
    b.fill(new Path2D(path));
  }
  function line(path: string, color: string, width = 7) {
    b.lineCap = 'round';
    b.lineWidth = width;
    b.strokeStyle = color;
    b.stroke(new Path2D(path));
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
    case 8:
      shape(
        'M40 20 Q80 42 77 -20 Q46 -35 64 -75 Q85 -72 92 -48 Q103 -71 123 -60 Q127 -27 96 -20 Q95 73 0 72',
        pink,
      );
      oval(-15, 0, 78, 70, pink);
      shape('M-89 23 Q-20 53 52 26 Q33 80 -19 70 Q-69 68 -89 23', cream);
      oval(18, 34, 28, 13, dark, 0.56);
      dot(b, -55, 0, 7, dark);
      oval(-64, 16, 11, 5, '#ffa2ac');
      line('M-15 -80 Q-20 -111 -44 -99 M-7 -80 Q3 -111 18 -105', '#61c4cf', 10);
      break;
    case 9:
      for (let i = -2; i <= 2; i++) {
        line(`M${i * 27} 20 q-24 28 0 60`, i % 2 ? gold : pink, 16);
      }
      shape(
        'M-87 17 C-84 -127 84 -127 87 17 Q69 54 44 24 Q24 55 0 24 Q-24 55 -44 24 Q-69 54 -87 17',
        pink,
      );
      oval(-40, -49, 19, 8, cream, -0.55);
      face();
      break;
    case 10:
      for (let i = -3; i <= 3; i++) {
        b.save();
        b.translate(0, 62);
        b.rotate(i * 0.36);
        oval(0, -75, 28, 77, i % 2 ? gold : pink);
        oval(0, -102, 6, 33, '#fff6');
        b.restore();
      }
      dot(b, 0, 38, 35, cream);
      dot(b, -10, 28, 10, 'white');
      break;
    case 11:
      shape('M32 0 Q118 -110 97 0 Q118 110 32 0', gold);
      oval(-12, 0, 81, 62, pink);
      line('M-15 -54 Q-51 0 -15 54 M24 -45 Q-6 0 24 45', cream, 15);
      dot(b, -63, -6, 7, dark);
      oval(-62, 12, 11, 5, '#ff9399');
      break;
    case 12:
      for (const s of [-1, 1]) {
        oval(s * 69, 28, 47, 19, gold, s * 0.8);
        oval(s * 53, -42, 32, 17, gold, -s * 0.48);
      }
      oval(0, -66, 34, 36, gold);
      oval(0, 3, 70, 78, '#468c78');
      for (let i = 0; i < 6; i++) {
        b.rotate(Math.PI / 3);
        oval(0, 49, 17, 14, '#93d29b');
      }
      dot(b, 0, 0, 29, '#93d29b');
      dot(b, -14, -76, 4, dark);
      dot(b, 14, -76, 4, dark);
      break;
    case 13:
      for (const s of [-1, 1]) {
        line(
          `M${s * 50} 17 l${s * 36} -44 M${s * 45} 25 l${s * 45} 31 M${s * 38} 37 l${s * 19} 40`,
          pink,
          13,
        );
        dot(b, s * 83, -39, 28, pink);
        oval(s * 66, -61, 12, 25, pink, -s * 0.5);
      }
      oval(0, 12, 72, 52, pink);
      face();
      break;
    case 14:
      oval(0, 0, 98, 98, cream);
      for (let i = 0; i < 8; i++) {
        b.rotate(Math.PI / 4);
        oval(0, 74, 23, 29, i % 2 ? cream : pink);
      }
      dot(b, 0, 0, 49, dark);
      dot(b, 0, 0, 39, '#8ae2e4');
      oval(-11, -16, 19, 6, '#fff9', -0.45);
      break;
    case 15:
      shape('M-90 20 H93 L51 75 H-55Z', pink);
      line('M-5 20 V-95', dark);
      shape('M-16 -88 V8 H-88Z', gold);
      shape('M7 -68 V8 H65Z', cream);
      for (const i of [-1, 0, 1]) dot(b, 34 * i, 44, 10, cream);
      break;
    case 16:
      shape('M-60 -2 L0 110 L60 -2', gold);
      line('M-34 29 L25 56 M-19 62 L36 27', dark, 5);
      dot(b, 0, -32, 69, pink);
      for (let i = -2; i <= 2; i++) dot(b, i * 30, 17, 20, pink);
      oval(-30, -68, 19, 9, cream, -0.6);
      face();
      break;
    case 17:
      dot(b, 0, 0, 93, '#cd7742');
      dot(b, 0, -6, 89, pink);
      for (let i = 0; i < 13; i++) {
        b.rotate((Math.PI * 2) / 13);
        oval(0, 62, 12, 5, [gold, cream, dark][i % 3], i);
      }
      dot(b, 0, 0, 36, '#a45333');
      b.clearRect(-18, -18, 36, 36);
      b.globalCompositeOperation = 'destination-out';
      dot(b, 0, 0, 28, cream);
      b.globalCompositeOperation = 'source-over';
      break;
    case 18:
      shape('M-72 -12 H72 L52 87 H-52Z', pink);
      for (const i of [-1, 0, 1]) line(`M${i * 31} 7 L${i * 24} 73`, dark);
      oval(0, -16, 86, 32, cream);
      oval(0, -47, 59, 27, cream);
      dot(b, 0, -80, 22, '#e94955');
      break;
    case 19:
      oval(0, 20, 89, 50, pink);
      oval(0, -1, 94, 27, cream);
      oval(0, -24, 89, 47, pink);
      line('M-78 -17 H78 M-78 17 H78', gold, 10);
      oval(-33, -50, 24, 7, '#fff9', -0.3);
      break;
    case 20:
      dot(b, 0, 0, 91, '#bf6835');
      dot(b, 0, -5, 88, '#f4b968');
      for (let i = 0; i < 9; i++) {
        b.rotate((Math.PI * 2) / 9);
        dot(b, 0, 62, 8 + (i % 3) * 3, '#803f31');
      }
      face();
      break;
    case 21:
      shape('M-73 -44 H73 L57 84 H-57Z', cream);
      line('M18 -23 L41 -102', pink, 17);
      line('M-78 -45 H78', dark, 14);
      for (const i of [-2, -1, 0, 1, 2])
        dot(b, i * 22, 60 - (i % 2) * 9, 10, dark);
      face();
      break;
    case 22:
      for (const s of [-1, 1]) {
        b.save();
        b.scale(s, 1);
        shape('M40 0 Q118 -98 105 0 Q118 98 40 0', gold);
        b.restore();
      }
      dot(b, 0, 0, 63, pink);
      oval(-21, -37, 21, 8, cream, -0.48);
      face();
      break;
    case 23:
      shape(
        'M-79 -42 C-86 0 -33 94 0 96 C33 94 86 0 79 -42 Q0 -92 -79 -42',
        '#ef5263',
      );
      for (let i = -2; i <= 2; i++) oval(i * 27, -21, 5, 9, cream);
      for (let i = -1; i <= 1; i++) oval(i * 26, 48, 5, 9, cream);
      for (let i = -1; i <= 1; i++)
        oval(i * 33, -68, 19, 38, '#6aa965', i * 1.13);
      face();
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
