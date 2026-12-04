import {readFileSync} from 'node:fs';
// The build injects SNAPDAG_VERSION; tests and source runs read package.json.
export const VERSION = typeof SNAPDAG_VERSION === 'string' ? SNAPDAG_VERSION : JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
