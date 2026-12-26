const expressions = {
  idle: 'M3 4h2v2H3zM8 4h2v2H8z',
  danger: 'M2 4h2V3h1v2H2zM8 3h1v1h2v1H8zM5 6h3v1H5z',
  attack: 'M2 3l3 1v2H3zM11 3L8 4v2h2z',
  win: 'M2 5l2-2 2 2v1L4 4 2 6zM7 5l2-2 2 2v1L9 4 7 6zM5 6h3v1H5z',
  loss: 'M2 3h1l2 2v1H4L2 4zM5 3v1L3 6H2V5l2-2zM8 3h1l2 2v1h-1L8 4zM11 3v1L9 6H8V5l2-2z',
};
export function faces() {
  const portraits = ['blue', 'pink'].map((side) => [
    ...document.querySelectorAll('.' + side + ' svg'),
  ]);
  const poses = [],
    until = [0, 0],
    sent = [0, 0];
  return (boards, outcome, dt) => {
    boards.forEach((b, i) => {
      until[i] = b.attacks > sent[i] ? 800 : Math.max(0, until[i] - dt);
      sent[i] = b.attacks;
      let pose = 'idle';
      if (until[i]) pose = 'attack';
      if (b.pending || b.grid[3].some(Boolean)) pose = 'danger';
      if (outcome !== null && outcome >= 0)
        pose = i === outcome ? 'win' : 'loss';
      if (pose === poses[i]) return;
      poses[i] = pose;
      for (const portrait of portraits[i]) {
        portrait.dataset.pose = pose;
        portrait.lastElementChild.setAttribute('d', expressions[pose]);
      }
    });
  };
}
