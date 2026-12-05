// Builds SnapDAG for Claude:
//   dist/server.mjs                     the local server, bundled (no npm install needed to run it)
//   skills/snapdag/app/index.html       the page: src/snapdag/app/index.html + local Claude
//   skills/snapdag/SKILL.md             the skill: src/snapdag/SKILL.md + local server notes
// Sources of the page and skill live in src/snapdag and are patched, never forked.
import {build} from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {Script} from 'node:vm';
import {patchPage} from './page.mjs';
import {patchSkill} from './skill.mjs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const upstream = 'src/snapdag/';

mkdirSync('skills/snapdag/app', {recursive: true});
const page = patchPage(readFileSync(upstream + 'app/index.html', 'utf8'));
for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(m[1]); // syntax check
writeFileSync('skills/snapdag/app/index.html', page);
writeFileSync('skills/snapdag/SKILL.md', patchSkill(readFileSync(upstream + 'SKILL.md', 'utf8')));

mkdirSync('dist', {recursive: true});
await build({
  entryPoints: ['server/index.mjs'], outfile: 'dist/server.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node20',
  define: {SNAPDAG_VERSION: JSON.stringify(pkg.version), SNAPDAG_ICON: JSON.stringify('data:image/png;base64,' + readFileSync('assets/icon.png').toString('base64'))}, legalComments: 'none',
  banner: {js: "#!/usr/bin/env node\nimport {createRequire as __snapdagRequire} from 'node:module';const require=__snapdagRequire(import.meta.url);"}
});
console.log('Built SnapDAG for Claude ' + pkg.version);
