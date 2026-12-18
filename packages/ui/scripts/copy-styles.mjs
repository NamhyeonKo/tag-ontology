import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dest = join(root, 'dist', 'styles.css');
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(join(root, 'src', 'styles.css'), dest);
