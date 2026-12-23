import { parseArgs } from 'node:util';
import { CONDITIONS } from '../core/search.ts';

export class UsageError extends Error {}

const COMMANDS = ['check', 'scan', 'usage', 'show', 'suggest', 'subset', 'plan', 'apply', 'search-tags', 'search-docs'] as const;
export type Command = typeof COMMANDS[number];

export const HELP = `Usage: tag-ontology <command> [arguments] [options]

Commands:
  check                 Validate the dictionary
  scan [paths…]         Read notes, tags and headings
  usage [paths…]        Compare note tags with the dictionary
  show <tag>            Show a tag, its hierarchy, notes and editable draft
  suggest <term>        Suggest matching tags
  subset <tag…>         Print the tags with their broader ancestors as a dictionary
  plan <changes.json>   Preview dictionary changes without writing
  apply <changes.json> --base <hash>
                        Write changes if the dictionary still matches
  search-tags [words…]  Find tags by name, alias or description (experimental)
  search-docs           Find notes by conditions on their frontmatter (experimental)

Options:
  --root <dir>          Vault folder (default: current directory)
  --dictionary <file>   Dictionary relative to root (default: tow/tag-dictionary.json, .tow/tag-dictionary.json, then Tag-Dictionary.json, the first that exists)
  --exclude <glob>      Skip notes; repeatable (scan, usage, show, search-tags, search-docs)
  --tags-file <file>    Tags for files without them; repeatable (scan, usage, show, search-tags, search-docs)
  --names <rule>        obsidian (default) or kebab (all but scan)
  --strict              Fail on warnings/findings (check, usage, plan, apply)
  --notes               List note paths (show)
  --exact               List only direct notes (show --notes)
  --limit <n>           Maximum results (suggest, search-tags, search-docs; default: 10)
  --offset <n>          Results to skip (search-tags, search-docs)
  --depth <n>           Levels of narrower tags a tag brings (search-tags, search-docs; default: all)
  --tags <condition>    Tags with AND, OR, NOT and ( ); =tag for the tag alone (search-docs)
  --about <words>       Words in the title, description, tags and tag aliases (search-docs)
  --title <words>       Words the title must have (search-docs)
  --type <value>        The frontmatter type (search-docs)
  --path <path>         A note, a folder or a glob (search-docs)
  --body <words>        Literal text in the body, "phrases" quoted (search-docs)
  --no-next             Leave out suggested next searches (search-docs)
  --base <hash>         SHA-256 from plan (apply)
  --json                Print one JSON document
  --help, --version     Print help or the version
`;

export function argumentsOf(args: string[]) {
  let parsed;
  try {
    parsed = parseArgs({ args, allowPositionals: true, options: {
      root: { type: 'string' }, dictionary: { type: 'string' }, exclude: { type: 'string', multiple: true },
      'tags-file': { type: 'string', multiple: true }, names: { type: 'string' }, strict: { type: 'boolean' }, json: { type: 'boolean' },
      notes: { type: 'boolean' }, exact: { type: 'boolean' }, limit: { type: 'string' }, base: { type: 'string' },
      offset: { type: 'string' }, depth: { type: 'string' }, tags: { type: 'string' }, about: { type: 'string' }, title: { type: 'string' },
      type: { type: 'string' }, path: { type: 'string' }, body: { type: 'string' }, 'no-next': { type: 'boolean' },
      help: { type: 'boolean' }, version: { type: 'boolean' },
    } });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
  const { values, positionals } = parsed;
  if (values.help || values.version) return { info: values.help ? 'help' : 'version' } as const;
  const command = COMMANDS.find(item => item === positionals[0]);
  if (!command) throw new UsageError('Expected a command: check, scan, usage, show, suggest, subset, plan, apply, search-tags or search-docs.');
  const allowed = new Set(['root', 'json']);
  if (command !== 'scan') { allowed.add('dictionary'); allowed.add('names'); }
  const searching = command === 'search-tags' || command === 'search-docs';
  if (['scan', 'usage', 'show'].includes(command) || searching) { allowed.add('exclude'); allowed.add('tags-file'); }
  if (['check', 'usage', 'plan', 'apply'].includes(command)) allowed.add('strict');
  if (command === 'show') { allowed.add('notes'); allowed.add('exact'); }
  if (command === 'suggest' || searching) allowed.add('limit');
  if (searching) { allowed.add('offset'); allowed.add('depth'); }
  if (command === 'search-docs') for (const name of [...CONDITIONS, 'no-next']) allowed.add(name);
  if (command === 'apply') allowed.add('base');
  for (const key of Object.keys(values)) if (!allowed.has(key)) throw new UsageError(`--${key} is not an option for ${command}.`);
  const rest = positionals.slice(1);
  if (['check', 'search-docs'].includes(command) && rest.length || ['show', 'suggest', 'plan', 'apply'].includes(command) && rest.length !== 1
    || command === 'subset' && rest.length < 1) {
    throw new UsageError(`Wrong number of arguments for ${command}. See --help.`);
  }
  const names = values.names ?? 'obsidian';
  if (names !== 'obsidian' && names !== 'kebab') throw new UsageError('--names must be obsidian or kebab.');
  if (command === 'apply' && !/^sha256:[0-9a-f]{64}$/.test(values.base ?? '')) {
    throw new UsageError('apply needs --base sha256:<64 lowercase hex digits> from plan.');
  }
  const whole = (name: 'limit' | 'offset' | 'depth', least: number, fallback: number) => {
    const text = values[name], value = Number(text);
    if (text === undefined) return fallback;
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < least) {
      throw new UsageError(`--${name} must be a ${least ? 'positive integer' : 'whole number'}.`);
    }
    return value;
  };
  const limit = whole('limit', 1, 10), offset = whole('offset', 0, 0), depth = whole('depth', 0, Infinity);
  return { command, rest, values, names, limit, offset, depth } as const;
}
