import { names, pattern, columns } from './art';
import {
  caption,
  limit,
  parseRequests,
  type Item,
  type Playlist,
} from './playlist';

export function setupEditor(
  list: Playlist,
  commit: (items: Item[], immediate: boolean) => void,
) {
  const editor = document.querySelector<HTMLDialogElement>('#editor')!;
  const request = document.querySelector('textarea')!;
  const get = (id: string) => document.getElementById(id)!;
  const error = get('error');
  const rows = get('requests');
  let draft: Item[] = [];
  function render() {
    error.textContent = '';
    get('count').textContent = draft.length + ' / ' + limit;
    rows.replaceChildren();
    get('empty').hidden = draft.length > 0;
    draft.forEach((item, i) => {
      const row = document.createElement('li');
      row.dataset.kind = typeof item === 'number' ? 'shape' : 'text';
      const label = document.createElement('span');
      label.textContent = caption(item);
      row.append(label);
      function action(symbol: string, title: string, offset: number) {
        const button = document.createElement('button');
        button.textContent = symbol;
        button.setAttribute('aria-label', title + '第 ' + (i + 1) + ' 項');
        button.disabled = i + offset < 0 || i + offset >= draft.length;
        button.onclick = () => {
          const [entry] = draft.splice(i, 1);
          if (offset) draft.splice(i + offset, 0, entry);
          render();
        };
        row.append(button);
      }
      action('↑', '上移', -1);
      action('↓', '下移', 1);
      action('×', '移除', 0);
      rows.append(row);
    });
  }
  function append(items: Item[]) {
    if (draft.length + items.length > limit) {
      error.textContent = '排播最多可放 ' + limit + ' 項';
      return;
    }
    draft.push(...items);
    render();
    rows.scrollTop = rows.scrollHeight;
  }
  function addText() {
    try {
      append(parseRequests(request.value, limit - draft.length));
      request.value = '';
      return true;
    } catch (e) {
      error.textContent = (e as Error).message;
      return false;
    }
  }
  get('add').onclick = () => {
    if (addText()) request.focus();
  };
  request.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      addText();
    }
  };
  names.forEach((name, index) => {
    const button = document.createElement('button');
    const dots = pattern(index, () => 0.5)
      .map(
        (id) =>
          `<circle cx="${id % columns}" cy="${Math.floor(id / columns)}" r=".45"/>`,
      )
      .join('');
    button.innerHTML = `<svg aria-hidden="true" viewBox="-1 -1 32 20" fill="currentColor">${dots}</svg>`;
    button.append(name);
    button.onclick = () => append([index]);
    get('motifs').append(button);
  });
  get('schedule').onclick = () => {
    draft = list.items.slice();
    request.value = '';
    render();
    get('stopList').hidden = !list.active;
    editor.showModal();
  };
  get('cancel').onclick = () => editor.close();
  get('stopList').onclick = () => {
    editor.close();
    commit([], true);
  };
  function apply(now: boolean) {
    if (request.value.trim() && !addText()) return;
    if (!draft.length) {
      error.textContent = '先加入文字或選一個圖案';
      return;
    }
    editor.close();
    commit(draft, now);
  }
  get('playNow').onclick = () => apply(true);
  get('playLater').onclick = () => apply(false);
}
