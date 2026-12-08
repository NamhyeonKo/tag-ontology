// Which note a link target names, by Obsidian's rules as far as docs/cli.md (Links) says.
import { posix } from 'node:path';

function normalizeVaultPath(path: string): string | null {
  const normalized = posix.normalize(path);
  return normalized === '.' || normalized === '..' || normalized.startsWith('../') || normalized.startsWith('/')
    ? null
    : normalized;
}

// Code-unit order, so ties never depend on the host locale.
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// ponytail: resolveLink scans paths (O(n)) per call; add a basename-index overload if noteCount * linkCount gets slow.
export function resolveLink(paths: readonly string[], from: string, target: string): string | null {
  if (!target) return null;
  const candidates = /\.md$/i.test(target) ? [target] : [target, `${target}.md`];
  const relativeOnly = target.startsWith('./') || target.startsWith('../');
  const fromDir = posix.dirname(from);
  const pathSet = new Set(paths);

  const tryExact = (candidate: string | null) => (candidate !== null && pathSet.has(candidate) ? candidate : null);
  const folderRelative = (candidate: string) =>
    candidate.startsWith('/') ? null : normalizeVaultPath(posix.join(fromDir, candidate));

  if (relativeOnly) {
    for (const candidate of candidates) {
      const hit = tryExact(folderRelative(candidate));
      if (hit !== null) return hit;
    }
    return null;
  }

  for (const candidate of candidates) {
    const hit = tryExact(normalizeVaultPath(candidate));
    if (hit !== null) return hit;
  }
  for (const candidate of candidates) {
    const hit = tryExact(folderRelative(candidate));
    if (hit !== null) return hit;
  }

  const needle = (/\.md$/i.test(target) ? target : `${target}.md`).toLowerCase();
  let best: string | null = null;
  for (const path of paths) {
    const lower = path.toLowerCase();
    if (lower !== needle && !lower.endsWith(`/${needle}`)) continue;
    if (best === null || path.length < best.length || (path.length === best.length && compare(path, best) < 0)) {
      best = path;
    }
  }
  return best;
}
