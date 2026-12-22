import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_GRAPH_THEME, LIGHT_GRAPH_THEME, readDefaultGraphTheme } from '../src/adapter.ts';

test('readDefaultGraphTheme falls back cleanly without a browser window', () => {
  const result = readDefaultGraphTheme({} as Document);
  assert.deepEqual(result.colors, DEFAULT_GRAPH_THEME);
  assert.equal(result.font, 'sans-serif');
});

test('readDefaultGraphTheme uses light fallback for theme-light and resolves complex CSS colors via probe', () => {
  const bodyVars: Record<string, string> = {
    '--background-primary': 'hsl(0, 0%, calc(100% - 2%))',
    '--graph-text': 'oklch(0.2 0 0)',
  };
  const resolvedVars: Record<string, string> = {
    'var(--background-primary)': 'rgb(250, 250, 250)',
    'var(--graph-text)': 'color(srgb 0.13 0.13 0.13)',
  };
  let appendedProbe: { style: { display: string; color: string }; parentNode: unknown } | undefined;
  let removed = false;
  const body = {
    isConnected: true,
    classList: { contains: (cls: string) => cls === 'theme-light' },
    appendChild(node: { style: { display: string; color: string }; parentNode: unknown }) {
      appendedProbe = node;
      node.parentNode = body;
      return node;
    },
    removeChild(node: { parentNode: unknown }) {
      removed = true;
      node.parentNode = null;
      return node;
    },
  };
  const disconnectedContainer = { isConnected: false } as unknown as HTMLElement;
  const doc = {
    body,
    createElement() {
      return { style: { display: '', color: '' }, parentNode: null };
    },
    defaultView: {
      getComputedStyle(target: unknown) {
        if (appendedProbe && target === appendedProbe) {
          return { color: resolvedVars[appendedProbe.style.color] ?? '' };
        }
        if (target === body) {
          return {
            fontFamily: 'Inter, sans-serif',
            getPropertyValue: (name: string) => bodyVars[name] ?? '',
          };
        }
        return { fontFamily: '', getPropertyValue: () => '' };
      },
    },
  } as unknown as Document;

  const result = readDefaultGraphTheme(doc, disconnectedContainer);
  assert.equal(result.colors.background, '#fafafa');
  assert.equal(result.colors.text, '#212121');
  assert.equal(result.colors.line, LIGHT_GRAPH_THEME.line);
  assert.equal(result.font, 'Inter, sans-serif');
  assert.equal(removed, true, 'temporary probe element is cleaned up');
});
