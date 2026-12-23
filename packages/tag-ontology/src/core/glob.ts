// Globs over vault paths, shared inside the package and not exported from it: * and ? within one segment, ** across any number.
export const globToRegExp = (glob: string) => new RegExp(`^${glob.replace(/^\.\//, '').replace(/\/$/, '').replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g,
  token => token === '**/' ? '(?:.*/)?' : token === '**' ? '.*' : token === '*' ? '[^/]*' : token === '?' ? '[^/]' : `\\${token}`)}$`);
