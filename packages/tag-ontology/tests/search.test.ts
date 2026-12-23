import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { DocumentSearch, Ontology, SearchError, type Conditions, type SearchNote, type SearchOptions } from '../src/index.ts';
import { cli, json } from './cli-helper.ts';

const dictionary = {
  authentication: { description: 'Knowing who the user is', aliases: ['인증', 'sign in'], broader: [] },
  'session-expiry': { description: '로그인 유지가 끝나는 조건', aliases: ['세션 만료'], broader: ['authentication'] },
  oauth: { description: 'Signing in with another account', broader: ['authentication'] },
  redis: { description: 'In-memory store', broader: [], related: ['session-expiry'] },
};
const files: Record<string, string> = {
  'a/timeout.md': '---\ntitle: 세션 만료 시간 조정\ndescription: 로그인이 30분마다 풀리는 원인\ntags: [session-expiry, redis]\ntype: note\n---\nTTL을 늘린다.\n',
  'a/oauth.md': '---\ntitle: OAuth setup\ndescription: 외부 계정으로 로그인\ntags: [oauth]\ntype: guide\n---\n토큰 발급 절차\n',
  'b/cache.md': '---\ntitle: Clearing the cache\ndescription: 배포 뒤 캐시\ntags: [redis, archive]\n---\nredis-cli flushall\n',
  'b/plain.md': 'A note without frontmatter. Error E8624\n',
};
const note = (path: string, tags: string[], frontmatter: Record<string, unknown> | null, body: string): SearchNote => ({ path, tags, frontmatter, body });
const notes = [
  note('a/timeout.md', ['session-expiry', 'redis'], { title: '세션 만료 시간 조정', description: '로그인이 30분마다 풀리는 원인', type: 'note' }, 'TTL을 늘린다.'),
  note('a/oauth.md', ['oauth'], { title: 'OAuth setup', description: '외부 계정으로 로그인', type: 'guide' }, '토큰 발급 절차'),
  note('b/cache.md', ['redis', 'archive'], { title: 'Clearing the cache', description: '배포 뒤 캐시' }, 'redis-cli flushall'),
  note('b/plain.md', [], null, 'A note without frontmatter. Error E8624'),
];
const search = (options?: SearchOptions, items = notes, dict: unknown = dictionary) => new DocumentSearch(new Ontology(dict, []), items, options);
const paths = (conditions: Conditions, options?: SearchOptions, items = notes) => search(options, items).searchDocs(conditions).documents.map(item => item.path);

test('a tag condition brings aliases and narrower tags, and joins them', () => {
  for (const [tags, expected] of [
    ['authentication', ['a/oauth.md', 'a/timeout.md']], ['인증', ['a/oauth.md', 'a/timeout.md']], ['"세션 만료"', ['a/timeout.md']],
    ['=authentication', []], ['#Redis', ['a/timeout.md', 'b/cache.md']], ['authentication AND redis', ['a/timeout.md']],
    ['redis NOT archive', ['a/timeout.md']], ['oauth OR redis AND archive', ['a/oauth.md', 'b/cache.md']],
    ['(oauth OR redis) AND NOT archive', ['a/oauth.md', 'a/timeout.md']], ['NOT authentication', ['b/cache.md', 'b/plain.md']],
  ] as const) assert.deepEqual(paths({ tags }), expected, tags);
});

test('every condition must hold', () => {
  assert.deepEqual(paths({ title: '세션' }), ['a/timeout.md']);
  assert.deepEqual(paths({ type: 'Guide' }), ['a/oauth.md']);
  for (const path of ['b', 'b/', 'b/*']) assert.deepEqual(paths({ path }), ['b/cache.md', 'b/plain.md']);
  assert.deepEqual(paths({ path: '*' }), []);
  assert.deepEqual(paths({ tags: 'redis', about: '로그인' }), ['a/timeout.md']);
  assert.equal(paths({ about: '로그인이 자꾸 풀리는 문제' })[0], 'a/timeout.md');
});

test('the body is searched only when asked, and the line that matched is shown', () => {
  assert.deepEqual(paths({ about: 'E8624' }), []);
  const [found] = search().searchDocs({ body: 'e8624' }).documents;
  assert.deepEqual([found?.path, found?.match, found?.excerpt], ['b/plain.md', 'A note without frontmatter. Error E8624', 'A note without frontmatter. Error E8624']);
  assert.deepEqual(paths({ body: '"발급 절차"' }), ['a/oauth.md']);
  const both = [...notes, note('c/one.md', [], null, '토큰 토큰 토큰'), note('c/two.md', [], null, '토큰과 캐시')];
  assert.equal(paths({ body: '토큰 캐시' }, {}, both)[0], 'c/two.md');
});

test('a card is the frontmatter, without the body', () => {
  assert.deepEqual(search().searchDocs({ path: 'a/timeout.md' }).documents, [{
    path: 'a/timeout.md', title: '세션 만료 시간 조정', description: '로그인이 30분마다 풀리는 원인',
    tags: ['session-expiry', 'redis'], properties: { type: 'note' }, length: 9,
  }]);
});

test('about looks at the fields it is given', () => {
  // The title and description by default; tags have their own condition.
  assert.deepEqual([paths({ about: 'expiry' }), paths({ about: '만료' }), paths({ about: '외부' })], [[], ['a/timeout.md'], ['a/oauth.md']]);
  assert.deepEqual(paths({ about: '인증 sign' }), []);
  assert.deepEqual(paths({ about: '만료' }, { about: ['description'] }), []);
  assert.deepEqual(paths({ about: '만료' }, { about: ['title'] }), ['a/timeout.md']);
  assert.deepEqual(paths({ about: 'expiry' }, { about: ['tags'] }), ['a/timeout.md']);
  assert.deepEqual(paths({ about: '만료' }, { about: ['aliases'] }), ['a/timeout.md']);
});

test('narrower tags stop at the depth given', () => {
  const deep = { ...dictionary, security: { description: '', broader: [] }, authentication: { ...dictionary.authentication, broader: ['security'] } };
  const count = (depth?: number) => search(depth === undefined ? {} : { depth }, notes, deep).searchDocs({ tags: 'security' }).total;
  assert.deepEqual([count(0), count(1), count(2), count()], [0, 0, 2, 2]);
});

test('an unknown tag and a broken condition are errors, not empty results', () => {
  assert.throws(() => search().searchDocs({ tags: 'session' }), (error: Error) => error instanceof SearchError && error.message.includes('session-expiry'));
  for (const tags of ['(redis', 'redis AND', 'redis )', 'OR redis', 'NOT']) assert.throws(() => search().searchDocs({ tags }), SearchError, tags);
  for (const given of [{ about: ' ' }, { title: '""' }, { body: '" "' }, {}]) assert.throws(() => search().searchDocs(given), SearchError);
  assert.equal(search().searchDocs({ tags: 'oauth AND redis' }).total, 0);
});

test('tags are found by name, alias and description, or listed by use', () => {
  const first = (query: string) => search().searchTags(query).tags[0]?.tag;
  assert.deepEqual(['세션 만료', 'Session Expiry', '로그인 유지', '인증', 'account'].map(first), ['session-expiry', 'session-expiry', 'session-expiry', 'authentication', 'oauth']);
  const all = search().searchTags();
  assert.deepEqual([all.total, all.tags[0]?.tag, search().searchTags('nothing-like-it-xyz').total], [5, 'redis', 0]);
  assert.deepEqual(search().searchTags('session-expiry').tags[0], {
    tag: 'session-expiry', documents: 1, aliases: ['세션 만료'], description: '로그인 유지가 끝나는 조건',
    broader: [{ tag: 'authentication', documents: 2 }], narrower: [], related: [{ tag: 'redis', documents: 2 }],
  });
  assert.equal(search().searchTags('', { limit: 1, offset: 4 }).tags.length, 1);
});

test('next searches run, find something and differ from the result', () => {
  for (const given of [{ tags: 'oauth AND redis' }, { tags: 'session-expiry' }, { path: '**' }, { tags: '"세션 만료" OR oauth', title: 'none' }]) {
    const engine = search(), all = { limit: 100 }, now = engine.searchDocs(given, all).documents.map(item => item.path).sort();
    const { next } = engine.searchDocs(given, { limit: 1 });
    assert.ok(next.length > 0 && next.length <= 5, JSON.stringify(given));
    for (const item of next) {
      const again = engine.searchDocs(item.conditions, all);
      assert.equal(again.total, item.total);
      assert.ok(again.total > 0);
      assert.notDeepEqual(again.documents.map(found => found.path).sort(), now);
    }
  }
  // The two notes found share no tag, so there is nothing to suggest.
  assert.deepEqual(search().searchDocs({ about: '로그인' }).next, []);
  assert.deepEqual(search().searchDocs({ tags: 'oauth AND redis' }, { next: false }).next, []);
});

test('tag names that need quoting survive in next searches', () => {
  const dict = { 'security topics': { description: '', broader: [] }, authentication: { description: '', broader: ['security topics'] } };
  const odd = [note('1.md', ['a(b)', '=x'], null, 'q'), note('2.md', ['a(b)', '=x'], null, 'q'), note('3.md', ['authentication'], null, 'q'), note('4.md', ['OR', 'say"it'], null, 'z'), note('5.md', ['OR', 'say"it'], null, 'q')];
  const engine = search({}, odd, dict);
  for (const given of [{ tags: 'authentication' }, { body: 'q' }, { path: '**' }, { body: 'q', tags: 'NOT authentication' }]) {
    for (const item of engine.searchDocs(given, { limit: 1 }).next) assert.equal(engine.searchDocs(item.conditions).total, item.total);
  }
  assert.equal(engine.searchDocs({ tags: '"=x" AND "a(b)"' }).total, 2);
  assert.equal(engine.searchDocs({ tags: '"OR"' }).total, 2);
});

test('a tag name that starts with # is found, and # before a name is ignored', () => {
  const dict = { '#security': { description: '', broader: [] }, auth: { description: '', broader: ['#security'] } };
  const engine = search({}, [note('1.md', ['auth'], null, 'q'), note('2.md', ['#security'], null, 'q'), note('3.md', ['#security'], null, 'z')], dict);
  assert.deepEqual(['#security', '#auth', 'auth'].map(tags => engine.searchDocs({ tags }).total), [3, 1, 1]);
  assert.deepEqual(engine.searchDocs({ tags: 'auth' }).next.map(item => item.total), [3]);
});

test('a tag with no name is not a tag', () => {
  const engine = search({}, [note('1.md', ['', 'work'], null, 'q'), note('2.md', ['', 'work'], null, 'q'), note('3.md', [], null, 'q')], { '': { description: '', broader: [] }, work: { description: '', broader: [''] } });
  assert.deepEqual(engine.searchDocs({ body: 'q' }).next.map(item => item.conditions), [{ tags: 'work' }]);
  assert.deepEqual(engine.searchDocs({ tags: 'work' }).next, []);
});

test('a note tagged with an alias adds to what the alias finds', () => {
  assert.deepEqual(paths({ tags: '인증' }, {}, [...notes, note('c.md', ['인증'], null, '')]), ['a/oauth.md', 'a/timeout.md', 'c.md']);
});

test('titles that are numbers, in capitals or not text are kept', () => {
  const odd = [note('1.md', [], { title: 1984 }, ''), note('2.md', [], { Title: 'Capital', Description: 'Said' }, ''), note('3.md', [], { title: { a: 1 } }, '')];
  const cards = search({}, odd).searchDocs({ path: '**' }).documents.map(item => [item.title, item.description, item.properties]);
  assert.deepEqual(cards, [['1984', undefined, {}], ['Capital', 'Said', {}], ['3', undefined, { title: { a: 1 } }]]);
  assert.deepEqual(paths({ title: '1984' }, {}, odd), ['1.md']);
});

test('paths follow the globs of --exclude, and decomposed Hangul is found', () => {
  const some = [note('README.md', [], null, ''), note('notes/x/README.md', [], null, ''), note('세션.md'.normalize('NFD'), [], null, '')];
  assert.deepEqual(paths({ path: '**/README.md' }, {}, some), ['README.md', 'notes/x/README.md']);
  assert.deepEqual(paths({ path: './notes' }, {}, some), ['notes/x/README.md']);
  for (const given of [{ title: '세션' }, { about: '세션' }, { path: '세션.md' }]) assert.equal(search({}, some).searchDocs(given).total, 1);
});

test('a word of one syllable is found with its particle', () => {
  const some = [note('1.md', [], { title: '책을 읽는 법' }, ''), note('2.md', [], { title: '책' }, ''), note('3.md', [], { title: '공책' }, '')];
  assert.deepEqual(paths({ about: '책' }, {}, some).sort(), ['1.md', '2.md']);
  assert.deepEqual(paths({ about: '책을' }, {}, some).sort(), ['1.md', '2.md']);
});

test('an English plural and its singular are one word', () => {
  const some = [note('1.md', [], { title: 'Physicists of two countries' }, ''), note('2.md', [], { title: 'A class on the virus' }, '')];
  for (const about of ['physicist', 'Country', 'countries']) assert.deepEqual(paths({ about }, {}, some), ['1.md'], about);
  assert.deepEqual(paths({ about: 'classes viru' }, {}, some), []);
  assert.deepEqual(paths({ about: 'virus' }, {}, some), ['2.md']);
  const dict = Object.fromEntries(['french-physicists', 'physicists', 'bakers'].map(tag => [tag, { description: '', broader: [] }]));
  assert.deepEqual(search({}, [], dict).searchTags('physicist').tags.map(item => item.tag), ['physicists', 'french-physicists']);
});

test('narrower tags are listed by the notes they bring', () => {
  const leaves = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`leaf-${i}`, { description: '', broader: ['top'] }]));
  const dict = { top: { description: '', broader: [] }, zoo: { description: '', broader: ['top'] }, deep: { description: '', broader: ['zoo'] }, ...leaves };
  const some = [...Object.keys(leaves).map(tag => note(`${tag}.md`, [tag], null, '')), note('d1.md', ['deep'], null, ''), note('d2.md', ['deep'], null, '')];
  assert.deepEqual(search({}, some, dict).searchTags('top').tags[0]?.narrower[0], { tag: 'zoo', documents: 2 });
});

function vault(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'tag-ontology-search-'));
  t.after(() => { rmSync(root, { recursive: true, force: true }); });
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); }
  return root;
}

test('the commands read the files as they are now', t => {
  const root = vault(t), tags = join(root, 'Tag-Dictionary.json');
  // No dictionary yet: tags on notes still work.
  assert.equal(json(['search-docs', '--tags', 'redis'], root).doc.total, 2);
  assert.equal(cli(['search-docs', '--tags', 'redis', '--dictionary', 'none.json'], root).code, 2);
  writeFileSync(tags, JSON.stringify(dictionary));
  const run = json(['search-docs', '--tags', 'authentication', '--about', '로그인 풀리는', '--limit', '1'], root);
  assert.deepEqual([run.code, run.doc.command, run.doc.total, (run.doc.documents as { path: string }[])[0]?.path], [0, 'search-docs', 2, 'a/timeout.md']);
  writeFileSync(join(root, 'a/oauth.md'), '---\ntags: [redis]\n---\nretry rule');
  assert.equal(json(['search-docs', '--tags', 'oauth'], root).doc.total, 0);
  assert.equal(json(['search-docs', '--body', 'retry'], root).doc.total, 1);
  assert.deepEqual((json(['search-tags', '세션', '만료'], root).doc.tags as { tag: string }[])[0]?.tag, 'session-expiry');
  assert.equal(json(['search-tags', '--depth', '0', 'authentication'], root).code, 0);
});

test('the commands tell wrong usage and unreadable frontmatter from no result', t => {
  const root = vault(t);
  writeFileSync(join(root, 'Tag-Dictionary.json'), JSON.stringify(dictionary));
  for (const args of [['--tags', 'session'], ['--tags', '(redis'], [], ['--limit', '0', '--tags', 'redis'], ['--offset', '-1', '--tags', 'redis'], ['redis']]) {
    const run = cli(['search-docs', ...args, '--json'], root);
    assert.deepEqual([run.code, run.stdout], [2, ''], args.join(' '));
  }
  assert.match(cli(['search-docs', '--tags', 'session'], root).stderr, /Unknown tag session\. Try: session-expiry/);
  assert.equal(cli(['suggest', 'redis', '--about', 'x'], root).code, 2);
  writeFileSync(join(root, 'broken.md'), '---\ntitle: [\n---\nfindable');
  const broken = json(['search-docs', '--body', 'findable'], root);
  assert.deepEqual([broken.code, broken.doc.total, (broken.doc.issues as { code: string }[])[0]?.code], [0, 1, 'invalid-frontmatter']);
  assert.match(cli(['search-docs', '--body', 'findable'], root).stdout, /warning: broken\.md/);
  assert.match(cli(['search-docs', '--tags', '', '--body', 'x'], root).stderr, /tags condition is empty/);
  assert.match(cli(['search-docs', '--tags', 'redis'], root).stdout, /a\/timeout\.md {2}세션 만료 시간 조정/);
  assert.match(cli(['search-tags', 'nothing-like-it-xyz'], root).stdout, /No matching tags/);
});
