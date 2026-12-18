import type { GraphHostAdapter, TooltipPlacement, UiIconName } from './adapter.ts';

export interface ElementOptions {
  cls?: string | readonly string[];
  text?: string;
  attrs?: Readonly<Record<string, string>>;
}

/** Create a DOM element using the parent's `ownerDocument` (safe in Obsidian popout windows and iframes). */
export function createEl<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  options?: ElementOptions,
): HTMLElementTagNameMap[K] {
  const doc = parent.ownerDocument;
  const node = doc.createElement(tag);
  if (options?.cls) {
    if (typeof options.cls === 'string') {
      for (const token of options.cls.split(/\s+/)) {
        if (token) node.classList.add(token);
      }
    } else {
      for (const token of options.cls) {
        if (token) node.classList.add(token);
      }
    }
  }
  if (options?.text !== undefined) {
    node.textContent = options.text;
  }
  if (options?.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      node.setAttribute(key, value);
    }
  }
  parent.appendChild(node);
  return node;
}

/** Remove all child nodes safely without touching `innerHTML`. */
export function clearEl(node: HTMLElement): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/** Apply tooltip and accessible label using the host adapter when provided. */
export function applyTooltip(
  adapter: Pick<GraphHostAdapter, 'setTooltip'>,
  target: HTMLElement,
  text: string,
  placement: TooltipPlacement = 'right',
): void {
  target.setAttribute('aria-label', text);
  if (adapter.setTooltip) {
    adapter.setTooltip(target, text, placement);
  } else {
    target.title = text;
  }
}

/** Create an icon button wired through the host adapter for icons and tooltips. */
export function createIconButton(
  parent: HTMLElement,
  adapter: Pick<GraphHostAdapter, 'renderIcon' | 'setTooltip'>,
  icon: UiIconName,
  label: string,
  onClick: () => void,
  placement: TooltipPlacement = 'right',
): HTMLButtonElement {
  const button = createEl(parent, 'button', {
    cls: 'clickable-icon tag-ontology-icon',
    attrs: { type: 'button' },
  });
  adapter.renderIcon(button, icon);
  applyTooltip(adapter, button, label, placement);
  button.addEventListener('click', onClick);
  return button;
}
