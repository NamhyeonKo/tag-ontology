// Surgical Markdown tag rewriter shared by Obsidian, VS Code, and CLI/TOW tools.
// Rewrites frontmatter `tags` (preserving YAML comments/formatting via yaml.parseDocument) and body inline `#tag` spans
// identified by `findBodyTagSpans`, while leaving code blocks, math, links, HTML, BOM, and line endings untouched.
import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { findBodyTagSpans } from './body.ts';

export interface NoteTagRewriteResult {
  text: string;
  changed: boolean;
  frontmatterChanges: number;
  bodyChanges: number;
}

function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#/, '');
}

function rewriteFrontmatter(yamlSource: string, fromLower: string, toTag: string): { yaml: string; changes: number } {
  let doc;
  try {
    doc = parseDocument(yamlSource);
  } catch {
    return { yaml: yamlSource, changes: 0 };
  }
  if (doc.errors.length > 0 || !isMap(doc.contents)) {
    return { yaml: yamlSource, changes: 0 };
  }
  const pair = doc.contents.items.find(item => isScalar(item.key) && typeof item.key.value === 'string' && /^tags$/i.test(item.key.value));
  if (!pair) return { yaml: yamlSource, changes: 0 };

  const toLower = toTag.toLowerCase();
  let changes = 0;

  if (isScalar(pair.value) && typeof pair.value.value === 'string') {
    const raw = pair.value.value.trim();
    if (raw && !raw.includes(' ')) {
      const hadHash = raw.startsWith('#');
      const cleaned = hadHash ? raw.slice(1) : raw;
      if (cleaned.toLowerCase() === fromLower && cleaned !== toTag) {
        pair.value.value = (hadHash ? '#' : '') + toTag;
        changes = 1;
      }
    }
  } else if (isSeq(pair.value)) {
    const seq = pair.value;
    const caseOnly = fromLower === toLower;
    const hasTargetAlready = seq.items.some(item => {
      if (!isScalar(item) || typeof item.value !== 'string') return false;
      const cleaned = item.value.trim().replace(/^#/, '');
      return caseOnly ? cleaned === toTag : cleaned.toLowerCase() === toLower;
    });
    let replacedOnce = hasTargetAlready;
    for (let i = 0; i < seq.items.length; ) {
      const item = seq.items[i];
      if (!isScalar(item) || typeof item.value !== 'string') { i++; continue; }
      const raw = item.value.trim();
      if (!raw || raw.includes(' ')) { i++; continue; }
      const hadHash = raw.startsWith('#');
      const cleaned = hadHash ? raw.slice(1) : raw;
      if (cleaned.toLowerCase() !== fromLower || cleaned === toTag) { i++; continue; }
      if (replacedOnce) {
        seq.items.splice(i, 1);
      } else {
        item.value = (hadHash ? '#' : '') + toTag;
        replacedOnce = true;
        i++;
      }
      changes++;
    }
  }

  if (changes === 0) return { yaml: yamlSource, changes: 0 };
  const serialized = doc.toString({ lineWidth: 0, flowCollectionPadding: false });
  return { yaml: serialized.endsWith('\n') ? serialized.slice(0, -1) : serialized, changes };
}

function rewriteBody(body: string, fromLower: string, toTag: string): { body: string; changes: number } {
  const spans = findBodyTagSpans(body).filter(span => span.tag.toLowerCase() === fromLower && span.tag !== toTag);
  if (spans.length === 0) return { body, changes: 0 };
  let out = body;
  for (let i = spans.length - 1; i >= 0; i--) {
    const span = spans[i]!;
    out = out.slice(0, span.start) + '#' + toTag + out.slice(span.end);
  }
  return { body: out, changes: spans.length };
}

/** Rewrite all frontmatter and body occurrences of `from` to `to` in a single Markdown note. */
export function rewriteNoteTag(text: string, from: string, to: string): NoteTagRewriteResult {
  const fromTag = normalizeTag(from);
  const toTag = normalizeTag(to);
  if (!fromTag || !toTag || fromTag === toTag || /\s/.test(fromTag) || /\s/.test(toTag)) {
    return { text, changed: false, frontmatterChanges: 0, bodyChanges: 0 };
  }
  const fromLower = fromTag.toLowerCase();
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const bodyRaw = bom ? text.slice(1) : text;
  const crlf = bodyRaw.includes('\r\n');
  const note = bodyRaw.replace(/\r\n?/g, '\n');

  let fmPrefix = '';
  let body = note;
  let frontmatterChanges = 0;

  let end = note.startsWith('---\n') ? note.indexOf('---', 3) : -1;
  while (end !== -1 && note[end - 1] !== '\n') end = note.indexOf('---', end + 3);
  if (end !== -1) {
    const closeLineEnd = note.indexOf('\n', end + 3);
    const fmEnd = closeLineEnd === -1 ? note.length : closeLineEnd + 1;
    const rawFm = note.slice(0, fmEnd);
    body = note.slice(fmEnd);
    if (end > 4) {
      const yamlSource = note.slice(4, end - 1);
      const closeDelimiter = note.slice(end, fmEnd);
      const fm = rewriteFrontmatter(yamlSource, fromLower, toTag);
      frontmatterChanges = fm.changes;
      fmPrefix = fm.changes > 0 ? `---\n${fm.yaml}\n${closeDelimiter}` : rawFm;
    } else {
      fmPrefix = rawFm;
    }
  }

  const bodyResult = rewriteBody(body, fromLower, toTag);
  const changed = frontmatterChanges + bodyResult.changes > 0;
  if (!changed) {
    return { text, changed: false, frontmatterChanges: 0, bodyChanges: 0 };
  }
  const combined = fmPrefix + bodyResult.body;
  const restored = bom + (crlf ? combined.replace(/\n/g, '\r\n') : combined);
  return {
    text: restored,
    changed: true,
    frontmatterChanges,
    bodyChanges: bodyResult.changes,
  };
}
