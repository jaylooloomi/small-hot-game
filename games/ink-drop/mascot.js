const labels = {
  idle: '待命',
  attack: '進攻',
  counter: '反擊',
  block: '守住',
  danger: '警戒',
  win: '勝利',
  loss: '落敗',
  clear: '消行',
  draw: '平手',
};

const eyes = {
  idle: 'M18 22v5m16-5v5',
  attack: 'M15 21l7 3m15-3-7 3M20 25v2m12-2v2',
  counter: 'M15 21l7 3m15-3-7 3M20 25v2m12-2v2M24 29h4',
  block: 'M16 24h6m8 0h6',
  danger: 'M15 22l6-3m10 0 6 3M19 25v2m14-2v2M24 30q2-4 4 0',
  win: 'M15 25l4-4 4 4m6 0 4-4 4 4M23 28q3 5 6 0',
  loss: 'M16 21l6 6m-6 0 6-6m8 0 6 6m-6 0 6-6',
  clear: 'M16 24l4-3 3 3m10-2v5',
  draw: 'M16 23h5m10 0h5m-12 5h4',
};

// A winged courier and a cat pilot. Keep the visor readable at HUD size.
export function portrait(i) {
  const shell = i
    ? '<path d="M6 23 7 2 20 10H32L45 2 46 23Z"/><path fill="#9a295e" d="M10 7 17 12 10 16ZM42 7 35 12 42 16Z"/>'
    : '<path d="M23 11V5h6v6M9 18 0 13 3 26 11 31M43 18 52 13 49 26 41 31"/><circle cx="26" cy="5" r="5" fill="#ffcf54"/>';
  return `<svg class="pilot" viewBox="0 0 52 40" role="img" aria-label="待命">
 ${shell}
 <rect x="6" y="9" width="40" height="30" rx="${i ? 15 : 10}"/>
 <path d="M9 27Q26 40 43 27V32Q26 45 9 32Z" fill="#050c38" opacity=".32"/>
 <path d="M16 13H30" stroke="white" stroke-width="3" stroke-linecap="round" opacity=".7"/>
 <rect x="10" y="16" width="32" height="17" rx="8" fill="#090c20"/>
 ${i ? '<path d="M12 27h5v2h-5zm23 0h5v2h-5z" fill="#ff699e"/>' : ''}
 <path class="eyes" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.4" d="${eyes.idle}"/>
 <g class="badge" stroke="#090c20" stroke-width="2" stroke-linejoin="round">
 <path class="shield" fill="#5affcd" d="M42 21 51 24V30Q51 36 42 40Q33 36 33 30V24Z"/>
 <path class="bolt" fill="#ffde56" d="M43 17H51L45 26H52L38 40 41 31H34Z"/>
 </g></svg>`;
}
export function poseFor(board, side, outcome, impacts) {
  if (outcome !== null)
    return outcome < 0 ? 'draw' : outcome === side ? 'win' : 'loss';
  const hit = impacts.findLast((p) => p.side === side && p.event.lines)?.event;
  if (hit?.blocked) return hit.sent ? 'counter' : 'block';
  if (hit?.sent) return 'attack';
  if (board.pending || board.grid.slice(0, 4).some((row) => row.some(Boolean)))
    return 'danger';
  return hit ? 'clear' : 'idle';
}
export function faces() {
  const portraits = ['blue', 'pink'].map((side) => [
    ...document.querySelectorAll('.' + side + ' .pilot'),
  ]);
  const captions = document.querySelectorAll('.record .reaction');
  const calls = document.querySelectorAll('.stats .callout');
  const poses = [];
  return (boards, outcome, impacts) => {
    boards.forEach((b, i) => {
      const pose = poseFor(b, i, outcome, impacts);
      if (poses[i] === pose) return;
      poses[i] = pose;
      calls[i].textContent = captions[i].textContent =
        pose === 'idle' ? '' : labels[pose];
      for (const el of portraits[i]) {
        el.dataset.pose = pose;
        el.setAttribute('aria-label', labels[pose]);
        el.querySelector('.eyes').setAttribute('d', eyes[pose]);
      }
    });
  };
}
