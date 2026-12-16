/**
 * Build the two files attached to every GitHub release:
 *
 *   dist/system.zip   the installable system (what Foundry downloads)
 *   dist/system.json  the manifest for that version
 *
 * GitHub only counts downloads of files attached to a release, so Foundry has
 * to install from these and not from the repository's source archive.
 *
 * Usage:
 *   node scripts/build-release.mjs
 *   node scripts/build-release.mjs --ref v1.2.0
 *
 * Options:
 *   --ref <commit|tag>   What to package (defaults to HEAD)
 *
 * The package is made from that commit, never from the working tree, so
 * uncommitted changes are not included. Development-only paths (see EXCLUDE)
 * are left out. Needs `git`, `tar` and `zip` on the PATH.
 */

import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const REPO = 'tomucato/tomucatos-Open-Legend-foundry-system';

/** Committed paths that are not part of the installed system. */
const EXCLUDE = [
  '.github',
  '.gitignore',
  'docs',            // screenshots for the README / TUTORIAL on GitHub
  'packs/_source',   // JSON sources of the compiled packs
  'scripts',
];

const args = process.argv.slice(2);
const refFlag = args.indexOf('--ref');
const ref = refFlag !== -1 ? args[refFlag + 1] : 'HEAD';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const stage = join(dist, 'stage');
const git = (...gitArgs) => execFileSync('git', gitArgs, { cwd: root, maxBuffer: 1024 ** 3 });

const commit = git('rev-parse', '--short', `${ref}^{commit}`).toString().trim();

await rm(dist, { recursive: true, force: true });
await mkdir(stage, { recursive: true });
execFileSync('tar', ['-x', '-C', stage], { input: git('archive', '--format=tar', ref) });
for (const path of EXCLUDE) await rm(join(stage, path), { recursive: true, force: true });

// The packaged manifest keeps following the latest release for update checks,
// and pins the download to this version's own zip.
const system = JSON.parse(await readFile(join(stage, 'system.json'), 'utf8'));
system.manifest = `https://github.com/${REPO}/releases/latest/download/system.json`;
system.download = `https://github.com/${REPO}/releases/download/v${system.version}/system.zip`;
const manifestText = `${JSON.stringify(system, null, 4)}\n`;
await writeFile(join(stage, 'system.json'), manifestText);
await writeFile(join(dist, 'system.json'), manifestText);

// Every pack the manifest declares must be in the package.
const missing = [];
for (const pack of system.packs ?? []) {
  const entries = await readdir(join(stage, pack.path)).catch(() => []);
  if (!entries.length) missing.push(pack.path);
}
if (missing.length) {
  console.error(`Error: ${ref} (${commit}) has no committed files for pack(s): ${missing.join(', ')}`);
  process.exit(1);
}

// -X drops extra file attributes, so the zip does not depend on the machine.
execFileSync('zip', ['-r', '-q', '-X', join(dist, 'system.zip'), '.'], { cwd: stage, stdio: 'inherit' });
const fileCount = (await readdir(stage, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile()).length;
await rm(stage, { recursive: true, force: true });

const { size } = await stat(join(dist, 'system.zip'));
console.log(`Built ${system.id} v${system.version} from ${ref} (${commit})`);
console.log(`  dist/system.zip   ${fileCount} files, ${(size / 1024 / 1024).toFixed(2)} MB`);
console.log(`  dist/system.json  download: ${system.download}`);
