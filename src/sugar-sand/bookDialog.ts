import { Book, grade, saveBook } from './book';
export function showBook(
  dialog: HTMLDialogElement,
  book: Book,
  name: string,
  select: (name: string) => void,
) {
  const names = book.names;
  const el = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;

  const shelf = el('#shelf');
  shelf.replaceChildren();
  const open = (n: string) => {
    dialog.close();
    select(n);
  };
  el('#progress').textContent =
    `已集 ${book.entries.size} / ${names.length} 字　·　上品 ${book.mastered} / ${names.length}`;
  for (const n of names) {
    const button = document.createElement('button');
    const entry = book.entries.get(n);
    if (entry?.image) {
      const img = new Image();
      img.src = entry.image;
      img.alt = n;
      button.append(img);
    } else {
      const glyph = document.createElement('b');
      glyph.textContent = n;
      button.append(glyph);
    }
    const text = document.createElement('span');
    text.textContent = entry ? `${grade(entry.score)} ${entry.score}` : '未集';
    button.classList.toggle('collected', !!entry);
    button.classList.toggle('mastered', !!entry && entry.score >= 95);
    button.setAttribute('aria-label', n + ' ' + text.textContent);
    button.append(text);
    button.onclick = () => open(n);
    shelf.append(button);
  }
  const target = book.suggest(name);
  const suggestion = el<HTMLButtonElement>('#suggestion');
  suggestion.textContent = `挑戰「${target}」`;
  suggestion.onclick = () => open(target);
  el('#goal').textContent =
    (!book.persistent ? '無法儲存，僅本次有效。' : '') +
    (names.every((n) => book.entries.get(n)?.score === 100)
      ? '十二字全滿分！存下這一套印譜吧。'
      : book.mastered === names.length
        ? '十二字全上品！挑一字再拚滿分。'
        : '完成一字即可收藏，95 分獲得上品印。');
  const exportBook = el<HTMLButtonElement>('#exportBook');
  exportBook.hidden = book.entries.size === 0;
  exportBook.onclick = async () => {
    exportBook.disabled = true;
    try {
      await saveBook(book);
    } finally {
      exportBook.disabled = false;
    }
  };
  el<HTMLButtonElement>('#closeBook').onclick = () => dialog.close();
  dialog.showModal();
}
