import type { Ontology } from '../core/ontology.ts';
import type { NativeData, Resolved } from './layer.ts';

export type TagSizeMode = 'visible' | 'cumulative' | 'expanded';
export type TagSizeBasis = 'tag' | 'link' | 'tag+link';

export const TAG_SIZE_MODES: readonly TagSizeMode[] = ['visible', 'cumulative', 'expanded'];
export const TAG_SIZE_BASES: readonly TagSizeBasis[] = ['tag', 'link', 'tag+link'];

export interface TagWeightInput {
  model: Ontology;
  base: NativeData;
  layered: NativeData;
  resolved: Resolved;
  expanded: ReadonlySet<string>;
  mode: TagSizeMode;
  basis: TagSizeBasis;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

function tagAdjacency(data: NativeData): Map<string, Set<string>> {
  const neighbors = new Map<string, Set<string>>();
  for (const [id, node] of Object.entries(data.nodes)) {
    if (node.type === 'tag') neighbors.set(id, new Set());
  }
  for (const [id, node] of Object.entries(data.nodes)) {
    const isTag = node.type === 'tag';
    for (const [target, active] of Object.entries(node.links)) {
      if (!active || target === id) continue;
      if (isTag) {
        if (!Object.hasOwn(data.nodes, target)) continue;
        neighbors.get(id)!.add(target);
        neighbors.get(target)?.add(id);
      } else {
        neighbors.get(target)?.add(id);
      }
    }
  }
  return neighbors;
}

function directNotesByTag(base: NativeData): Map<string, Set<string>> {
  const byTag = new Map<string, Set<string>>();
  for (const [id, node] of Object.entries(base.nodes)) {
    if (node.type === 'tag') byTag.set(id, new Set());
  }
  for (const [id, node] of Object.entries(base.nodes)) {
    const isTag = node.type === 'tag';
    for (const [target, active] of Object.entries(node.links)) {
      if (!active || target === id) continue;
      if (isTag) {
        const targetNode = base.nodes[target];
        if (targetNode && targetNode.type !== 'tag') byTag.get(id)!.add(target);
      } else {
        byTag.get(target)?.add(id);
      }
    }
  }
  return byTag;
}

function unionNoteCount(
  tags: readonly string[],
  idOf: ReadonlyMap<string, string>,
  directNotes: ReadonlyMap<string, Set<string>>,
): number {
  const seen = new Set<string>();
  for (const tag of tags) {
    const id = idOf.get(tag);
    if (!id) continue;
    for (const note of directNotes.get(id) ?? EMPTY_SET) seen.add(note);
  }
  return seen.size;
}

/**
 * Compute per-tag weights for all visible tag nodes in `layered.nodes`
 * under the selected `mode` and `basis`. Non-tag (note) nodes are omitted.
 */
export function computeTagWeights(input: TagWeightInput): Map<string, number> {
  const { model, base, layered, resolved, expanded, mode, basis } = input;
  const layeredAdj = tagAdjacency(layered);
  const directNotes = mode === 'visible' || basis === 'tag' ? undefined : directNotesByTag(base);
  const weights = new Map<string, number>();

  for (const [id, node] of Object.entries(layered.nodes)) {
    if (node.type !== 'tag') continue;

    const neighbors = layeredAdj.get(id) ?? EMPTY_SET;
    const visibleTagNeighbors: string[] = [];
    let visibleNotes = 0;
    for (const neighbor of neighbors) {
      if (layered.nodes[neighbor]?.type === 'tag') visibleTagNeighbors.push(neighbor);
      else visibleNotes++;
    }

    let tagCount: number;
    let linkCount: number;

    if (mode === 'visible') {
      tagCount = visibleTagNeighbors.length;
      linkCount = visibleNotes;
    } else {
      const tag = resolved.tagOf.get(id);
      if (!tag) {
        tagCount = visibleTagNeighbors.length;
        linkCount = directNotes?.get(id)?.size ?? 0;
      } else {
        const childrenInRange = (model.children.get(tag) ?? []).filter(child => resolved.range.has(child));
        const visibleChildIds = new Set(
          childrenInRange.filter(child => resolved.visible.has(child)).map(child => resolved.idOf.get(child)!),
        );
        const directTagEdges = visibleTagNeighbors.filter(neighbor => !visibleChildIds.has(neighbor)).length;
        const useSubtree = mode === 'cumulative' || (expanded.has(tag) && childrenInRange.length > 0);

        if (useSubtree) {
          const descendantsInRange = [...model.descendants(tag)].filter(desc => resolved.range.has(desc));
          tagCount = directTagEdges + descendantsInRange.length;
          linkCount = directNotes ? unionNoteCount([tag, ...descendantsInRange], resolved.idOf, directNotes) : 0;
        } else {
          tagCount = directTagEdges;
          linkCount = directNotes?.get(id)?.size ?? 0;
        }
      }
    }

    const weight = basis === 'tag' ? tagCount : basis === 'link' ? linkCount : tagCount + linkCount;
    weights.set(id, weight);
  }

  return weights;
}

/** Whether `(mode, basis)` matches the legacy visible-degree behavior. */
export function isDefaultTagSizing(mode: TagSizeMode, basis: TagSizeBasis): boolean {
  return mode === 'visible' && basis === 'tag+link';
}
