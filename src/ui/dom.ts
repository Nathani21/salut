/**
 * A tiny helper for building elements. Text always goes in through textContent (never
 * innerHTML), so French from the AI or from storage can't inject markup.
 */

type Child = Node | string | null | undefined | false;

interface Props {
  class?: string;
  text?: string;
  attrs?: Record<string, string>;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.class) node.className = props.class;
  if (props.text !== undefined) node.textContent = props.text;
  for (const [name, value] of Object.entries(props.attrs ?? {})) node.setAttribute(name, value);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/** True when the visitor asked for less motion. */
export function prefersReducedMotion(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Rebuild part of a page in the background without moving a keyboard user. If the focused button
 * or link was rebuilt, its replacement gets the focus; if it's gone, the page title does.
 */
export function keepFocus(page: HTMLElement, rebuild: () => void): void {
  const name = (node: Element) => node.getAttribute('aria-label') ?? node.getAttribute('href') ?? node.textContent;
  const focused = document.activeElement;
  rebuild();
  if (!focused || focused === document.body || focused.isConnected) return;
  const same = [...page.querySelectorAll<HTMLElement>('a, button')].find((node) => name(node) === name(focused));
  (same ?? page.querySelector<HTMLElement>('h1'))?.focus();
}
