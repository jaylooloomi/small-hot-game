export function drawPair(
  canvas: HTMLCanvasElement,
  first: HTMLCanvasElement,
  second: HTMLCanvasElement,
) {
  const c = canvas.getContext('2d')!;
  const paper = c.createLinearGradient(0, 0, 1440, 1460);
  paper.addColorStop(0, '#f6daca');
  paper.addColorStop(1, '#ecc5ce');
  c.fillStyle = paper;
  c.fillRect(0, 0, 1440, 1460);
  c.textAlign = 'center';
  c.fillStyle = '#793444';
  c.font = 'italic bold 46px Georgia,serif';
  c.fillText('Peach Studio', 720, 70);
  c.font = 'bold 80px system-ui,sans-serif';
  c.fillText('你喜歡哪一款？', 720, 174);
  for (const [i, image] of [first, second].entries()) {
    const x = 42 + i * 692;
    c.fillStyle = '#fffbf7';
    c.beginPath();
    c.roundRect(x - 10, 216, 676, 1198, 38);
    c.fill();
    c.save();
    c.beginPath();
    c.roundRect(x, 226, 656, 1084, 30);
    c.clip();
    c.drawImage(image, x, 226);
    c.restore();
    c.font = 'bold 74px Georgia,serif';
    c.fillStyle = '#793444';
    c.fillText(i ? 'B' : 'A', x + 328, 1388);
  }
}
