const controls = [
  { KeyA: 'left', KeyW: 'spin', KeyD: 'right', KeyS: 'down', Space: 'drop' },
  {
    ArrowLeft: 'left',
    ArrowUp: 'spin',
    ArrowRight: 'right',
    ArrowDown: 'down',
    Enter: 'drop',
  },
];
const labels = { left: '←', spin: '↻', right: '→', down: '↓', drop: '直落' };
export function controlsFor(act, getMode) {
  const held = new Map();
  function press(key, i, action) {
    act(i, action);
    if (['left', 'right', 'down'].includes(action))
      held.set(key, { i, action, wait: 145 });
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !getMode()) return;
    controls.forEach((map, i) => {
      if (!map[e.code]) return;
      e.preventDefault();
      if (!e.repeat) press(e.code, getMode() === 1 ? 0 : i, map[e.code]);
    });
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  return {
    reset: () => held.clear(),
    tick(dt) {
      for (const item of held.values()) {
        item.wait -= dt;
        while (item.wait <= 0) {
          act(item.i, item.action);
          item.wait += item.action === 'down' ? 42 : 75;
        }
      }
    },
    touch(nav, { dropOnClick = false } = {}) {
      for (const [action, label] of Object.entries(labels)) {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.action = action;
        button.setAttribute(
          'aria-label',
          {
            left: '左移',
            right: '右移',
            spin: '順時針旋轉',
            down: '下移',
            drop: '直落',
          }[action],
        );
        button.style.touchAction = 'none';
        // Puzzle results replace the pad. Wait for release so the synthetic
        // touch click cannot land on the newly revealed retry/next buttons.
        if (dropOnClick && action === 'drop') {
          button.onclick = () => act(0, action);
          nav.append(button);
          continue;
        }
        button.onpointerdown = (e) => {
          button.setPointerCapture(e.pointerId);
          press(e.pointerId, 0, action);
        };
        button.onlostpointercapture =
          button.onpointercancel =
          button.onpointerup =
            (e) => held.delete(e.pointerId);
        button.onclick = (e) => {
          if (e.detail === 0) act(0, action);
        };
        nav.append(button);
      }
    },
  };
}
