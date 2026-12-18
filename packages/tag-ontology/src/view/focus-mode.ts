import type { Ontology } from '../core/ontology.ts';
import type { NativeData, Resolved } from './layer.ts';

export { linkTone as focusLinkTone } from './layer.ts';

export type FocusMode = 'off' | 'neighbors' | 'direct+notes' | 'branch' | 'branch+direct-notes' | 'branch+notes';

export const FOCUS_MODES: readonly FocusMode[] = [
  'off',
  'neighbors',
  'direct+notes',
  'branch',
  'branch+direct-notes',
  'branch+notes',
];

export interface LegacyFocusFlags {
  focus: boolean;
  focusDescendants: boolean;
  focusNotes: boolean;
}

export interface FocusIdsInput {
  model: Ontology;
  base?: NativeData | undefined;
  layered: NativeData;
  resolved: Resolved;
  tag: string;
  mode: FocusMode;
}

/** Convert legacy 3-boolean Focus flags to a unified `FocusMode`. */
export function focusModeFromLegacy(flags: LegacyFocusFlags): FocusMode {
  if (!flags.focus) return 'off';
  if (flags.focusNotes) return flags.focusDescendants ? 'branch+notes' : 'direct+notes';
  return flags.focusDescendants ? 'branch' : 'neighbors';
}

/** Expand a `FocusMode` back to the legacy 3-boolean flags for backwards compatibility. */
export function focusFlagsFromMode(mode: FocusMode): LegacyFocusFlags {
  return {
    focus: mode !== 'off',
    focusDescendants: mode === 'branch' || mode === 'branch+direct-notes' || mode === 'branch+notes',
    focusNotes: mode === 'direct+notes' || mode === 'branch+direct-notes' || mode === 'branch+notes',
  };
}

/**
 * Compute the set of visible node IDs kept bright by Focus for `tag` under `mode`.
 * Returns `undefined` when Focus is off or `tag` is not currently visible.
 */
export function focusIdsForMode(input: FocusIdsInput): Set<string> | undefined {
  const { model, base, layered, resolved, tag, mode } = input;
  if (mode === 'off' || !resolved.visible.has(tag)) return undefined;

  const visibleIds = (tags: Iterable<string>): string[] => {
    const out: string[] = [];
    for (const item of tags) {
      if (!resolved.visible.has(item)) continue;
      const id = resolved.idOf.get(item);
      if (id) out.push(id);
    }
    return out;
  };

  const includeDescendants = mode === 'branch' || mode === 'branch+direct-notes' || mode === 'branch+notes';
  const branch = new Set(visibleIds(includeDescendants ? [tag, ...model.descendants(tag)] : [tag]));
  const neighbors = [
    ...(model.entries.get(tag)?.broader ?? []),
    ...(model.children.get(tag) ?? []),
    ...model.related(tag),
  ];
  const ids = new Set([...branch, ...visibleIds(neighbors)]);

  if (mode === 'direct+notes' || mode === 'branch+direct-notes') {
    const tagId = resolved.idOf.get(tag);
    if (tagId) {
      const sourceData = base ?? layered;
      const tagLinks = sourceData.nodes[tagId]?.links;
      for (const [id, node] of Object.entries(layered.nodes)) {
        if (node.type === 'tag') continue;
        if (sourceData.nodes[id]?.links[tagId] || tagLinks?.[id]) ids.add(id);
      }
    }
  } else if (mode === 'branch+notes') {
    for (const [id, node] of Object.entries(layered.nodes)) {
      if (node.type !== 'tag') {
        if (Object.entries(node.links).some(([target, active]) => active && branch.has(target))) ids.add(id);
      } else if (branch.has(id)) {
        for (const [target, active] of Object.entries(node.links)) {
          const targetNode = layered.nodes[target];
          if (active && targetNode && targetNode.type !== 'tag') ids.add(target);
        }
      }
    }
  }

  return ids;
}
