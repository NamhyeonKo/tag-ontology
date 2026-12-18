import type { Suggestion } from 'tag-ontology';
import { tPlural } from 'tag-ontology/view';
import { clearEl, createEl } from '../dom.ts';

/** Enter that commits an IME composition (e.g. Korean) is not a submit. */
export function isSubmitKey(event: Pick<KeyboardEvent, 'key' | 'isComposing'>): boolean {
  return event.key === 'Enter' && !event.isComposing;
}

/** The row ArrowDown/ArrowUp moves to, wrapping around; -1 with no rows. Other keys keep the row. */
export function nextIndex(index: number, count: number, key: string): number {
  if (count === 0) return -1;
  if (key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowUp') return index <= 0 ? count - 1 : index - 1;
  return index;
}

/**
 * Pure-DOM type-ahead popover under `input` (popout-safe via `ownerDocument`, zero `innerHTML`).
 * Used by VS Code / Web hosts when no host-native `attachSearchSuggest` is supplied.
 */
export function attachSuggest(
  input: HTMLInputElement,
  source: (query: string) => Suggestion[],
  choose: (tag: string) => void,
): () => void {
  const doc = input.ownerDocument;
  const anchor = doc.createElement('div');
  anchor.className = 'tag-ontology-suggest-anchor';
  input.replaceWith(anchor);
  anchor.appendChild(input);
  const list = createEl(anchor, 'ul', { cls: 'tag-ontology-suggest', attrs: { role: 'listbox' } });
  list.hidden = true;
  let items: Suggestion[] = [];
  let index = -1;

  const close = () => {
    list.hidden = true;
    clearEl(list);
    items = [];
    index = -1;
  };
  const pick = (tag: string) => {
    input.value = '';
    close();
    choose(tag);
  };
  const select = (next: number) => {
    index = next;
    Array.from(list.children).forEach((row, i) => {
      row.setAttribute('aria-selected', String(i === index));
    });
    const target = list.children[index];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'nearest' });
    }
  };

  const onInput = () => {
    close();
    items = source(input.value);
    for (const item of items) {
      const row = createEl(list, 'li', { attrs: { role: 'option', 'aria-selected': 'false' } });
      createEl(row, 'div', { cls: 'tag-ontology-suggestion-tag', text: item.tag });
      const detail =
        item.alias ?? (item.notes === undefined ? undefined : tPlural('sidebar.suggestionNotes', item.notes));
      if (detail) {
        createEl(row, 'div', { cls: 'tag-ontology-suggestion-alias', text: detail });
      }
      // mousedown, not click: keeps input focus so blur does not close the list first.
      row.addEventListener('mousedown', event => {
        event.preventDefault();
        pick(item.tag);
      });
    }
    list.hidden = items.length === 0;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (list.hidden) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      select(nextIndex(index, items.length, event.key));
    } else if (event.key === 'Escape') {
      close();
    } else if (isSubmitKey(event)) {
      const item = items[index];
      if (!item) {
        close();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      pick(item.tag);
    }
  };

  input.addEventListener('input', onInput);
  input.addEventListener('keydown', onKeyDown);
  input.addEventListener('blur', close);

  return () => {
    close();
    input.removeEventListener('input', onInput);
    input.removeEventListener('keydown', onKeyDown);
    input.removeEventListener('blur', close);
    list.remove();
  };
}
