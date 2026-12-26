export function createHud(palette) {
  const all = (s) => [...document.querySelectorAll(s)];
  const wells = all('.well'),
    warnings = all('.warning'),
    messages = all('.message'),
    previews = all('.preview div');
  const lead = document.querySelector('#lead'),
    clock = document.querySelector('#time'),
    wins = document.querySelector('#wins');
  const last = [],
    remaining = [];
  function announce(i, text) {
    const el = messages[i];
    el.textContent = text;
    remaining[i] = 1100;
    el.getAnimations().forEach((animation) => {
      animation.currentTime = 0;
      animation.play();
    });
  }
  function render(boards, left, dt) {
    const seconds = Math.ceil(left / 1000);
    const time =
      seconds === 60 ? '1:00' : '0:' + String(seconds).padStart(2, '0');
    if (clock.textContent !== time) clock.textContent = time;
    clock.classList.toggle('urgent', seconds <= 10);
    const diff = boards[0].score - boards[1].score;
    const label = diff
      ? (diff > 0 ? '◀ +' : '+') + Math.abs(diff) + (diff < 0 ? ' ▶' : '')
      : '平手';
    if (lead.textContent !== label) {
      lead.textContent = label;
      lead.className = diff > 0 ? 'blue' : diff < 0 ? 'pink' : '';
    }
    boards.forEach((b, i) => {
      if ((remaining[i] -= dt) <= 0 && messages[i].textContent)
        messages[i].textContent = '';
      const danger = b.grid.slice(0, 4).some((row) => row.some(Boolean));
      wells[i].classList.toggle('danger', danger);
      const warning = b.pending
        ? '⚠ 來襲 +' + b.pending + ' 行'
        : danger
          ? '⚠ 即將堆頂'
          : '';
      if (warnings[i].textContent !== warning)
        warnings[i].textContent = warning;
      if (last[i] === b.next) return;
      last[i] = b.next;
      const box = previews[i];
      box.style.gridTemplateColumns = 'repeat(' + b.next[0].length + ',1fr)';
      box.innerHTML = b.next
        .flat()
        .map((v) =>
          v
            ? '<i style="background:#' +
              palette[v].toString(16).padStart(6, '0') +
              '"></i>'
            : '<span></span>',
        )
        .join('');
    });
  }
  return {
    announce,
    render,
    reset() {
      last.length = 0;
      messages.forEach((el) => (el.textContent = ''));
    },
    score(tally) {
      wins.innerHTML =
        '<span class="blue">' +
        tally[0] +
        '</span> : <span class="pink">' +
        tally[1] +
        '</span>';
    },
  };
}
