// Finding documents through their frontmatter and the tag dictionary (docs/cli.md, search-tags and search-docs).
// Nothing is indexed: the caller passes the notes as they are now, and every answer is computed from them.
import { globToRegExp } from './glob.ts';
import type { Ontology } from './ontology.ts';

export interface SearchNote {
  path: string;
  frontmatter: Record<string, unknown> | null;
  // Every tag on the note, from any source.
  tags: string[];
  body: string;
}

// All given conditions must hold. `about` and `body` also decide the order.
export interface Conditions {
  tags?: string;
  about?: string;
  title?: string;
  type?: string;
  path?: string;
  body?: string;
}
export const CONDITIONS = ['tags', 'about', 'title', 'type', 'path', 'body'] as const satisfies readonly (keyof Conditions)[];

export type AboutField = 'title' | 'description' | 'tags' | 'aliases';
export interface SearchOptions {
  // How many levels of narrower tags a tag brings; all of them when absent.
  depth?: number;
  // Which text `about` is compared with; the title and description when absent. Tags have a condition of their own.
  about?: readonly AboutField[];
}

export interface TagCount { tag: string; documents: number }
export interface TagCard extends TagCount {
  aliases: string[];
  description: string;
  broader: TagCount[];
  narrower: TagCount[];
  related: TagCount[];
}
export interface DocumentCard {
  path: string;
  title: string;
  description?: string;
  // The start of the body, only when there is no description, so it isn't taken for a written one.
  excerpt?: string;
  tags: string[];
  // The rest of the frontmatter.
  properties: Record<string, unknown>;
  // The line that `body` matched best.
  match?: string;
  // Characters in the body.
  length: number;
}
export interface NextSearch { conditions: Conditions; total: number; because: string }
export interface Page { limit?: number; offset?: number }
export interface TagResults { total: number; tags: TagCard[] }
export interface DocumentResults { total: number; documents: DocumentCard[]; next: NextSearch[] }

// A condition that can't be read, or names a tag nobody uses: not the same as finding nothing.
export class SearchError extends Error {}

const NARROWER_SHOWN = 10, NEXT_SHOWN = 5;
const byCodeUnit = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
// Text as it is compared: case ignored, and Hangul composed, since macOS file names may hold it decomposed.
const fold = (text: string) => text.normalize('NFC').toLowerCase();
const squeeze = (text: string) => fold(text).replace(/[\s_-]+/g, '');
// Words, or "quoted phrases" kept whole.
const phrases = (text: string) => [...new Set([...text.matchAll(/"([^"]+)"|([^\s"]+)/g)].map(found => fold(found[1] ?? found[2] ?? '')))];

const tagWords = (expression: string): string[] => [...expression.matchAll(/[()]|=?"[^"]+"|[^\s()]+/g)].map(found => found[0]);

// A name that the expression would read as something else is quoted. One with a quote in it can't be written.
const tagWord = (tag: string) => /^[^\s()"=][^\s()"]*$/.test(tag) && !['AND', 'OR', 'NOT'].includes(tag) ? tag : `"${tag}"`;
const isWritable = (tag: string) => tag.trim() !== '' && !tag.includes('"');
const isTagWord = (word: string) => !['(', ')', 'AND', 'OR', 'NOT'].includes(word);

// A property's text, found as Obsidian finds tags: the first key with the name, in any case. YAML reads a title like 1984 as a number.
function property(note: SearchNote | undefined, name: string): string[] {
  const key = Object.keys(note?.frontmatter ?? {}).find(item => item.toLowerCase() === name), value = key === undefined ? undefined : note?.frontmatter?.[key];
  return (Array.isArray(value) ? value as unknown[] : [value]).filter(item => ['string', 'number', 'boolean'].includes(typeof item)).map(String).filter(item => item.trim());
}

// An English plural as its singular, by the three rules of Harman's S-stemmer; nothing else about a word is changed.
const singular = (word: string) => !/^[a-z]{4,}$/.test(word) ? word
  : /ies$/.test(word) ? /[ae]ies$/.test(word) ? word : word.replace(/ies$/, 'y')
  : /es$/.test(word) ? /[aeo]es$/.test(word) ? word : word.slice(0, -1)
  : /[^us]s$/.test(word) ? word.slice(0, -1) : word;

// Hangul as pairs of syllables, so that a particle doesn't hide a word; other scripts as whole words.
// A word of one syllable has no pair: in a query it also looks for words that start with it (책 finds 책을), and 책을 for 책 alone.
export function searchTokens(text: string, asked = false): string[] {
  return (fold(text).match(/[가-힣]+|(?:(?![가-힣])[\p{L}\p{M}\p{N}])+/gu) ?? []).flatMap(word => {
    if (!/^[가-힣]/.test(word)) return [singular(word)];
    if (word.length === 1) return asked ? [word, `^${word}`] : [word];
    const pairs = Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2));
    return asked ? word.length === 2 ? [...pairs, word.slice(0, 1)] : pairs : [...pairs, `^${word.slice(0, 1)}`];
  });
}

// BM25 over texts counted on the spot. Only texts with at least one of the words get a score.
function rank(query: string, texts: ReadonlyMap<string, readonly string[]>, k = 1.2, b = 0.75): Map<string, number> {
  const words = new Set(searchTokens(query, true)), counts = new Map<string, Map<string, number>>(), scores = new Map<string, number>();
  let total = 0;
  for (const [key, tokens] of texts) {
    total += tokens.length;
    for (const token of tokens) {
      if (!words.has(token)) continue;
      const hits = counts.get(token) ?? new Map<string, number>();
      hits.set(key, (hits.get(key) ?? 0) + 1);
      counts.set(token, hits);
    }
  }
  const average = total / texts.size || 1;
  for (const hits of counts.values()) {
    const weight = Math.log(1 + (texts.size - hits.size + 0.5) / (hits.size + 0.5));
    for (const [key, n] of hits) {
      scores.set(key, (scores.get(key) ?? 0) + weight * n * (k + 1) / (n + k * (1 - b + b * (texts.get(key)?.length ?? 0) / average)));
    }
  }
  return scores;
}

export class DocumentSearch {
  private readonly notes: Map<string, SearchNote>;
  // Tag names by their lower-case form: the dictionary's, then tags only notes use.
  private readonly names = new Map<string, string>();
  private readonly byAlias = new Map<string, string[]>();
  private readonly tagged = new Map<string, Set<string>>();
  private readonly aboutTokens = new Map<string, string[]>();
  private readonly tagTokens = new Map<string, string[]>();
  private readonly model: Ontology;
  private readonly depth: number;
  private readonly fields: readonly AboutField[];

  constructor(model: Ontology, notes: readonly SearchNote[], options: SearchOptions = {}) {
    this.model = model;
    this.depth = options.depth ?? Infinity;
    this.fields = options.about ?? ['title', 'description'];
    // A lone # in the frontmatter is read as a tag with no name.
    this.notes = new Map(notes.map(note => [note.path, { ...note, tags: note.tags.filter(tag => tag.trim()) }]));
    for (const [tag, entry] of model.entries) {
      this.names.set(fold(tag), tag);
      for (const alias of entry.aliases) this.byAlias.set(fold(alias), [...new Set([...this.byAlias.get(fold(alias)) ?? [], tag])]);
    }
    for (const note of this.notes.values()) {
      for (const raw of note.tags) {
        const tag = this.names.get(fold(raw)) ?? raw;
        this.names.set(fold(raw), tag);
        this.tagged.set(tag, (this.tagged.get(tag) ?? new Set()).add(note.path));
      }
    }
  }

  searchTags(query = '', { limit = 10, offset = 0 }: Page = {}): TagResults {
    const found = this.rankTags(query);
    return { total: found.length, tags: found.slice(offset, offset + limit).map(tag => this.tagCard(tag)) };
  }

  searchDocs(conditions: Conditions, { limit = 10, offset = 0, next = true }: Page & { next?: boolean } = {}): DocumentResults {
    const blank = CONDITIONS.find(name => conditions[name] !== undefined && !conditions[name].replaceAll('"', '').trim());
    if (blank) throw new SearchError(`The ${blank} condition is empty.`);
    const given = Object.fromEntries(CONDITIONS.flatMap(name => conditions[name]?.trim() ? [[name, conditions[name].trim()]] : [])) as Conditions;
    if (!Object.keys(given).length) throw new SearchError(`Give at least one condition: ${CONDITIONS.join(', ')}.`);
    const found = this.match(given), order = [...found.keys()].sort((a, b) => (found.get(b) ?? 0) - (found.get(a) ?? 0) || byCodeUnit(a, b));
    return {
      total: order.length,
      documents: order.slice(offset, offset + limit).map(path => this.documentCard(path, given.body)),
      next: next ? this.nextSearches(given, order, limit) : [],
    };
  }

  // The tag's own notes and those of its narrower tags.
  private documentsOf(tag: string): Set<string> {
    return new Set([tag, ...this.model.descendants(tag, this.depth)].flatMap(name => [...this.tagged.get(name) ?? []]));
  }

  private countOf = (tag: string): TagCount => ({ tag, documents: this.documentsOf(tag).size });

  private tagCard(tag: string): TagCard {
    const entry = this.model.entries.get(tag);
    return {
      ...this.countOf(tag), aliases: [...entry?.aliases ?? []], description: entry?.description ?? '',
      broader: (entry?.broader ?? []).map(this.countOf),
      narrower: [...this.model.children.get(tag) ?? []].map(this.countOf).sort((a, b) => b.documents - a.documents || byCodeUnit(a.tag, b.tag)).slice(0, NARROWER_SHOWN),
      related: this.model.related(tag).map(this.countOf),
    };
  }

  private rankTags(query: string): string[] {
    const tags = [...new Set(this.names.values())], term = squeeze(query.trim().replace(/^#/, ''));
    if (!term) return tags.sort((a, b) => (this.tagged.get(b)?.size ?? 0) - (this.tagged.get(a)?.size ?? 0) || byCodeUnit(a, b));
    if (!this.tagTokens.size) {
      for (const tag of tags) {
        const entry = this.model.entries.get(tag);
        this.tagTokens.set(tag, searchTokens([tag.replaceAll(/[_/-]/g, ' '), ...entry?.aliases ?? [], entry?.description ?? ''].join(' ')));
      }
    }
    // The name or an alias itself, then one that holds the query or is held by it, then the words of the description.
    const words = rank(query, this.tagTokens), tiers = new Map<string, number>();
    for (const tag of tags) {
      const keys = [tag, ...this.model.entries.get(tag)?.aliases ?? []].map(squeeze);
      const tier = keys.includes(term) ? 2 : keys.some(key => key.length > 1 && (key.includes(term) || term.includes(key))) ? 1 : 0;
      if (tier || words.has(tag)) tiers.set(tag, tier);
    }
    // Among equals, the shorter name: physicists before 19th-century-french-physicists.
    return [...tiers.keys()].sort((a, b) => (tiers.get(b) ?? 0) - (tiers.get(a) ?? 0) || (words.get(b) ?? 0) - (words.get(a) ?? 0) || a.length - b.length || byCodeUnit(a, b));
  }

  // A dictionary tag, or else the tags with that alias, and a tag of that name that only notes use.
  private resolve(raw: string): string[] {
    // A leading # is how people write a tag, but a name can also hold one.
    const exact = fold(raw), key = this.names.has(exact) || this.byAlias.has(exact) ? exact : exact.replace(/^#/, ''), name = this.names.get(key), aliased = this.byAlias.get(key) ?? [];
    if (name !== undefined) return this.model.entries.has(name) ? [name] : [...aliased, name];
    if (aliased.length) return aliased;
    const similar = this.rankTags(raw).slice(0, 5);
    throw new SearchError(`Unknown tag ${raw}.${similar.length ? ` Try: ${similar.join(', ')}.` : ''}`);
  }

  // AND, OR, NOT and parentheses; a space means AND. A tag brings its narrower tags; =tag is that tag alone.
  private select(expression: string): Set<string> {
    const words = tagWords(expression);
    const fail = (problem: string): never => { throw new SearchError(`${problem} in the tag condition: ${expression}`); };
    let at = 0;
    const either = (): Set<string> => {
      const found = both();
      while (words[at] === 'OR') { at++; for (const path of both()) found.add(path); }
      return found;
    };
    const both = (): Set<string> => {
      let found = one();
      while (at < words.length && words[at] !== 'OR' && words[at] !== ')') {
        if (words[at] === 'AND') at++;
        const other = one();
        found = new Set([...found].filter(path => other.has(path)));
      }
      return found;
    };
    const one = (): Set<string> => {
      const word = words[at++];
      if (word === undefined || word === 'AND' || word === 'OR' || word === ')') return fail('A tag is missing');
      if (word === 'NOT') {
        const other = one();
        return new Set([...this.notes.keys()].filter(path => !other.has(path)));
      }
      if (word === '(') {
        const found = either();
        return words[at++] === ')' ? found : fail('A ) is missing');
      }
      const alone = word.startsWith('='), tags = this.resolve(word.slice(alone ? 1 : 0).replaceAll('"', ''));
      return new Set(tags.flatMap(tag => [...alone ? this.tagged.get(tag) ?? [] : this.documentsOf(tag)]));
    };
    const found = either();
    return at < words.length ? fail(`Unexpected ${words[at]}`) : found;
  }

  private match(conditions: Conditions): Map<string, number> {
    const { tags, about, title, type, path, body } = conditions;
    let found = tags === undefined ? [...this.notes.keys()] : [...this.select(tags)];
    if (title !== undefined) {
      const words = phrases(title);
      found = found.filter(item => { const name = fold(this.titleOf(item)); return words.every(word => name.includes(word)); });
    }
    if (type !== undefined) {
      found = found.filter(item => property(this.notes.get(item), 'type').some(value => fold(value) === fold(type)));
    }
    if (path !== undefined) {
      const wanted = path.normalize('NFC').replace(/^\.\//, '').replace(/\/$/, ''), pattern = globToRegExp(wanted);
      found = found.filter(item => { const name = item.normalize('NFC'); return name === wanted || name.startsWith(`${wanted}/`) || pattern.test(name); });
    }
    let scores = new Map(found.map(item => [item, 0]));
    for (const part of [about === undefined ? undefined : this.rankAbout(about), body === undefined ? undefined : this.grep(body)]) {
      if (!part) continue;
      // Each is measured against its own best, so neither drowns the other.
      let best = 0;
      for (const item of scores.keys()) best = Math.max(best, part.get(item) ?? 0);
      scores = new Map([...scores].flatMap(([item, score]) => part.has(item) ? [[item, score + (part.get(item) ?? 0) / best]] : []));
    }
    return scores;
  }

  private rankAbout(query: string): Map<string, number> {
    if (!this.aboutTokens.size) {
      for (const [path, note] of this.notes) {
        const text: Record<AboutField, () => string[]> = {
          title: () => [this.titleOf(path)], description: () => property(note, 'description'),
          tags: () => note.tags.map(tag => tag.replaceAll(/[_/-]/g, ' ')),
          aliases: () => note.tags.flatMap(tag => this.model.entries.get(this.names.get(fold(tag)) ?? tag)?.aliases ?? []),
        };
        this.aboutTokens.set(path, searchTokens(this.fields.flatMap(field => text[field]()).join(' ')));
      }
    }
    return rank(query, this.aboutTokens);
  }

  // Literal text in the body. Notes with more of the words, and rarer ones, score higher.
  private grep(query: string): Map<string, number> {
    const scores = new Map<string, number>(), hits = new Map<string, string[]>(phrases(query).map(word => [word, []]));
    for (const [path, note] of this.notes) {
      const text = fold(note.body);
      for (const [word, paths] of hits) if (text.includes(word)) paths.push(path);
    }
    for (const paths of hits.values()) {
      for (const path of paths) scores.set(path, (scores.get(path) ?? 0) + Math.log(1 + this.notes.size / paths.length));
    }
    return scores;
  }

  private titleOf(path: string): string {
    return property(this.notes.get(path), 'title').join(' ').trim() || path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '');
  }

  private documentCard(path: string, body?: string): DocumentCard {
    const note = this.notes.get(path)!, description = property(note, 'description').join(' ').trim();
    // What the card already shows is left out; a title that isn't text, for one, stays here.
    const shown = new Set(['title', 'description', 'tags'].flatMap(name => name === 'tags' || property(note, name).length
      ? Object.keys(note.frontmatter ?? {}).find(key => key.toLowerCase() === name) ?? [] : []));
    const properties = Object.fromEntries(Object.entries(note.frontmatter ?? {}).filter(([key]) => !shown.has(key)));
    return {
      path, title: this.titleOf(path),
      ...description ? { description } : { excerpt: Array.from(note.body.replace(/\s+/g, ' ').trim()).slice(0, 120).join('') },
      tags: note.tags, properties, ...body === undefined ? {} : { match: matchingLine(note.body, phrases(body)) }, length: note.body.length,
    };
  }

  // Searches worth trying next, by rule. None finds nothing or the same documents again.
  private nextSearches(conditions: Conditions, order: readonly string[], limit: number): NextSearch[] {
    const now = new Set(order), next: NextSearch[] = [];
    const add = (because: string, changed: Conditions) => {
      if (next.length === NEXT_SHOWN || !Object.keys(changed).length || next.some(item => JSON.stringify(item.conditions) === JSON.stringify(changed))) return;
      const found = this.match(changed);
      if (found.size && (found.size !== now.size || [...found.keys()].some(path => !now.has(path)))) next.push({ conditions: changed, total: found.size, because });
    };
    const { tags } = conditions;
    if (!order.length) {
      for (const name of CONDITIONS) {
        if (conditions[name] !== undefined) add(`without ${name}`, Object.fromEntries(Object.entries(conditions).filter(([key]) => key !== name)));
      }
    }
    if (tags !== undefined && order.length < 3) {
      const words = tagWords(tags);
      for (const [i, word] of words.entries()) {
        if (!isTagWord(word)) continue;
        for (const tag of this.resolve(word.replace(/^=/, '').replaceAll('"', ''))) {
          for (const parent of (this.model.entries.get(tag)?.broader ?? []).filter(item => isWritable(item))) add(`${parent} is broader than ${tag}`, { ...conditions, tags: words.map((item, j) => i === j ? tagWord(parent) : item).join(' ') });
        }
      }
    }
    const shared = new Map<string, number>();
    for (const path of order.slice(0, Math.max(limit, 10))) {
      for (const tag of new Set(this.notes.get(path)?.tags.map(raw => this.names.get(fold(raw)) ?? raw))) shared.set(tag, (shared.get(tag) ?? 0) + 1);
    }
    // A tag frequent in this result and rare elsewhere says more than one that is frequent everywhere.
    const weight = (tag: string) => (shared.get(tag) ?? 0) * Math.log(this.notes.size / (this.tagged.get(tag)?.size ?? 1));
    for (const tag of [...shared.keys()].filter(item => (shared.get(item) ?? 0) > 1 && isWritable(item)).sort((a, b) => weight(b) - weight(a) || byCodeUnit(a, b)).slice(0, NEXT_SHOWN + 1)) {
      if (order.length > limit) add(`narrows this result to ${tag}`, { ...conditions, tags: tags === undefined ? tagWord(tag) : `( ${tags} ) AND ${tagWord(tag)}` });
      else add(`${shared.get(tag)} of these are tagged ${tag}`, { tags: tagWord(tag) });
    }
    return next;
  }
}

function matchingLine(body: string, words: readonly string[]): string {
  let best = '', most = 0;
  for (const line of body.split('\n')) {
    const lower = fold(line), held = words.filter(word => lower.includes(word)).length;
    if (held > most) { best = line.normalize('NFC'); most = held; }
  }
  const at = Math.max(0, Math.min(...words.map(word => fold(best).indexOf(word)).filter(i => i >= 0), best.length) - 60);
  return best.slice(at, at + 160).trim();
}
